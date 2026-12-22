/**
 * The player at a breeder (the user, 2026-12-04; see docs/CREATURES.md):
 * from the creatures panel (C), only while standing in a town with one.
 *
 * - **Selling**: any creature in the party but the last, for three quarters of its list
 *   price, if the pens have room and the breeder can pay (from the till,
 *   then the owner's own pocket).
 * - **Buying**: any creature it has for sale (up to level 10), at its list
 *   price, if the party has room.
 */

import { getSpecies, isLegendary } from '../creatures/creatures';
import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { savingsOf } from './bankSimulation';
import { BREEDER_RULES, breederOffer, breederPrice, forSale } from './breederSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { intoPocket } from './playerActions';
import type { WorldState } from './world';

/** The breeder a town's people go to: its first open one, or null if it has none. */
export function breederIn(world: WorldState, townId: string): string | null {
  return (
    Object.keys(world.markets)
      .sort()
      .find((id) => world.markets[id].kind === 'breeder' && !world.markets[id].wrecked && townOfBuilding(world.markets[id].buildingId) === townId) ?? null
  );
}

/** What the breeder can spend: its till, then its owner's pocket. */
function canPay(world: WorldState, breederId: string): number {
  const breeder = world.markets[breederId];
  return Math.max(0, breeder.cash) + Math.max(0, world.people[breeder.ownerId].bank);
}

export type SellRefusal = 'out-of-town' | 'no-breeder' | 'no-such-creature' | 'last-creature' | 'legendary' | 'pens-full' | 'breeder-broke';

export type SellOutcome =
  | { done: true; breederId: string; creature: Creature; price: number }
  | { done: false; reason: SellRefusal; price?: number };

/** The player sells the creature at `index` in their party to the breeder in this town (null: not in a town). */
export function sellToBreeder(world: WorldState, townId: string | null, index: number): { world: WorldState; outcome: SellOutcome } {
  const no = (reason: SellRefusal, price?: number) => ({ world, outcome: { done: false as const, reason, ...(price === undefined ? {} : { price }) } });
  if (townId === null) return no('out-of-town');
  const breederId = breederIn(world, townId);
  if (!breederId) return no('no-breeder');
  const party = world.people[PLAYER_ID].creatures ?? [];
  const creature = party[index];
  if (!creature) return no('no-such-creature');
  if (party.length <= 1) return no('last-creature');
  if (isLegendary(creature.speciesId)) return no('legendary');
  const breeder = world.markets[breederId];
  if ((breeder.pens?.length ?? 0) >= BREEDER_RULES.pens) return no('pens-full');
  const price = breederOffer(creature);
  if (canPay(world, breederId) < price) return no('breeder-broke', price);
  // The till first, then the owner's pocket.
  const fromTill = Math.min(Math.max(0, breeder.cash), price);
  const owner = world.people[breeder.ownerId];
  const player = world.people[PLAYER_ID];
  const next: WorldState = {
    ...world,
    people: {
      ...world.people,
      [breeder.ownerId]: { ...owner, bank: owner.bank - (price - fromTill) },
      [PLAYER_ID]: { ...player, bank: player.bank + price, creatures: party.filter((_, i) => i !== index) },
    },
    markets: { ...world.markets, [breederId]: { ...breeder, cash: breeder.cash - fromTill, pens: [...(breeder.pens ?? []), creature] } },
  };
  // (If the player owns the breeder, they pay themselves: the pocket line above and below are the same person.)
  if (breeder.ownerId === PLAYER_ID) {
    next.people[PLAYER_ID] = { ...player, bank: player.bank + fromTill, creatures: party.filter((_, i) => i !== index) };
  }
  return { world: next, outcome: { done: true, breederId, creature, price } };
}

export type BuyCreatureRefusal = 'out-of-town' | 'no-breeder' | 'not-for-sale' | 'party-full' | 'cannot-afford';

export type BuyCreatureOutcome =
  | { done: true; breederId: string; creature: Creature; price: number }
  | { done: false; reason: BuyCreatureRefusal; price?: number };

/** The player buys the creature at `penIndex` in the breeder's pens, in this town (null: not in a town). */
export function buyFromBreeder(world: WorldState, townId: string | null, penIndex: number): { world: WorldState; outcome: BuyCreatureOutcome } {
  const no = (reason: BuyCreatureRefusal, price?: number) => ({ world, outcome: { done: false as const, reason, ...(price === undefined ? {} : { price }) } });
  if (townId === null) return no('out-of-town');
  const breederId = breederIn(world, townId);
  if (!breederId) return no('no-breeder');
  const breeder = world.markets[breederId];
  const creature = breeder.pens?.[penIndex];
  if (!creature || !forSale(creature)) return no('not-for-sale');
  if ((world.people[PLAYER_ID].creatures ?? []).length >= MAX_PARTY_SIZE) return no('party-full');
  const price = breederPrice(creature, breeder.pens?.length ?? 0);
  if (savingsOf(world, PLAYER_ID) < price) return no('cannot-afford', price);
  const paying = intoPocket(world, price);
  const player = paying.people[PLAYER_ID];
  const shop = paying.markets[breederId];
  const next: WorldState = {
    ...paying,
    people: { ...paying.people, [PLAYER_ID]: { ...player, bank: player.bank - price, creatures: [...(player.creatures ?? []), creature] } },
    markets: { ...paying.markets, [breederId]: { ...shop, cash: shop.cash + price, pens: (shop.pens ?? []).filter((_, i) => i !== penIndex) } },
  };
  return { world: next, outcome: { done: true, breederId, creature, price } };
}

/** A creature's name and level, e.g. "Rhino (earth), level 4". */
export function creatureLabel(creature: Creature): string {
  const species = getSpecies(creature.speciesId);
  return `${species.name} (${species.type}), level ${creature.level}`;
}
