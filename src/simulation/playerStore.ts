/**
 * The player at a creature store, and using what they bought (the user,
 * 2026-12-04; see docs/CREATURES.md):
 *
 * - **Buying**: from the creatures panel (C), only while standing in a town
 *   with a creature store. One item at a time, at its fixed price; the money
 *   goes into the store's till.
 * - **Medicine** (anywhere): heals the most hurt creature that's still
 *   standing, fully.
 * - **A revive** (anywhere): brings the first knocked-out creature back at
 *   half health.
 * - **Foods** are put out in battle; `usedItem` takes one from the bag.
 */

import { isKnockedOut, type Creature } from '../creatures/creature';
import { countOf, ITEMS, REVIVE_HEALTH_PERCENT, withItem, type ItemId } from '../creatures/items';
import { savingsOf } from './bankSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { gangOf, intoPocket } from './playerActions';
import { blackMarketItem, BLACK_MARKET_ITEMS } from './blackMarket';
import type { PersonState } from './people';
import type { WorldState } from './world';

/** The creature store a town's people go to: its first open one, or null if it has none. */
export function storeIn(world: WorldState, townId: string): string | null {
  return (
    Object.keys(world.markets)
      .sort()
      .find((id) => world.markets[id].kind === 'creatureStore' && !world.markets[id].wrecked && townOfBuilding(world.markets[id].buildingId) === townId) ?? null
  );
}

export type BuyRefusal = 'out-of-town' | 'no-store' | 'cannot-afford';

export type BuyOutcome = { done: true; storeId: string; item: ItemId; price: number } | { done: false; item: ItemId; reason: BuyRefusal };

/** The player buys one of an item at the creature store in the town they're in (null: not in a town). */
export function buyItem(world: WorldState, townId: string | null, item: ItemId): { world: WorldState; outcome: BuyOutcome } {
  const no = (reason: BuyRefusal) => ({ world, outcome: { done: false as const, item, reason } });
  if (townId === null) return no('out-of-town');
  const storeId = storeIn(world, townId);
  if (!storeId) return no('no-store');
  const { price } = ITEMS[item];
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford');
  const paying = intoPocket(world, price);
  const player = paying.people[PLAYER_ID];
  const store = paying.markets[storeId];
  const next: WorldState = {
    ...paying,
    people: { ...paying.people, [PLAYER_ID]: { ...player, bank: player.bank - price, items: withItem(player.items, item, 1) } },
    markets: { ...paying.markets, [storeId]: { ...store, cash: store.cash + price } },
  };
  return { world: next, outcome: { done: true, storeId, item, price } };
}

/** The world with one of an item taken from the player's bag (e.g. a food put out in battle). */
export function usedItem(world: WorldState, item: ItemId): WorldState {
  const player = world.people[PLAYER_ID];
  return { ...world, people: { ...world.people, [PLAYER_ID]: { ...player, items: withItem(player.items, item, -1) } } };
}

export type UseRefusal = 'none-left' | 'nobody-needs-it';

export type UseOutcome = { done: true; item: 'medicine' | 'revive'; index: number; creature: Creature } | { done: false; item: 'medicine' | 'revive'; reason: UseRefusal };

/** Which creature medicine would go to: the most hurt one still standing (-1: none is). */
export function medicineTarget(party: readonly Creature[]): number {
  let best = -1;
  party.forEach((c, i) => {
    if (isKnockedOut(c) || c.health >= c.level) return;
    if (best < 0 || c.level - c.health > party[best].level - party[best].health) best = i;
  });
  return best;
}

/** A knocked-out creature brought back: half its full health, at least 1. */
export function revived(creature: Creature): Creature {
  return { ...creature, health: Math.max(1, Math.floor((creature.level * REVIVE_HEALTH_PERCENT) / 100)) };
}

/** The player gives medicine (to the most hurt creature standing) or a revive (to the first knocked out). */
export function useOnParty(world: WorldState, item: 'medicine' | 'revive'): { world: WorldState; outcome: UseOutcome } {
  const player = world.people[PLAYER_ID];
  const party = player.creatures ?? [];
  if (countOf(player.items, item) === 0) return { world, outcome: { done: false, item, reason: 'none-left' } };
  const index = item === 'medicine' ? medicineTarget(party) : party.findIndex(isKnockedOut);
  if (index < 0) return { world, outcome: { done: false, item, reason: 'nobody-needs-it' } };
  const creature = item === 'medicine' ? { ...party[index], health: party[index].level } : revived(party[index]);
  const next: WorldState = {
    ...world,
    people: {
      ...world.people,
      [PLAYER_ID]: { ...player, items: withItem(player.items, item, -1), creatures: party.map((c, i) => (i === index ? creature : c)) },
    },
  };
  return { world: next, outcome: { done: true, item, index, creature } };
}

// --- black-market goods (2026-12-08) ---

/** One kind of good, and how many, that someone is holding. */
export interface HeldGood {
  id: string;
  name: string;
  count: number;
}

/** The black-market goods someone is holding, by kind, in catalogue order (empty if none). */
export function goodsHeld(person: PersonState | undefined): HeldGood[] {
  if (!person?.goods) return [];
  return BLACK_MARKET_ITEMS.filter((item) => (person.goods?.[item.id] ?? 0) > 0).map((item) => ({ id: item.id, name: item.name, count: person.goods?.[item.id] ?? 0 }));
}

export type GoodsRefusal = 'not-a-gang-member' | 'none-left' | 'cannot-afford';

export type GoodsOutcome = { done: true; goodId: string; price: number; gangId: string } | { done: false; goodId: string; reason: GoodsRefusal };

/**
 * The player buys one black-market good from a gang member who is holding some (2026-12-08). The price goes into the
 * gang's bank, not the seller's pocket: the gang runs the trade. Only members of a gang can sell.
 */
export function buyBlackMarketGood(world: WorldState, sellerId: string, goodId: string): { world: WorldState; outcome: GoodsOutcome } {
  const no = (reason: GoodsRefusal) => ({ world, outcome: { done: false as const, goodId, reason } });
  const gang = gangOf(world, sellerId);
  if (!gang) return no('not-a-gang-member');
  const seller = world.people[sellerId];
  if ((seller?.goods?.[goodId] ?? 0) < 1) return no('none-left');
  const { price } = blackMarketItem(goodId);
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford');
  const paying = intoPocket(world, price);
  const player = paying.people[PLAYER_ID];
  const left = (seller.goods?.[goodId] ?? 0) - 1;
  const sellerGoods = { ...seller.goods };
  if (left === 0) delete sellerGoods[goodId];
  else sellerGoods[goodId] = left;
  const next: WorldState = {
    ...paying,
    people: {
      ...paying.people,
      [PLAYER_ID]: { ...player, bank: player.bank - price, goods: { ...player.goods, [goodId]: (player.goods?.[goodId] ?? 0) + 1 } },
      [sellerId]: { ...paying.people[sellerId], goods: sellerGoods },
    },
    gangs: { ...paying.gangs, [gang.id]: { ...paying.gangs[gang.id], bank: paying.gangs[gang.id].bank + price } },
  };
  return { world: next, outcome: { done: true, goodId, price, gangId: gang.id } };
}
