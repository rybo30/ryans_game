/**
 * Justice: what crime costs. Two kinds of cost:
 *
 * - Reputation (lasting): everyone has a notoriety score. Joining a gang
 *   raises it (people talk), and getting arrested raises it a lot. Shop
 *   owners won't hire anyone with a bad name, and it only fades while
 *   someone stays out of gangs, so crime is easy to get into and hard to
 *   get out of.
 * - Arrests (short-term): when a gang robs or wrecks a shop, the local
 *   officer may investigate. Honest officers often arrest someone; bent
 *   ones, and officers the gang is paying, look the other way. The person
 *   arrested pays a small fine (or whatever they have, if less) and walks
 *   out with a worse name.
 *
 * Nobody goes to jail (the user, 2026-12-03): fines are small so crime
 * pays, and a bad name is the real cost, which a media company can clean
 * up for a price (see mediaSimulation.ts). `jailedUntil` stays only so
 * saves from before then let their prisoners out on time.
 */

import type { PersonState, Traits } from './people';
import { ASSASSIN_RULES, JUSTICE_RULES } from '../config/economy';
export { JUSTICE_RULES };

/** How likely an officer is to arrest someone after a gang's robbery or wrecking (0 to 1). */
export function arrestChance(officer: Traits, paidToLookAway: boolean): number {
  if (paidToLookAway) return 0;
  const honesty = 1 - officer.ruthlessness;
  return (JUSTICE_RULES.arrestChancePercent / 100) * honesty;
}

/** Someone's notoriety after something that gets them talked about. */
export function addNotoriety(person: PersonState, amount: number): PersonState {
  return { ...person, notoriety: Math.min(JUSTICE_RULES.maxNotoriety, person.notoriety + amount) };
}

/** A day passes: notoriety fades for anyone not in a gang, and hardly at all for anyone who has killed for money (the user, 2026-12-27). */
export function fadeNotoriety(person: PersonState, day: number, isPlayer = false): PersonState {
  // The player's always goes down a bit, whatever they've done and whoever they run with (the user, 2026-12-27).
  if (isPlayer && person.notoriety > 0 && (person.hits || person.role === 'gang-member')) return { ...person, notoriety: Math.max(0, person.notoriety - ASSASSIN_RULES.playerFadesADay) };
  if (person.role === 'gang-member' || person.notoriety === 0) return person;
  if (person.hits) return day % ASSASSIN_RULES.fadesEveryDays === 0 ? { ...person, notoriety: person.notoriety - 1 } : person;
  return { ...person, notoriety: Math.max(0, person.notoriety - JUSTICE_RULES.notorietyFadesPerDay) };
}

/** Whether a shop owner would hire this person: free, without a bad name, and not a vampire (who has never worked, and won't start now). */
export function isHireable(person: PersonState): boolean {
  return !person.vampire && person.jailedUntil === null && person.notoriety < JUSTICE_RULES.unhireableFrom;
}

/** Whether someone is in the cells. */
export function isJailed(person: PersonState): boolean {
  return person.jailedUntil !== null;
}

/** Someone is arrested: their name is ruined, and they pay the fine, or whatever they have if that's less. Nobody goes to the cells. */
export function sentence(person: PersonState): { person: PersonState; paid: number } {
  const paid = Math.max(0, Math.min(person.bank, JUSTICE_RULES.fine));
  return { person: { ...addNotoriety(person, JUSTICE_RULES.notorietyForArrest), bank: person.bank - paid }, paid };
}

/** Whether someone's time in the cells is up on `day`. */
export function isReleased(person: PersonState, day: number): boolean {
  return person.jailedUntil !== null && day >= person.jailedUntil;
}
