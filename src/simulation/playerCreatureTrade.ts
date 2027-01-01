/**
 * The player buying and selling creatures at a creature store (the user, 2026-12-04, at breeders; at creature stores since
 * 2026-12-31; see creatureStoreSimulation.ts): from the store's door or the creatures panel (C), in a town with one.
 *
 * - **Selling**: any creature in the party but the last or a Legendary, for three quarters of its list price. A cheap one is
 *   paid for at once (from the till, then the owner's pocket). A dear one, or any the store can't pay for, goes on display,
 *   and the player is paid when it sells. They can take it back any time.
 * - **Buying**: any creature in the store, of any level, if the party has room.
 */

import { getSpecies, isLegendary } from '../creatures/creatures';
import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { savingsOf } from './bankSimulation';
import { boughtOutright, displayRoom, penRoom, saleList, splitSale, storeOffer, withConsigned, withoutCreature, withPenned } from './creatureStoreSimulation';
import { PLAYER_ID } from './people';
import { intoPocket } from './playerActions';
import { storeIn } from './playerStore';
import type { WorldState } from './world';

export type SellRefusal = 'out-of-town' | 'no-store' | 'no-such-creature' | 'last-creature' | 'legendary' | 'no-room';

/** `onDisplay`: nothing is paid until it sells, for `price` to the player. */
export type SellOutcome =
  | { done: true; storeId: string; creature: Creature; price: number; onDisplay: boolean }
  | { done: false; reason: SellRefusal };

/** The player sells the creature at `index` in their party to the store in this town (null: not in a town), or leaves it on display there. */
export function sellToStore(world: WorldState, townId: string | null, index: number): { world: WorldState; outcome: SellOutcome } {
  const no = (reason: SellRefusal) => ({ world, outcome: { done: false as const, reason } });
  if (townId === null) return no('out-of-town');
  const storeId = storeIn(world, townId);
  if (!storeId) return no('no-store');
  const party = world.people[PLAYER_ID].creatures ?? [];
  const creature = party[index];
  if (!creature) return no('no-such-creature');
  if (party.length <= 1) return no('last-creature');
  if (isLegendary(creature.speciesId)) return no('legendary');
  const store = world.markets[storeId];
  const price = storeOffer(creature);
  const left = party.filter((_, i) => i !== index);
  const till = Math.max(0, store.cash);
  const people: WorldState['people'] = { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], creatures: left } };
  if (boughtOutright(creature) && penRoom(store) && till + Math.max(0, world.people[store.ownerId].bank) >= price) {
    // The till first, then the owner's pocket (the player's own, if the store is theirs).
    const fromTill = Math.min(till, price);
    people[store.ownerId] = { ...people[store.ownerId], bank: people[store.ownerId].bank - (price - fromTill) };
    people[PLAYER_ID] = { ...people[PLAYER_ID], bank: people[PLAYER_ID].bank + price };
    return {
      world: { ...world, people, markets: { ...world.markets, [storeId]: { ...store, ...withPenned(store, creature), cash: store.cash - fromTill } } },
      outcome: { done: true, storeId, creature, price, onDisplay: false },
    };
  }
  if (!displayRoom(store)) return no('no-room');
  return {
    world: { ...world, people, markets: { ...world.markets, [storeId]: { ...store, ...withConsigned(store, { creature, sellerId: PLAYER_ID, since: world.day }) } } },
    outcome: { done: true, storeId, creature, price, onDisplay: true },
  };
}

export type BuyCreatureRefusal = 'out-of-town' | 'no-store' | 'not-for-sale' | 'party-full' | 'cannot-afford';

/** `takenBack`: it was the player's own, on display, so it cost nothing. */
export type BuyCreatureOutcome =
  | { done: true; storeId: string; creature: Creature; price: number; takenBack: boolean }
  | { done: false; reason: BuyCreatureRefusal; price?: number };

/** The player buys the creature at `index` in the sale list of this town's store (null: not in a town), or takes back their own. */
export function buyFromStore(world: WorldState, townId: string | null, index: number): { world: WorldState; outcome: BuyCreatureOutcome } {
  const no = (reason: BuyCreatureRefusal, price?: number) => ({ world, outcome: { done: false as const, reason, ...(price === undefined ? {} : { price }) } });
  if (townId === null) return no('out-of-town');
  const storeId = storeIn(world, townId);
  if (!storeId) return no('no-store');
  const sale = saleList(world.markets[storeId])[index];
  if (!sale) return no('not-for-sale');
  if ((world.people[PLAYER_ID].creatures ?? []).length >= MAX_PARTY_SIZE) return no('party-full');
  const takenBack = sale.sellerId === PLAYER_ID;
  const price = takenBack ? 0 : sale.price;
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford', price);
  const paying = intoPocket(world, price);
  const player = paying.people[PLAYER_ID];
  const store = paying.markets[storeId];
  const people: WorldState['people'] = { ...paying.people, [PLAYER_ID]: { ...player, bank: player.bank - price, creatures: [...(player.creatures ?? []), sale.creature] } };
  // Whoever had it on display gets their part (if they've left the county, the store keeps it all).
  const seller = !takenBack && sale.sellerId !== undefined && people[sale.sellerId] ? sale.sellerId : null;
  const toSeller = seller ? splitSale(sale).seller : 0;
  if (seller) people[seller] = { ...people[seller], bank: people[seller].bank + toSeller };
  return {
    world: { ...paying, people, markets: { ...paying.markets, [storeId]: { ...store, ...withoutCreature(store, index), cash: store.cash + price - toSeller } } },
    outcome: { done: true, storeId, creature: sale.creature, price, takenBack },
  };
}

/** A creature's name and level, e.g. "Rhino (earth), level 4". */
export function creatureLabel(creature: Creature): string {
  const species = getSpecies(creature.speciesId);
  return `${species.name} (${species.type}), level ${creature.level}`;
}
