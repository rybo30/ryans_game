/**
 * Mines and factories (the user's design, 2026-12-02): "the mining towns
 * mine the raw materials, sell those raw materials to manufacturers in
 * small suburbs, and those manufacturers produce goods that get sold to
 * luxury stores in other suburbs and in the city."
 *
 * Four lines, one per material (see world/industry.ts): every county has a
 * mining town and a factory for each, and every luxury store sells one line.
 * Since 2026-12-10 they run on the chain engine (see chainEngine.ts):
 *
 * - **Luxury** (LUXURY_INDUSTRY): a gold, silver or gem mine, the factory
 *   of its line, and the luxury stores of that line. A store's sales are
 *   shared with its line's mines and factories in its county.
 * - **Building** (BUILDING_INDUSTRY): a stone quarry (a mine of stone), a
 *   brickworks (a factory of stone), and the builder firms. Each load a
 *   builder lays is shared with its county's quarries and brickworks.
 *
 * Nothing is dug into a store, trucked or kept on a shelf: an item sold was
 * dug and made by the links behind it, so a store or builder never runs
 * out. Each of them is a FoodMarketState (kinds 'mine', 'factory', 'luxury',
 * 'builder', with its `material`), so rent, wages, gangs, buyouts and
 * closing work as they do for shops.
 */

import { LUXURY_LINES, MATERIAL_NAMES, type LuxuryLine, type Material } from '../world/industry';
import { countyOf, TOWNS } from '../world/worldMap';
import { townOf } from './trucking';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { luxuryPrice } from './luxurySimulation';

/** What each luxury line's factories make (one is named in the news of each sale). */
export const GOODS: Readonly<Record<LuxuryLine, readonly string[]>> = {
  gold: ['a gold ring', 'a pocket watch'],
  silver: ['a set of silver cutlery', 'a silver candlestick'],
  gems: ['a gemstone necklace', 'a jewelled brooch'],
};

/** What each luxury line's stores, and each line's factories, are called. (A stone works makes bricks, by the load.) */
export const STORE_NAMES: Readonly<Record<LuxuryLine, string>> = { gold: 'jeweller', silver: 'silversmith', gems: 'gem dealer' };
export const FACTORY_NAMES: Readonly<Record<Material, string>> = { gold: 'goldsmith works', silver: 'silver works', gems: 'gem cutters', stone: 'brickworks' };

/** Whether a business id is a mine's or a factory's: "<town>-mine-<n>", "<town>-factory-<n>". */
export const isMineId = (marketId: string) => /-mine-\d+$/.test(marketId);
export const isFactoryId = (marketId: string) => /-factory-\d+$/.test(marketId);

/** The material a town's mines dig or its factory works, if any. */
export function industryOf(townId: string): Material | undefined {
  return TOWNS[townId]?.industry;
}

/** A new mine digging its town's material. */
export function createMine(id: string, ownerId: string, basePrice: number, buildingId: string, material: Material): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'mine'), stock: 0, material };
}

/** A new factory working its town's material. */
export function createFactory(id: string, ownerId: string, basePrice: number, buildingId: string, material: Material): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'factory'), price: luxuryPrice(basePrice), stock: 0, material };
}

/**
 * The line a new luxury store in a town takes up: the luxury line its
 * county has the fewest stores of (the first, on a tie). `stores` are the
 * luxury stores there already.
 */
export function lineFor(townId: string, stores: readonly FoodMarketState[]): LuxuryLine {
  const county = countyOf(townId);
  const count = (m: Material) => stores.filter((s) => s.material === m && countyOf(townOf(s)) === county).length;
  return [...LUXURY_LINES].sort((a, b) => count(a) - count(b) || LUXURY_LINES.indexOf(a) - LUXURY_LINES.indexOf(b))[0];
}

/** Businesses with every luxury store given a line: any without one takes the line its county has fewest stores of (in id order). */
export function withLines(markets: Record<string, FoodMarketState>): Record<string, FoodMarketState> {
  const after = { ...markets };
  for (const id of Object.keys(after).sort()) {
    if (after[id].kind !== 'luxury' || after[id].material) continue;
    const stores = Object.values(after).filter((m) => m.kind === 'luxury' && m.material);
    after[id] = { ...after[id], material: lineFor(townOf(after[id]), stores) };
  }
  return after;
}

/** "gold", "silver" or "gemstones", for news. */
export function materialName(material: Material | undefined): string {
  return material ? MATERIAL_NAMES[material] : 'materials';
}
