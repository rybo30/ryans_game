/**
 * What a gang's boss decides (step 1 of gang politics, the user, 2026-12-24). Every gang runs on three standing orders:
 * how hard it squeezes, what it does about an owner who refuses, and how much the boss takes off the top. An NPC boss's
 * personality settles them, so a new boss changes the gang. A player who is the boss gives them (`giveOrders`); until
 * they do, the gang carries on as it was.
 *
 * Coins only move: the boss's cut comes out of what the members would have shared.
 */

import { BOSS_RULES } from '../config/economy';
import type { GangState } from './gangSimulation';
import { isPlayer, PLAYER_ID, type PersonState } from './people';
export { BOSS_RULES };

/** `light` leaves the shops more; `heavy` takes more, to pay the members better than it must. */
export type SqueezeOrder = 'light' | 'usual' | 'heavy';
/** `patient` often lets a refusal go; `brutal` hardly ever does. */
export type RefusalOrder = 'patient' | 'usual' | 'brutal';
/** What the boss takes before the members share the rest. */
export type SkimOrder = 'fair' | 'taste' | 'greedy';

export interface GangOrders {
  squeeze: SqueezeOrder;
  refusals: RefusalOrder;
  skim: SkimOrder;
}

export const SQUEEZE_ORDERS: readonly SqueezeOrder[] = ['light', 'usual', 'heavy'];
export const REFUSAL_ORDERS: readonly RefusalOrder[] = ['patient', 'usual', 'brutal'];
export const SKIM_ORDERS: readonly SkimOrder[] = ['fair', 'taste', 'greedy'];

/** A gang nobody has given orders to yet (an older save's, say): the way every gang used to run. */
export const NO_ORDERS: GangOrders = { squeeze: 'usual', refusals: 'usual', skim: 'fair' };

export const ordersOf = (gang: GangState): GangOrders => gang.orders ?? NO_ORDERS;

const pick = <T>(trait: number, options: readonly T[]): T => options[trait < BOSS_RULES.lowTrait ? 0 : trait > BOSS_RULES.highTrait ? 2 : 1];

/** The orders someone would give as boss: ambition squeezes, ruthlessness punishes, and it takes nerve to skim. */
export function ordersFrom(boss: PersonState): GangOrders {
  return { squeeze: pick(boss.traits.ambition, SQUEEZE_ORDERS), refusals: pick(boss.traits.ruthlessness, REFUSAL_ORDERS), skim: pick(boss.traits.nerve, SKIM_ORDERS) };
}

/** The gang under its boss's orders today. Under the player, or nobody, the last orders stand. */
export function underOrders(gang: GangState, people: Readonly<Record<string, PersonState>>): GangState {
  const boss = gang.leaderId;
  if (!boss || isPlayer(boss) || !people[boss]) return gang;
  return { ...gang, orders: ordersFrom(people[boss]) };
}

/** What the gang aims to pay its members a day, against the wage it has to beat: its cut moves to match (see nextCut). */
export const payAimedAt = (gang: GangState, wageToBeat: number): number => (wageToBeat * BOSS_RULES.payPercent[ordersOf(gang).squeeze]) / 100;

/** How keen the gang is to punish a refusal, as a percentage of a usual gang's. */
export const punishPercent = (gang: GangState): number => BOSS_RULES.punishPercent[ordersOf(gang).refusals];

/** The percentage the boss takes of what's shared out. Nothing without a boss to take it. */
export const skimPercent = (gang: GangState): number => (gang.leaderId && gang.memberIds.includes(gang.leaderId) ? BOSS_RULES.skimPercent[ordersOf(gang).skim] : 0);

/** The gang the player is the boss of, or null. */
export function gangLedByPlayer(gangs: Readonly<Record<string, GangState>>): GangState | null {
  return Object.values(gangs).find((g) => g.leaderId === PLAYER_ID && g.memberIds.includes(PLAYER_ID)) ?? null;
}

/** The player, as boss, changes the orders. Unchanged if they aren't one. */
export function giveOrders<W extends { gangs: Record<string, GangState> }>(world: W, change: Partial<GangOrders>): W {
  const gang = gangLedByPlayer(world.gangs);
  if (!gang) return world;
  return { ...world, gangs: { ...world.gangs, [gang.id]: { ...gang, orders: { ...ordersOf(gang), ...change } } } };
}
