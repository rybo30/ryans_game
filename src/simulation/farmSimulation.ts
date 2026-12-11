/**
 * Farms. A farm is a business in a farm building (a barn, door 'b' on the map), the bottom of the food chain: since
 * 2026-12-10 the chain engine runs it (see chainEngine.ts and FOOD_INDUSTRY in config/economy.ts), taking its share of
 * every coin spent on food in its county and employing a farm hand for every 10 meals a day. Mines and factories are
 * on the engine too (see industrySimulation.ts).
 */

import { isFactoryId, isMineId } from './industrySimulation';
import { isDepotId } from './depotSimulation';
import { isWarehouseId } from './distributorSimulation';
import { createFoodMarket, type Crop, type FoodMarketState } from './foodMarketSimulation';
import { buildingById, countyOf } from '../world/worldMap';

/** Whether a business id is a farm's: farms are always named "<town>-farm-<n>". */
export function isFarmId(marketId: string): boolean {
  return /-farm-\d+$/.test(marketId);
}

/** "farm", "warehouse", "depot" or "shop", for news about a business. */
export function businessWord(marketId: string): 'farm' | 'warehouse' | 'depot' | 'bank' | 'luxury store' | 'mine' | 'factory' | 'builder' | 'media company' | 'vet' | 'creature store' | 'breeder' | 'kennel' | 'fighting pit' | 'mill' | 'workshop' | 'clothing store' | 'brewery' | 'tavern' | 'barber' | 'shop' {
  if (isFarmId(marketId)) return 'farm';
  if (isMineId(marketId)) return 'mine';
  if (isFactoryId(marketId)) return 'factory';
  if (isWarehouseId(marketId)) return 'warehouse';
  if (isDepotId(marketId)) return 'depot';
  // Businesses the player opens in a storefront are named "...-<kind>-player-<n>"; the "player-" is dropped here.
  const id = marketId.replace(/-player-(\d+)$/, '-$1');
  if (/-bank-\d+$/.test(id)) return 'bank';
  if (/-builder-\d+$/.test(id)) return 'builder';
  if (/-media-\d+$/.test(id)) return 'media company';
  if (/-vet-\d+$/.test(id)) return 'vet';
  if (/-creature-store-\d+$/.test(id)) return 'creature store';
  if (/-breeder-\d+$/.test(id)) return 'breeder';
  if (/-kennel-\d+$/.test(id)) return 'kennel';
  if (/-pit-\d+$/.test(id)) return 'fighting pit';
  if (/-mill-\d+$/.test(id)) return 'mill';
  if (/-workshop-\d+$/.test(id)) return 'workshop';
  if (/-clothing-\d+$/.test(id)) return 'clothing store';
  if (/-brewery-\d+$/.test(id)) return 'brewery';
  if (/-tavern-\d+$/.test(id)) return 'tavern';
  if (/-barber-\d+$/.test(id)) return 'barber';
  return /-luxury-\d+$/.test(id) ? 'luxury store' : 'shop';
}

/** About one farm in this many grows cotton, and as many grow grain, in a county with enough farms (2026-12-10). */
export const FARMS_PER_CROP = 9;

/**
 * Farms with their crops: in each county with three farms or more, about one in `FARMS_PER_CROP` grows cotton and as many
 * grow grain, and at least one of each; the rest grow food. Farms that already have a crop keep it. (In id order.)
 */
export function withCrops(markets: Record<string, FoodMarketState>): Record<string, FoodMarketState> {
  const after = { ...markets };
  const byCounty = new Map<string, string[]>();
  for (const id of Object.keys(after).sort()) {
    if (after[id].kind !== 'farm') continue;
    const county = countyOf(buildingById(after[id].buildingId).townId);
    byCounty.set(county, [...(byCounty.get(county) ?? []), id]);
  }
  for (const ids of byCounty.values()) {
    if (ids.length < 3 || ids.some((id) => after[id].crop)) continue;
    const each = Math.max(1, Math.round(ids.length / FARMS_PER_CROP));
    // From the end of the list: the last few grow cotton, the few before them grain.
    ids.slice(-each).forEach((id) => (after[id] = { ...after[id], crop: 'cotton' }));
    ids.slice(-2 * each, -each).forEach((id) => (after[id] = { ...after[id], crop: 'grain' }));
  }
  return after;
}

/**
 * The crop a new farm in a county grows: whichever of cotton and grain the county has no farm growing (cotton first),
 * once it has food farms; otherwise food (undefined).
 */
export function cropFor(county: string, markets: Readonly<Record<string, FoodMarketState>>): Crop | undefined {
  const farms = Object.values(markets).filter((m) => m.kind === 'farm' && countyOf(buildingById(m.buildingId).townId) === county);
  if (!farms.some((m) => m.crop === undefined)) return undefined;
  if (!farms.some((m) => m.crop === 'cotton')) return 'cotton';
  if (!farms.some((m) => m.crop === 'grain')) return 'grain';
  return undefined;
}

/** A new farm. */
export function createFarm(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'farm'), stock: 0 };
}
