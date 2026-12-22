/**
 * The player at the vet (the user, 2026-12-03; changed 2026-12-22): from
 * the creatures panel (C), anywhere and at any time, the player sends their
 * party to the nearest open vet, pays the fee, and every creature in it is
 * healed fully. The farther away that vet is, the more it costs: the fee
 * times how many towns away it is (`vetFee`), so a vet 3 towns away costs 3
 * times as much. A vet in the player's own town, or the next town over,
 * costs the plain fee. Off the roads, the player counts from the nearest
 * town. The fee goes to that vet, as any visit's does.
 */

import { savingsOf } from './bankSimulation';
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

/** What the vet charges the player when it's this many towns away: the fee, times the towns (at least once). */
export function vetFee(away: number): number {
  return VET_RULES.fee * Math.max(1, away);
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
 * - `no-vet`: there's no open vet anywhere.
 * - `all-well`: none of their creatures is hurt.
 * - `cannot-afford`: they don't have the fee.
 */
export type VetRefusal = 'out-of-town' | 'no-vet' | 'all-well' | 'cannot-afford';

export type VetOutcome = { done: true; vetId: string; fee: number; healed: number; away: number } | { done: false; reason: VetRefusal; fee?: number };

/** The player sends their party to the nearest vet, counting from this town (the one they're in, or nearest; null: none). */
export function healAtVet(world: WorldState, fromTown: string | null): { world: WorldState; outcome: VetOutcome } {
  const no = (reason: VetRefusal, fee?: number) => ({ world, outcome: { done: false as const, reason, ...(fee !== undefined ? { fee } : {}) } });
  if (fromTown === null) return no('out-of-town');
  const found = nearestVet(world, fromTown);
  if (!found) return no('no-vet');
  const { vetId, away, fee } = found;
  const party = world.people[PLAYER_ID].creatures ?? [];
  const hurt = party.filter(isHurt).length;
  if (hurt === 0) return no('all-well');
  if (savingsOf(world, PLAYER_ID) < fee) return no('cannot-afford', fee);
  const paying = intoPocket(world, fee);
  const player = paying.people[PLAYER_ID];
  const vet = paying.markets[vetId];
  const next: WorldState = {
    ...paying,
    people: { ...paying.people, [PLAYER_ID]: { ...player, bank: player.bank - fee, creatures: healedAll(party) } },
    markets: { ...paying.markets, [vetId]: { ...vet, cash: vet.cash + fee } },
  };
  return { world: next, outcome: { done: true, vetId, fee, healed: hurt, away } };
}
