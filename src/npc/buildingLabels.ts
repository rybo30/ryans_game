/**
 * Telling buildings apart. Walking past, each business has its name written on
 * the building by its door (the user, 2026-12-05: names, not letters). On the
 * world map (M) each business and empty storefront is a coloured dot, with a
 * colour legend under the map. Homes get neither: they look the same as ever.
 * Words and colours only; the scene draws them. No Phaser code.
 */

import { isTreeCompany } from '../simulation/treeCompanies';
import type { BusinessKind, FoodMarketState } from '../simulation/foodMarketSimulation';
import { PLAYER_ID } from '../simulation/people';
import type { WorldBuilding } from '../world/worldMap';

/** What a business or an empty storefront is called, and the short sign written on its building. */
export interface BuildingKindInfo {
  sign: string;
  name: string;
}

/**
 * The map's colours, by family: fewer colours, so the map reads at a glance.
 * Each business kind's name is still on its building by the door, and in the town list.
 */
export const MAP_FAMILIES = {
  shops: { name: 'Shops', colour: 0x4caf50 },
  supply: { name: 'Farms, mines, factories, depots, warehouses', colour: 0xff8a50 },
  money: { name: 'Banks and media', colour: 0xfdd835 },
  creatures: { name: 'Creature businesses', colour: 0x7e57c2 },
  builders: { name: 'Builder firms', colour: 0x1a237e },
  colosseum: { name: 'Colosseum', colour: 0xffffff },
  empty: { name: 'Empty storefront', colour: 0xbdbdbd },
} as const;

export type MapFamily = keyof typeof MAP_FAMILIES;

/** Which map family each kind of business belongs to. */
export const FAMILY_OF: Readonly<Record<BusinessKind, MapFamily>> = {
  shop: 'shops',
  luxury: 'shops',
  farm: 'supply',
  distributor: 'supply',
  depot: 'supply',
  mine: 'supply',
  factory: 'supply',
  builder: 'builders',
  media: 'money',
  bank: 'money',
  vet: 'creatures',
  creatureStore: 'creatures',
  breeder: 'creatures',
  kennel: 'creatures',
  trainer: 'creatures',
  pit: 'creatures',
  mill: 'supply',
  workshop: 'supply',
  brewery: 'supply',
  clothing: 'shops',
  tavern: 'shops',
  barber: 'shops',
  sawmill: 'supply',
  joinery: 'supply',
  papermill: 'supply',
  press: 'supply',
  roaster: 'supply',
  furniture: 'shops',
  newsstand: 'shops',
  cafe: 'shops',
};

const EMPTY: BuildingKindInfo = { sign: 'EMPTY', name: 'empty storefront' };
/** The colosseum: the one building of its kind, a pit in the biggest city. */
const COLOSSEUM: BuildingKindInfo = { sign: 'COLOSSEUM', name: 'colosseum' };
/** The municipal building: the council's hall, one in every town (never a business). */
const MUNICIPAL: BuildingKindInfo = { sign: 'TOWN HALL', name: 'municipal building' };

/** Each kind of business, with its sign (short, so it fits by the door) and its name. */
export const BUSINESS_KINDS: Readonly<Record<BusinessKind, BuildingKindInfo>> = {
  shop: { sign: 'SHOP', name: 'shop' },
  luxury: { sign: 'LUXURY', name: 'luxury store' },
  farm: { sign: 'FARM', name: 'farm' },
  distributor: { sign: 'WAREHOUSE', name: 'warehouse' },
  depot: { sign: 'DEPOT', name: 'depot' },
  mine: { sign: 'MINE', name: 'mine' },
  factory: { sign: 'FACTORY', name: 'factory' },
  builder: { sign: 'BUILDERS', name: 'builder firm' },
  media: { sign: 'MEDIA', name: 'media company' },
  bank: { sign: 'BANK', name: 'bank' },
  vet: { sign: 'VET', name: 'vet' },
  creatureStore: { sign: 'CREATURES', name: 'creature store' },
  breeder: { sign: 'BREEDER', name: 'breeder' },
  kennel: { sign: 'KENNEL', name: 'kennel' },
  trainer: { sign: 'TRAINING', name: 'training company' },
  pit: { sign: 'PIT', name: 'fighting pit' },
  mill: { sign: 'MILL', name: 'mill' },
  workshop: { sign: 'WORKSHOP', name: 'workshop' },
  clothing: { sign: 'CLOTHES', name: 'clothing store' },
  brewery: { sign: 'BREWERY', name: 'brewery' },
  tavern: { sign: 'TAVERN', name: 'tavern' },
  barber: { sign: 'BARBER', name: 'barber' },
  sawmill: { sign: 'SAWMILL', name: 'sawmill' },
  joinery: { sign: 'JOINERY', name: 'joinery' },
  furniture: { sign: 'FURNITURE', name: 'furniture store' },
  papermill: { sign: 'PAPER', name: 'paper mill' },
  press: { sign: 'PRESS', name: 'printing press' },
  newsstand: { sign: 'NEWS', name: 'newsstand' },
  roaster: { sign: 'ROASTER', name: 'coffee roaster' },
  cafe: { sign: 'CAFE', name: 'café' },
};

/** A tree company: a farm that grows wood, and clears land for whoever pays (see treeCompanies.ts). */
const TREE_COMPANY: BuildingKindInfo = { sign: 'TREES', name: 'tree company' };

/** A business's sign and name. */
export function kindInfo(market: Pick<FoodMarketState, 'kind' | 'crop'>): BuildingKindInfo {
  return isTreeCompany(market) ? TREE_COMPANY : BUSINESS_KINDS[market.kind];
}

/**
 * The sign on a building: its business's name, or an empty storefront's.
 * Null for homes and anything else, which have no sign.
 */
export function buildingSign(building: WorldBuilding, market: FoodMarketState | undefined): BuildingKindInfo | null {
  if (building.kind === 'arena') return COLOSSEUM;
  if (building.kind === 'municipal') return MUNICIPAL;
  if (market) return kindInfo(market);
  if (building.kind === 'storefront') return EMPTY;
  return null;
}

/** A sign's words with the building's floors on it when it's a high-rise (the user's choice, 2026-12-11): "Shop · 5F". */
export function signWithFloors(sign: string, floors: number): string {
  return floors > 1 ? `${sign} · ${floors}F` : sign;
}

/** A building's family on the world map, or null for one that isn't shown there (homes). */
export function buildingFamily(building: WorldBuilding, market: FoodMarketState | undefined): MapFamily | null {
  if (building.kind === 'arena') return 'colosseum';
  if (market) return FAMILY_OF[market.kind] ?? null;
  if (building.kind === 'storefront') return 'empty';
  return null;
}

/** A building's colour on the world map, or null for one that isn't shown there (homes). */
export function buildingColour(building: WorldBuilding, market: FoodMarketState | undefined): number | null {
  const family = buildingFamily(building, market);
  return family ? MAP_FAMILIES[family].colour : null;
}

/** Whether a building's business is the player's own, or one they're a partner in (drawn with a gold outline). */
export function isPlayersBuilding(market: FoodMarketState | undefined): boolean {
  return market !== undefined && (market.ownerId === PLAYER_ID || market.partners?.[PLAYER_ID] !== undefined);
}

/** The colour legend under the world map: one swatch per family. */
export function mapLegend(): { colour: number; name: string }[] {
  return Object.values(MAP_FAMILIES).map((family) => ({ colour: family.colour, name: family.name }));
}
