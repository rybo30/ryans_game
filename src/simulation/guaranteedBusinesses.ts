/**
 * Guaranteed businesses (an experiment, 2026-12-05): a world can start with
 * at least one of each business kind that lives in a storefront, so the
 * county never begins without a vet, a breeder and so on. Off by default
 * (see `guaranteed` in createWorldState); the world report switches it on
 * with WORLD_GUARANTEE=1 to compare the two.
 *
 * For each kind the county lacks, the first storefront (in town order, with
 * empty ones first) in a town that suits the kind takes one:
 * - an empty storefront gets a new owner, who lives above it;
 * - a food shop is turned into the new kind, and its owner (who lives above
 *   it) runs the new business, as if they'd sold up and started again.
 *   Shops owned by councillors, and owners too poor to pay, are skipped.
 * Storefronts that are left alone (banks, luxury stores, councillors' shops)
 * stay as the generator made them.
 */

import { buildingsIn, TOWNS } from '../world/worldMap';
import { createBreeder } from './breederSimulation';
import { createBuilder } from './constructionSimulation';
import { createCreatureStore } from './creatureStoreSimulation';
import { openingCost } from './businessSimulation';
import { createKennel } from './kennelSimulation';
import { createMedia } from './mediaSimulation';
import { createPit } from './pitSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import { inventPerson } from './population';
import { SeededRandom } from './random';
import type { GeneratedWorld } from './worldGenerator';
import type { PersonState } from './people';
import { createVet } from './vetSimulation';

/** The storefront business kinds a guaranteed world starts with at least one of. Banks and luxury stores already come with every suburb and city (see worldGenerator.ts). */
export const GUARANTEED_KINDS = ['vet', 'creatureStore', 'breeder', 'kennel', 'pit', 'media', 'builder'] as const;
export type GuaranteedKind = (typeof GUARANTEED_KINDS)[number];

/** Which kinds were added, which were already there, and which could not be placed (no suitable storefront or owner). */
export interface GuaranteeResult {
  added: GuaranteedKind[];
  present: GuaranteedKind[];
  missing: GuaranteedKind[];
}

/** The word used in a market's id, as runBusinesses names them. */
const WORD: Record<GuaranteedKind, string> = {
  vet: 'vet',
  creatureStore: 'creature-store',
  breeder: 'breeder',
  kennel: 'kennel',
  pit: 'pit',
  media: 'media',
  builder: 'builder',
};

/** A business of the kind, in a storefront, at `basePrice`. */
function makeBusiness(kind: GuaranteedKind, id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  switch (kind) {
    case 'vet':
      return createVet(id, ownerId, basePrice, buildingId);
    case 'creatureStore':
      return createCreatureStore(id, ownerId, basePrice, buildingId);
    case 'breeder':
      return createBreeder(id, ownerId, basePrice, buildingId);
    case 'kennel':
      return createKennel(id, ownerId, basePrice, buildingId);
    case 'pit':
      return createPit(id, ownerId, basePrice, buildingId);
    case 'media':
      return createMedia(id, ownerId, basePrice, buildingId);
    case 'builder':
      return createBuilder(id, ownerId, basePrice, buildingId);
  }
}

/**
 * Adds every guaranteed kind the generated world lacks (see the file's
 * comment). Changes `world` in place: it runs right after generation, before
 * the state is built.
 */
export function guaranteeBusinesses(world: GeneratedWorld, seed: number, towns: readonly string[]): GuaranteeResult {
  const random = new SeededRandom(((seed ^ 0x6b43a9b5) >>> 0) || 1);
  const roll = () => random.next();
  const usedNames = new Set(Object.values(world.people).map((p) => p.name));
  const usedIds = new Set(Object.keys(world.people));
  const result: GuaranteeResult = { added: [], present: [], missing: [] };

  for (const kind of GUARANTEED_KINDS) {
    if (Object.values(world.markets).some((m) => m.kind === kind)) {
      result.present.push(kind);
      continue;
    }
    const placed = placeKind(world, kind, towns, roll, usedNames, usedIds);
    (placed ? result.added : result.missing).push(kind);
  }
  return result;
}

/** Places one kind in the first suitable storefront. True if it was placed. */
function placeKind(
  world: GeneratedWorld,
  kind: GuaranteedKind,
  towns: readonly string[],
  roll: () => number,
  usedNames: Set<string>,
  usedIds: Set<string>,
): boolean {
  const occupied = new Map(Object.values(world.markets).map((m) => [m.buildingId, m]));
  const candidates: { townId: string; buildingId: string; shop?: FoodMarketState }[] = [];
  for (const townId of [...towns].sort()) {
    if (kind === 'builder' && TOWNS[townId].type === 'rural') continue;
    for (const building of buildingsIn(townId)) {
      if (building.kind !== 'storefront') continue;
      const market = occupied.get(building.id);
      if (!market) {
        candidates.push({ townId, buildingId: building.id });
        continue;
      }
      if (market.kind !== 'shop') continue;
      if (world.people[market.ownerId]?.role === 'politician') continue;
      candidates.push({ townId, buildingId: building.id, shop: market });
    }
  }
  // Empty storefronts first; a shop is turned into the business only if none is left.
  candidates.sort((a, b) => Number(a.shop !== undefined) - Number(b.shop !== undefined));

  for (const { townId, buildingId, shop } of candidates) {
    const profile = TOWNS[townId].profile;
    const between = ([min, max]: readonly [number, number]) => min + Math.floor(roll() * (max - min + 1));
    const basePrice = between(profile.basePrice);
    const cost = openingCost(basePrice);
    let ownerId: string;
    let cash = cost;
    if (shop) {
      // The shop's owner pays for the new business from their own savings (and the shop's till comes with them).
      if (world.people[shop.ownerId].bank < cost) continue;
      ownerId = shop.ownerId;
      cash += shop.cash;
      world.people[ownerId] = { ...world.people[ownerId], bank: world.people[ownerId].bank - cost };
      removeShop(world, shop, ownerId);
    } else {
      const made = inventPerson(roll, usedNames, usedIds, 'shop-owner', cost + between(profile.ownerSavings), buildingId, townId);
      world.people[made.id] = made.person;
      ownerId = made.id;
      world.people[ownerId] = { ...world.people[ownerId], bank: world.people[ownerId].bank - cost };
    }
    const id = uniqueId(world, `${townId}-${WORD[kind]}`);
    world.markets[id] = { ...makeBusiness(kind, id, ownerId, basePrice, buildingId), cash };
    return true;
  }
  return false;
}

/** Takes a food shop out of the world, as a closure does, but its owner (who lives above it) stays on. */
function removeShop(world: GeneratedWorld, shop: FoodMarketState, ownerId: string): void {
  for (const worker of shop.workers) world.people[worker.personId] = { ...world.people[worker.personId], role: 'unemployed' };
  delete world.markets[shop.id];
  for (const gangId of Object.keys(world.gangs)) {
    const { [shop.id]: _dropped, ...rackets } = world.gangs[gangId].rackets;
    world.gangs[gangId] = { ...world.gangs[gangId], rackets };
  }
  for (const officerId of Object.keys(world.officers)) {
    const { [shop.id]: _dropped, ...beats } = world.officers[officerId].beats;
    world.officers[officerId] = { ...world.officers[officerId], beats };
  }
  // The owner keeps their home (it's above the new business), so they're not homeless.
  const owner: PersonState = world.people[ownerId];
  world.people[ownerId] = { ...owner, role: 'shop-owner' };
}

/** `base`, or `base-2`, `base-3`... whichever is free among the world's markets. */
function uniqueId(world: GeneratedWorld, base: string): string {
  let id = `${base}-1`;
  for (let n = 2; world.markets[id]; n++) id = `${base}-${n}`;
  return id;
}
