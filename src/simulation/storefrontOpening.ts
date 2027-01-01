/**
 * The player opens a business in an empty storefront (the user's design,
 * 2026-12-06). Walk up to the door and choose: buy the building (see
 * landlord.ts), or pick a kind of business to open there. Each kind is
 * listed with what it costs to open and what the same kind of business
 * makes a day, on average, across the county: that's a guide, not a
 * promise. Kinds that need a working supplier the area doesn't have (a shop
 * with no working depot or warehouse, a luxury store with no works making its
 * line, a builder firm with no brickworks) can't open: the chain is built from
 * the bottom up (2026-12-10, see openingRules.ts).
 *
 * Banks are left out: banks aren't for sale, and one needs a vault and
 * lending rules of its own. The business is built with the same functions
 * the world uses when someone else opens one. No Phaser code.
 */

import { buildingById, countyOf, TOWNS } from '../world/worldMap';
import { createFactory, createMine, FACTORY_NAMES, industryOf, lineFor } from './industrySimulation';
import { luxuryPrice } from './luxurySimulation';
import { createBreeder } from './breederSimulation';
import { createBuilder } from './constructionSimulation';
import { createCreatureStore } from './creatureStoreSimulation';
import { middlemanPrice, newShopPrices, openingBasePrice, openingCost } from './businessSimulation';
import { createFarm } from './farmSimulation';
import { createDistributor } from './distributorSimulation';
import { createDepot } from './depotSimulation';
import { MATERIAL_NAMES } from '../world/industry';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { createKennel } from './kennelSimulation';
import { createTrainer } from './trainingSimulation';
import { createMedia } from './mediaSimulation';
import { createPit } from './pitSimulation';
import { createVet } from './vetSimulation';
import { savingsOf } from './bankSimulation';
import { businessKindFor, storefrontIndustryOf, supplyNeed, supplyReady } from './openingRules';
import { hasTrackRecord } from './investmentSimulation';
import { intoPocket, leaveJob, record } from './playerActions';
import { PLAYER_ID, townOfBuilding } from './people';
import { averageProfit } from './workSimulation';
import type { WorldEvent, WorldState } from './world';

/** The kinds a player can open in a storefront, in the order the menu lists them. */
export const STOREFRONT_KINDS = ['shop', 'luxury', 'media', 'vet', 'creatureStore', 'breeder', 'kennel', 'trainer', 'pit', 'builder',
  // The wants chains (clothing, taverns, barbers, furniture, newspapers and coffee), every link of them (2026-12-23).
  'mill', 'workshop', 'brewery', 'sawmill', 'joinery', 'papermill', 'press', 'roaster', 'clothing', 'tavern', 'barber', 'furniture', 'newsstand', 'cafe',
] as const;
/**
 * The links lower down the chains, each opened in its own kind of building (2026-12-10): a farm on a farm, a warehouse
 * in a warehouse, a depot in a depot, a mine at a mine head, a factory in a factory. So the player can build a chain
 * from the bottom up, as NPCs do.
 */
export const CHAIN_BUILDING_KINDS = ['farm', 'distributor', 'depot', 'mine', 'factory'] as const;
export const OPENABLE_KINDS = [...STOREFRONT_KINDS, ...CHAIN_BUILDING_KINDS] as const;
export type OpenableKind = (typeof OPENABLE_KINDS)[number];

export const OPENABLE_NAMES: Readonly<Record<OpenableKind, string>> = {
  shop: 'Food shop',
  luxury: 'Luxury store',
  media: 'Media company',
  vet: 'Vet',
  creatureStore: 'Creature store',
  breeder: 'Breeder',
  kennel: 'Kennel',
  trainer: 'Training company',
  pit: 'Fighting pit',
  builder: 'Builder firm',
  mill: 'Cloth mill',
  workshop: 'Clothes workshop',
  clothing: 'Clothing store',
  brewery: 'Brewery',
  tavern: 'Tavern',
  barber: 'Barber',
  sawmill: 'Sawmill',
  joinery: 'Joinery',
  furniture: 'Furniture store',
  papermill: 'Paper mill',
  press: 'Printing press',
  newsstand: 'Newsstand',
  roaster: 'Coffee roaster',
  cafe: 'Café',
  farm: 'Farm',
  distributor: 'Warehouse (distributor)',
  depot: 'Depot',
  mine: 'Mine',
  factory: 'Factory',
};

/** Whether a building can take a business the player opens: an empty storefront, or an empty farm, warehouse, depot, mine or factory. */
export function isOpenableBuilding(buildingKind: string): boolean {
  return buildingKind === 'storefront' || businessKindFor(buildingKind) !== null;
}

export function isOpenableKind(kind: string): kind is OpenableKind {
  return (OPENABLE_KINDS as readonly string[]).includes(kind);
}

/** One kind on the menu: what it costs, what the county's businesses of it make, and what it's missing. */
export interface OpeningOption {
  kind: OpenableKind;
  name: string;
  cost: number;
  /** Businesses of this kind in the county (the surrounding towns). */
  count: number;
  /** Their average profit a day, over those with a track record; null if none has one yet. */
  averageProfit: number | null;
  /** What the county is missing for it to work, or null if nothing is. */
  warning: string | null;
}

/** Whether the kind can be opened in this building: storefront kinds in a storefront (no builder firms in farm towns); each chain link in its own kind of building. */
function openableHere(kind: OpenableKind, buildingId: string): boolean {
  const building = buildingById(buildingId);
  if (building.kind !== 'storefront') return businessKindFor(building.kind) === kind;
  if (!(STOREFRONT_KINDS as readonly string[]).includes(kind)) return false;
  return !(kind === 'builder' && TOWNS[building.townId].type === 'rural');
}

/** What the area lacks for a kind to open: a working supplier below it (see openingRules.ts), or null if nothing. */
function supplyWarning(world: WorldState, kind: OpenableKind, townId: string): string | null {
  const line = kind === 'luxury' ? lineFor(townId, Object.values(world.markets).filter((m) => m.kind === 'luxury')) : undefined;
  if (supplyReady(kind, townId, world.markets, line)) return null;
  if (kind === 'shop') return "there's no working depot in town or warehouse in the county to supply it";
  if (kind === 'luxury') return `there's no working ${FACTORY_NAMES[line!]} in the county, so it would have nothing to sell`;
  if (kind === 'builder') return `there's no working ${FACTORY_NAMES.stone} in the county, so it would have no bricks`;
  if (kind === 'distributor') return "there's no working farm in the county to buy food from";
  if (kind === 'depot') return "there's no working warehouse in the county to buy food from";
  if (kind === 'factory') {
    const material = industryOf(townId);
    return `there's no working ${material ? MATERIAL_NAMES[material] : ''} mine in the county to buy from`.replace('  ', ' ');
  }
  // A storefront chain's link: name the link below it.
  const need = supplyNeed(kind, townId, world.markets);
  const crop = need?.kind === 'farm' ? storefrontIndustryOf(kind)?.industry.crop : undefined;
  if (need) return `there's no working ${crop ? `${crop} farm` : BUSINESS_WORDS[need.kind] ?? need.kind} in the county to supply it`;
  return null;
}

/** Links whose names aren't one plain word, for the warnings above. */
const BUSINESS_WORDS: Readonly<Partial<Record<string, string>>> = { papermill: 'paper mill', press: 'printing press', roaster: 'coffee roaster' };

/** Every kind the player can open in an empty storefront in this building's town, the best earners nearby first. */
export function openingOptions(world: WorldState, buildingId: string): OpeningOption[] {
  const townId = townOfBuilding(buildingId);
  const county = countyOf(townId);
  const markets = Object.values(world.markets);
  return OPENABLE_KINDS.filter((kind) => openableHere(kind, buildingId))
    .map((kind) => {
      const same = markets.filter((m) => m.kind === kind && countyOf(townOfBuilding(m.buildingId)) === county);
      const tracked = same.filter(hasTrackRecord);
      const average = tracked.length === 0 ? null : Math.floor(tracked.reduce((sum, m) => sum + averageProfit(m), 0) / tracked.length);
      return { kind, name: OPENABLE_NAMES[kind], cost: openingCost(openingPriceFor(kind, townId)), count: same.length, averageProfit: average, warning: supplyWarning(world, kind, townId) };
    })
    .sort((a, b) => (b.averageProfit ?? -1) - (a.averageProfit ?? -1) || OPENABLE_KINDS.indexOf(a.kind) - OPENABLE_KINDS.indexOf(b.kind));
}

export type OpenRefusal = 'not-empty' | 'not-openable' | 'no-supply' | 'cannot-afford';
export type OpenOutcome = { done: true; kind: OpenableKind; cost: number; marketId: string } | { done: false; reason: OpenRefusal; kind?: OpenableKind };

/**
 * The opening cost goes into the new business's till. Nothing is stocked on
 * day one: a shop restocks from its supply chain at the day's end, which pays
 * the suppliers (buying stock here would make the money vanish).
 */
function makeBusiness(kind: OpenableKind, id: string, basePrice: number, buildingId: string, cost: number, world: WorldState): FoodMarketState {
  const ownerId = PLAYER_ID;
  switch (kind) {
    case 'shop':
      return { ...createFoodMarket(id, ownerId, basePrice, buildingId), cash: cost };
    case 'luxury': {
      const stores = Object.values(world.markets).filter((m) => m.kind === 'luxury');
      return {
        ...createFoodMarket(id, ownerId, basePrice, buildingId, 'luxury'),
        price: luxuryPrice(basePrice),
        stock: 0,
        cash: cost,
        material: lineFor(townOfBuilding(buildingId), stores),
      };
    }
    case 'media':
      return { ...createMedia(id, ownerId, basePrice, buildingId), cash: cost };
    case 'vet':
      return { ...createVet(id, ownerId, basePrice, buildingId), cash: cost };
    case 'creatureStore':
      return { ...createCreatureStore(id, ownerId, basePrice, buildingId), cash: cost };
    case 'breeder':
      return { ...createBreeder(id, ownerId, basePrice, buildingId), cash: cost };
    case 'kennel':
      return { ...createKennel(id, ownerId, basePrice, buildingId), cash: cost };
    case 'trainer':
      return { ...createTrainer(id, ownerId, basePrice, buildingId), cash: cost };
    case 'pit':
      return { ...createPit(id, ownerId, basePrice, buildingId), cash: cost };
    case 'builder':
      return { ...createBuilder(id, ownerId, basePrice, buildingId), cash: cost };
    case 'farm':
      return { ...createFarm(id, ownerId, basePrice, buildingId), cash: cost };
    case 'distributor':
      return { ...createDistributor(id, ownerId, basePrice, buildingId), cash: cost };
    case 'depot':
      return { ...createDepot(id, ownerId, basePrice, buildingId), cash: cost };
    case 'mine':
      return { ...createMine(id, ownerId, basePrice, buildingId, industryOf(townOfBuilding(buildingId))!), cash: cost };
    case 'factory':
      return { ...createFactory(id, ownerId, basePrice, buildingId, industryOf(townOfBuilding(buildingId))!), cash: cost };
    default:
      return { ...createFoodMarket(id, ownerId, basePrice, buildingId, kind), stock: 0, cash: cost };
  }
}

/** A new business's base price: a warehouse's and a depot's is the town's cheapest (it sets their rent and what they pay), as the world's own; the rest, the town's usual. */
function openingPriceFor(kind: OpenableKind, townId: string): number {
  return kind === 'distributor' || kind === 'depot' ? middlemanPrice(newShopPrices(townId)) : openingBasePrice(townId);
}

/** `base`, or `base-2`, `base-3`... whichever is free among the world's markets. */
function uniqueMarketId(markets: WorldState['markets'], base: string): string {
  let id = `${base}-1`;
  for (let n = 2; markets[id]; n++) id = `${base}-${n}`;
  return id;
}

/**
 * The player opens a business of `kind` in an empty storefront: they leave
 * any job, and pay the opening cost from their savings. The business is theirs
 * outright; its rent goes to whoever owns the building (the council, unless
 * the player bought it first).
 */
export function openBusiness(world: WorldState, buildingId: string, kind: OpenableKind): { world: WorldState; outcome: OpenOutcome; events: WorldEvent[] } {
  const no = (reason: OpenRefusal) => ({ world, outcome: { done: false as const, reason, ...(reason === 'no-supply' ? { kind } : {}) }, events: [] as WorldEvent[] });
  const taken = Object.values(world.markets).some((m) => m.buildingId === buildingId);
  if (taken || !isOpenableBuilding(buildingById(buildingId).kind)) return no('not-empty');
  if (!isOpenableKind(kind)) return no('not-openable');
  const townId = townOfBuilding(buildingId);
  if (!openableHere(kind, buildingId)) return no('not-openable');
  if (supplyWarning(world, kind, townId) !== null) return no('no-supply');
  const basePrice = openingPriceFor(kind, townId);
  const cost = openingCost(basePrice);
  if (savingsOf(world, PLAYER_ID) < cost) return no('cannot-afford');

  const left = leaveJob(world);
  const paid = intoPocket(left.world, cost);
  const people = { ...paid.people, [PLAYER_ID]: { ...paid.people[PLAYER_ID], bank: paid.people[PLAYER_ID].bank - cost } };
  // Ids use dashes, as the other businesses' do ("creature-store", not "creatureStore"). Chain links take the same ids
  // as NPCs' ("<town>-warehouse-<n>"), which is how the world tells a farm, warehouse, depot, mine or factory by its id.
  const chainWord = kind === 'distributor' ? 'warehouse' : kind;
  const marketId = (CHAIN_BUILDING_KINDS as readonly string[]).includes(kind)
    ? uniqueMarketId(paid.markets, `${townId}-${chainWord}`)
    : uniqueMarketId(paid.markets, `${townId}-${kind.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}-player`);
  const market = makeBusiness(kind, marketId, basePrice, buildingId, cost, paid);
  const next = record({ ...paid, people, markets: { ...paid.markets, [marketId]: market } }, left.events);
  return { world: next, outcome: { done: true, kind, cost, marketId }, events: left.events };
}
