/**
 * The player at the vet (the user, 2026-12-03): from the creatures panel
 * (C), only while standing in a town with a vet, the player pays the fee
 * and every creature in their party is healed fully. Out of town there's
 * no vet (creature medicine, from creature stores, is for that).
 */

import { savingsOf } from './bankSimulation';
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
 * Why the vet can't help:
 * - `out-of-town`: the player isn't in a town.
 * - `no-vet`: this town has no open vet.
 * - `all-well`: none of their creatures is hurt.
 * - `cannot-afford`: they don't have the fee.
 */
export type VetRefusal = 'out-of-town' | 'no-vet' | 'all-well' | 'cannot-afford';

export type VetOutcome = { done: true; vetId: string; fee: number; healed: number } | { done: false; reason: VetRefusal };

/** The player takes their party to the vet in the town they're in (null: not in a town). */
export function healAtVet(world: WorldState, townId: string | null): { world: WorldState; outcome: VetOutcome } {
  const no = (reason: VetRefusal) => ({ world, outcome: { done: false as const, reason } });
  if (townId === null) return no('out-of-town');
  const vetId = vetIn(world, townId);
  if (!vetId) return no('no-vet');
  const party = world.people[PLAYER_ID].creatures ?? [];
  const hurt = party.filter(isHurt).length;
  if (hurt === 0) return no('all-well');
  if (savingsOf(world, PLAYER_ID) < VET_RULES.fee) return no('cannot-afford');
  const paying = intoPocket(world, VET_RULES.fee);
  const player = paying.people[PLAYER_ID];
  const vet = paying.markets[vetId];
  const next: WorldState = {
    ...paying,
    people: { ...paying.people, [PLAYER_ID]: { ...player, bank: player.bank - VET_RULES.fee, creatures: healedAll(party) } },
    markets: { ...paying.markets, [vetId]: { ...vet, cash: vet.cash + VET_RULES.fee } },
  };
  return { world: next, outcome: { done: true, vetId, fee: VET_RULES.fee, healed: hurt } };
}
