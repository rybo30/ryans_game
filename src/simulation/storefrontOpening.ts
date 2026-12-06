/**
 * The player opens a business in an empty storefront (the user's design,
 * 2026-12-06). Walk up to the door and choose: buy the building (see
 * landlord.ts), or pick a kind of business to open there. Each kind is
 * listed with what it costs to open and what the same kind of business
 * makes a day, on average, across the county: that's a guide, not a
 * promise. Kinds that need supply the county doesn't have (a luxury store
 * with no works making its line, a builder firm with no brickworks) are
 * still allowed, with a warning.
 *
 * Banks are left out: banks aren't for sale, and one needs a vault and
 * lending rules of its own. The business is built with the same functions
 * the world uses when someone else opens one. No Phaser code.
 */

import { buildingById, countyOf, TOWNS } from '../world/worldMap';
import { FACTORY_NAMES, lineFor } from './industrySimulation';
import { luxuryPrice } from './luxurySimulation';
import { createBreeder } from './breederSimulation';
import { createBuilder } from './constructionSimulation';
import { createCreatureStore } from './creatureStoreSimulation';
import { openingBasePrice, openingCost } from './businessSimulation';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { createKennel } from './kennelSimulation';
import { createMedia } from './mediaSimulation';
import { createPit } from './pitSimulation';
import { createVet } from './vetSimulation';
import { savingsOf } from './bankSimulation';
import { hasTrackRecord } from './investmentSimulation';
import { intoPocket, leaveJob, record } from './playerActions';
import { PLAYER_ID, townOfBuilding } from './people';
import { averageProfit } from './workSimulation';
import type { WorldEvent, WorldState } from './world';

/** The kinds a player can open in a storefront, in the order the menu lists them. */
export const OPENABLE_KINDS = ['shop', 'luxury', 'media', 'vet', 'creatureStore', 'breeder', 'kennel', 'pit', 'builder'] as const;
export type OpenableKind = (typeof OPENABLE_KINDS)[number];

export const OPENABLE_NAMES: Readonly<Record<OpenableKind, string>> = {
  shop: 'Food shop',
  luxury: 'Luxury store',
  media: 'Media company',
  vet: 'Vet',
  creatureStore: 'Creature store',
  breeder: 'Breeder',
  kennel: 'Kennel',
  pit: 'Fighting pit',
  builder: 'Builder firm',
};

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

/** Whether the kind can be opened in this town at all (builder firms aren't in farm towns). */
function openableHere(kind: OpenableKind, townId: string): boolean {
  return !(kind === 'builder' && TOWNS[townId].type === 'rural');
}

/** What the county lacks for a kind to work: a luxury store needs its line's works; a builder firm, a brickworks. */
function supplyWarning(world: WorldState, kind: OpenableKind, townId: string): string | null {
  const county = countyOf(townId);
  const factories = Object.values(world.markets).filter((m) => m.kind === 'factory' && countyOf(townOfBuilding(m.buildingId)) === county);
  if (kind === 'luxury') {
    const line = lineFor(townId, Object.values(world.markets).filter((m) => m.kind === 'luxury'));
    return factories.some((f) => f.material === line) ? null : `there's no ${FACTORY_NAMES[line]} in the county yet, so it would have nothing to sell`;
  }
  if (kind === 'builder') {
    return factories.some((f) => f.material === 'stone') ? null : `there's no ${FACTORY_NAMES.stone} in the county yet, so it would have no bricks`;
  }
  return null;
}

/** Every kind the player can open in an empty storefront in this building's town, the best earners nearby first. */
export function openingOptions(world: WorldState, buildingId: string): OpeningOption[] {
  const townId = townOfBuilding(buildingId);
  const cost = openingCost(openingBasePrice(townId));
  const county = countyOf(townId);
  const markets = Object.values(world.markets);
  return OPENABLE_KINDS.filter((kind) => openableHere(kind, townId))
    .map((kind) => {
      const same = markets.filter((m) => m.kind === kind && countyOf(townOfBuilding(m.buildingId)) === county);
      const tracked = same.filter(hasTrackRecord);
      const average = tracked.length === 0 ? null : Math.floor(tracked.reduce((sum, m) => sum + averageProfit(m), 0) / tracked.length);
      return { kind, name: OPENABLE_NAMES[kind], cost, count: same.length, averageProfit: average, warning: supplyWarning(world, kind, townId) };
    })
    .sort((a, b) => (b.averageProfit ?? -1) - (a.averageProfit ?? -1) || OPENABLE_KINDS.indexOf(a.kind) - OPENABLE_KINDS.indexOf(b.kind));
}

export type OpenRefusal = 'not-empty' | 'not-openable' | 'cannot-afford';
export type OpenOutcome = { done: true; kind: OpenableKind; cost: number; marketId: string } | { done: false; reason: OpenRefusal };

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
    case 'pit':
      return { ...createPit(id, ownerId, basePrice, buildingId), cash: cost };
    case 'builder':
      return { ...createBuilder(id, ownerId, basePrice, buildingId), cash: cost };
  }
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
  const no = (reason: OpenRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] as WorldEvent[] });
  const taken = Object.values(world.markets).some((m) => m.buildingId === buildingId);
  if (taken || buildingById(buildingId).kind !== 'storefront') return no('not-empty');
  if (!isOpenableKind(kind)) return no('not-openable');
  const townId = townOfBuilding(buildingId);
  if (!openableHere(kind, townId)) return no('not-openable');
  const basePrice = openingBasePrice(townId);
  const cost = openingCost(basePrice);
  if (savingsOf(world, PLAYER_ID) < cost) return no('cannot-afford');

  const left = leaveJob(world);
  const paid = intoPocket(left.world, cost);
  const people = { ...paid.people, [PLAYER_ID]: { ...paid.people[PLAYER_ID], bank: paid.people[PLAYER_ID].bank - cost } };
  // Ids use dashes, as the other businesses' do ("creature-store", not "creatureStore").
  const marketId = uniqueMarketId(paid.markets, `${townId}-${kind.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}-player`);
  const market = makeBusiness(kind, marketId, basePrice, buildingId, cost, paid);
  const next = record({ ...paid, people, markets: { ...paid.markets, [marketId]: market } }, left.events);
  return { world: next, outcome: { done: true, kind, cost, marketId }, events: left.events };
}
