/**
 * The player at the vet (the user, 2026-12-03; changed 2026-12-22): from
 * the creatures panel (C), anywhere and at any time, the player sends their
 * party to the nearest open vet, pays the fee, and every creature in it is
 * healed fully. The farther away that vet is, the more it costs
 * (`vetFee`): the plain fee in the player's own town, twice it in the next
 * town over, and one more time for each town beyond (3 towns away: 4 times).
 * Off the roads, the player counts from the nearest town. The fee goes to
 * that vet, as any visit's does.
 *
 * When no vet is open anywhere, Marta heals them instead (the user,
 * 2026-12-22): she's always there, for what a vet in her town would cost
 * from where the player is. The fee goes to her, or, if she isn't in the
 * world, to Tin Street's council, so healing never stops and no money is
 * made.
 */

import { savingsOf } from './bankSimulation';
import { createCouncil } from './councilSimulation';
import { nearestTowns } from './migrationSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { intoPocket } from './playerActions';
import { healedAll, isHurt, VET_RULES } from './vetSimulation';
import type { WorldState } from './world';

/** The vet a town's people go to: its first open one, or null if it has none. */
export function vetIn(world: WorldState, townId: string): string | null {
  return (
    Object.keys(world.markets)
      .sort()
      .find((id) => world.markets[id].kind === 'vet' && !world.markets[id].wrecked && townOfBuilding(world.markets[id].buildingId) === townId) ?? null
  );
}

/**
 * How many towns away a town is: 0 for the town itself, 1 for the nearest
 * other town by road, 2 for the next nearest, and so on.
 */
export function townsAway(world: WorldState, fromTown: string, toTown: string): number {
  if (fromTown === toTown) return 0;
  return nearestTowns(fromTown, world.towns).indexOf(toTown) + 1;
}

/** What the vet charges the player when it's this many towns away: the fee in its own town, and once more for each town away. */
export function vetFee(away: number): number {
  return VET_RULES.fee * (away + 1);
}

/** Marta, the healer of last resort. */
export const MARTA_ID = 'marta';
/** Where Marta heals from if she isn't in the world: her home town. */
const MARTA_TOWN = 'tin-street';

/** Who heals the player's party: the nearest open vet, or, with none open anywhere, Marta. */
export type Healer =
  | { kind: 'vet'; vetId: string; townId: string; away: number; fee: number }
  | { kind: 'marta'; townId: string; away: number; fee: number };

/** Who heals the player's party, counting from this town, and for how much. Never null: Marta is always there. */
export function healerFor(world: WorldState, fromTown: string): Healer {
  const vet = nearestVet(world, fromTown);
  if (vet) return { kind: 'vet', ...vet, townId: townOfBuilding(world.markets[vet.vetId].buildingId) };
  const marta = world.people[MARTA_ID];
  const townId = marta?.townId || MARTA_TOWN;
  const away = townsAway(world, fromTown, townId);
  return { kind: 'marta', townId, away, fee: vetFee(away) };
}

/** The nearest open vet to a town (its own first), how many towns away it is, and what it charges; null if there's no vet anywhere. */
export function nearestVet(world: WorldState, fromTown: string): { vetId: string; away: number; fee: number } | null {
  let best: { vetId: string; away: number } | null = null;
  for (const id of Object.keys(world.markets).sort()) {
    const market = world.markets[id];
    if (market.kind !== 'vet' || market.wrecked) continue;
    const away = townsAway(world, fromTown, townOfBuilding(market.buildingId));
    if (!best || away < best.away) best = { vetId: id, away };
  }
  return best ? { ...best, fee: vetFee(best.away) } : null;
}

/**
 * Why the vet can't help:
 * - `out-of-town`: there's no town to count from.
 * - `no-vet`: no longer happens (Marta heals when no vet is open); kept so old replies still read.
 * - `all-well`: none of their creatures is hurt.
 * - `cannot-afford`: they don't have the fee.
 */
export type VetRefusal = 'out-of-town' | 'no-vet' | 'all-well' | 'cannot-afford';

export type VetOutcome = { done: true; healer: Healer; fee: number; healed: number; away: number } | { done: false; reason: VetRefusal; fee?: number };

/** The player sends their party to the nearest vet (or, with none open, to Marta), counting from this town (the one they're in, or nearest; null: none). */
export function healAtVet(world: WorldState, fromTown: string | null): { world: WorldState; outcome: VetOutcome } {
  const no = (reason: VetRefusal, fee?: number) => ({ world, outcome: { done: false as const, reason, ...(fee !== undefined ? { fee } : {}) } });
  if (fromTown === null) return no('out-of-town');
  const healer = healerFor(world, fromTown);
  const { away, fee } = healer;
  const party = world.people[PLAYER_ID].creatures ?? [];
  const hurt = party.filter(isHurt).length;
  if (hurt === 0) return no('all-well');
  if (savingsOf(world, PLAYER_ID) < fee) return no('cannot-afford', fee);
  const paying = intoPocket(world, fee);
  const player = paying.people[PLAYER_ID];
  let next: WorldState = { ...paying, people: { ...paying.people, [PLAYER_ID]: { ...player, bank: player.bank - fee, creatures: healedAll(party) } } };
  if (healer.kind === 'vet') {
    const vet = next.markets[healer.vetId];
    next = { ...next, markets: { ...next.markets, [healer.vetId]: { ...vet, cash: vet.cash + fee } } };
  } else if (next.people[MARTA_ID]) {
    next = { ...next, people: { ...next.people, [MARTA_ID]: { ...next.people[MARTA_ID], bank: next.people[MARTA_ID].bank + fee } } };
  } else {
    const council = next.councils[healer.townId] ?? createCouncil();
    next = { ...next, councils: { ...next.councils, [healer.townId]: { ...council, treasury: council.treasury + fee } } };
  }
  return { world: next, outcome: { done: true, healer, fee, healed: hurt, away } };
}
