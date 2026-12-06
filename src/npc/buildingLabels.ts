/**
 * Telling buildings apart. Walking past, each business has its name written on
 * the building by its door (the user, 2026-12-05: names, not letters). On the
 * world map (M) each business and empty storefront is a coloured dot, with a
 * colour legend under the map. Homes get neither: they look the same as ever.
 * Words and colours only; the scene draws them. No Phaser code.
 */

import type { BusinessKind, FoodMarketState } from '../simulation/foodMarketSimulation';
import { PLAYER_ID } from '../simulation/people';
import type { WorldBuilding } from '../world/worldMap';

/** What a business or an empty storefront is called, the short sign written on its building, and its colour on the map. */
export interface BuildingKindInfo {
  sign: string;
  name: string;
  colour: number;
}

const EMPTY: BuildingKindInfo = { sign: 'EMPTY', name: 'empty storefront', colour: 0xbdbdbd };
/** The colosseum: the one building of its kind, a pit in the biggest city. */
const COLOSSEUM: BuildingKindInfo = { sign: 'COLOSSEUM', name: 'colosseum', colour: 0xffffff };

/** Each kind of business, with its sign (short, so it fits by the door) and its colour on the map. */
export const BUSINESS_KINDS: Readonly<Record<BusinessKind, BuildingKindInfo>> = {
  shop: { sign: 'SHOP', name: 'shop', colour: 0x4caf50 },
  luxury: { sign: 'LUXURY', name: 'luxury store', colour: 0xd81b60 },
  farm: { sign: 'FARM', name: 'farm', colour: 0x9ccc65 },
  distributor: { sign: 'WAREHOUSE', name: 'warehouse', colour: 0x00897b },
  depot: { sign: 'DEPOT', name: 'depot', colour: 0x78909c },
  mine: { sign: 'MINE', name: 'mine', colour: 0x5d4037 },
  factory: { sign: 'FACTORY', name: 'factory', colour: 0xff7043 },
  builder: { sign: 'BUILDERS', name: 'builder firm', colour: 0x1a237e },
  media: { sign: 'MEDIA', name: 'media company', colour: 0x42a5f5 },
  bank: { sign: 'BANK', name: 'bank', colour: 0xffeb3b },
  vet: { sign: 'VET', name: 'vet', colour: 0x26c6da },
  creatureStore: { sign: 'CREATURES', name: 'creature store', colour: 0xffb300 },
  breeder: { sign: 'BREEDER', name: 'breeder', colour: 0x8d6e63 },
  kennel: { sign: 'KENNEL', name: 'kennel', colour: 0x7e57c2 },
  pit: { sign: 'PIT', name: 'fighting pit', colour: 0xffffff },
};

/**
 * The sign on a building: its business's name, or an empty storefront's.
 * Null for homes and anything else, which have no sign.
 */
export function buildingSign(building: WorldBuilding, market: FoodMarketState | undefined): BuildingKindInfo | null {
  if (building.kind === 'arena') return COLOSSEUM;
  if (market) return BUSINESS_KINDS[market.kind] ?? null;
  if (building.kind === 'storefront') return EMPTY;
  return null;
}

/** A building's colour on the world map, or null for one that isn't shown there (homes). */
export function buildingColour(building: WorldBuilding, market: FoodMarketState | undefined): number | null {
  const info = buildingSign(building, market);
  return info ? info.colour : null;
}

/** Whether a building's business is the player's own, or one they're a partner in (drawn with a gold outline). */
export function isPlayersBuilding(market: FoodMarketState | undefined): boolean {
  return market !== undefined && (market.ownerId === PLAYER_ID || market.partners?.[PLAYER_ID] !== undefined);
}

/** The colour legend under the world map: every business kind and an empty storefront. */
export function mapLegend(): { colour: number; name: string }[] {
  return [...Object.values(BUSINESS_KINDS), EMPTY, COLOSSEUM].map((info) => ({ colour: info.colour, name: info.name }));
}
