/**
 * Smugglers, the police and the gangs (step 3 of gang politics, the user, 2026-12-24).
 *
 * - **The police** search some runs. The more honest the officer, the likelier they take the goods and fine the smuggler.
 * - **Gangs** hijack runs in their town that nobody protects. A brutal boss's gang does it more. One of the gang ends up
 *   with the goods.
 * - **Protection.** A gang in the smuggler's town offers it for a cut of what they sell, set by how hard its boss
 *   squeezes. No gang touches a protected run, and an officer who searches one is paid by the gang to find nothing.
 *   Each smuggler decides before every run: what they stand to lose against the fee, the nervous paying up sooner.
 *
 * Pure rules: the black market (blackMarket.ts) uses them as goods come in and sell.
 */

import { SMUGGLING_RULES } from '../config/economy';
import { ordersOf } from './gangBoss';
import type { GangState } from './gangSimulation';
import { isJailed, JUSTICE_RULES } from './justiceSimulation';
import { isPlayer, type PersonState } from './people';
export { SMUGGLING_RULES };

/** What became of a run that didn't go quietly. */
export interface SmugglingTrouble {
  smugglerId: string;
  townId: string;
  itemId: string;
  quantity: number;
  outcome: 'busted' | 'robbed' | 'looked-away';
  /** The officer who searched it (busted, looked away). */
  officerId?: string;
  /** The gang that robbed it, or paid the officer. */
  gangId?: string;
  /** The fine paid, or the bribe. */
  coins: number;
}

/** A gang's cut of what a smuggler it protects sells, in percent. */
export const protectionPercent = (gang: GangState): number => SMUGGLING_RULES.feePercent[ordersOf(gang).squeeze];

/** The chance a gang hijacks a run nobody protects. */
export const robChance = (gang: GangState): number => SMUGGLING_RULES.robPercent[ordersOf(gang).refusals] / 100;

/** The chance an officer who searches a run does their job. */
export const honestyOf = (officer: PersonState): number => 1 - officer.traits.ruthlessness;

/** The chance a run with no protection is lost, to the police or to a gang. */
export function riskOfRun(gangs: readonly GangState[], officers: readonly PersonState[]): number {
  const honesty = officers.length === 0 ? 0 : officers.reduce((sum, o) => sum + honestyOf(o), 0) / officers.length;
  const robbed = gangs.length === 0 ? 0 : gangs.reduce((sum, g) => sum + robChance(g), 0) / gangs.length;
  return 1 - (1 - (SMUGGLING_RULES.searchPercent / 100) * honesty) * (1 - robbed);
}

/** Whether a smuggler pays for protection on goods that would sell for `value`: the likely loss, which looms larger the less nerve they have, against the fee. */
export function wantsProtection(person: PersonState, value: number, risk: number, feePercent: number): boolean {
  const loss = risk * (value + Math.min(JUSTICE_RULES.fine, Math.max(0, person.bank)));
  return loss * (SMUGGLING_RULES.caution - person.traits.nerve) >= (value * feePercent) / 100;
}

/** The gang offering a smuggler the best deal: the lowest cut, then the biggest gang. */
export function bestProtector(gangs: readonly GangState[]): GangState | null {
  return [...gangs].sort((a, b) => protectionPercent(a) - protectionPercent(b) || b.memberIds.length - a.memberIds.length || a.id.localeCompare(b.id))[0] ?? null;
}

/** The member who has gone longest without providing: they mind the smugglers, or do the hijacking. The player only if there's nobody else. */
export function minderOf(gang: GangState, people: Readonly<Record<string, PersonState>>): string | null {
  const free = gang.memberIds.filter((id) => people[id] && !isJailed(people[id]));
  return free.sort((a, b) => Number(isPlayer(a)) - Number(isPlayer(b)) || (gang.lastProvided[a] ?? 0) - (gang.lastProvided[b] ?? 0) || a.localeCompare(b))[0] ?? null;
}
