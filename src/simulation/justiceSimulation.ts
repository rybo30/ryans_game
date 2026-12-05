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

export const JUSTICE_RULES = {
  /** The chance, in percent, that a perfectly honest officer arrests someone after a robbery or wrecking. */
  arrestChancePercent: 60,
  /** The fine for someone arrested (until 2026-12-03, 60, or the cells for anyone who couldn't pay). Anyone with less pays what they have. */
  fine: 15,
  /** How long people were kept in the cells, for saves from before nobody went to jail. */
  jailDays: 10,
  /** Notoriety from joining a gang. */
  notorietyForJoining: 20,
  /** Notoriety from every crime a gang commits, to each member who could have done it (caught or not). */
  notorietyForCrime: 5,
  /** Notoriety from being arrested. */
  notorietyForArrest: 40,
  /** Notoriety fades by this much a day for anyone not in a gang. */
  notorietyFadesPerDay: 1,
  /** Notoriety never goes above this. */
  maxNotoriety: 100,
  /** Shop owners won't hire anyone with at least this much notoriety. */
  unhireableFrom: 30,
} as const;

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

/** A day passes: notoriety fades for anyone not in a gang. */
export function fadeNotoriety(person: PersonState): PersonState {
  if (person.role === 'gang-member' || person.notoriety === 0) return person;
  return { ...person, notoriety: Math.max(0, person.notoriety - JUSTICE_RULES.notorietyFadesPerDay) };
}

/** Whether a shop owner would hire this person: free, and without a bad name. */
export function isHireable(person: PersonState): boolean {
  return person.jailedUntil === null && person.notoriety < JUSTICE_RULES.unhireableFrom;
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
