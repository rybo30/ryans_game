/**
 * Town councils as landlords and employers. A council owns every building
 * in its town that nobody has bought (see propertySimulation.ts): the rent
 * and mortgage payments come into its treasury, as does a sales tax on
 * every item the town's shops sell, and the owner's share of repairs its
 * crews make to wrecked buildings (the user's decisions, 2026-12-02). The user's decision
 * (2026-12-02): that money goes back into circulation through public jobs,
 * not to the police or the councillors, who are rich already.
 *
 * Beyond its reserve, a council's money goes back to its poorest people as
 * a daily allowance: everyone in town with less than `allowanceBelowSavings`
 * saved gets up to `allowancePerDay`, shared evenly when there isn't
 * enough for everyone. So the rich never get anything from the council,
 * and the poor get help. (The user's decisions, 2026-12-02: the government
 * shouldn't make that much money, and it should spend what it does make on
 * its people, in a way that puts money back into the hands of the poor.)
 *
 * A council takes on one of its town's jobless at a time, at the minimum
 * wage, when what it has been taking in (over the last `incomeDays` days)
 * would pay everyone, the new hire included, and it has `reserveDays` of
 * their wages put by. When its income no longer covers the wages and the
 * reserve has run down, it lets the newest go first; it always does when
 * it can't pay today's wages.
 */

import type { PersonState } from './people';
import { WORK_RULES, wageBill, type Worker } from './workSimulation';
import type { FoodMarketState } from './foodMarketSimulation';

export const COUNCIL_RULES = {
  /** Sales tax: what a shop pays its town's council for every item it sells (out of its takings; the customer's price doesn't change). */
  salesTaxPerItem: 1,
  /** How many days of income a council keeps in mind. */
  incomeDays: 7,
  /** Days of wages a council keeps in reserve. */
  reserveDays: 7,
  /** A council employs at most one person for every this many people in its town, so it never soaks up all the jobless (the user's decision). */
  residentsPerJob: 10,
  /** Anyone with less than this saved (or less than the town's median, if that's higher) gets the council's daily allowance: about five days of living costs. */
  allowanceBelowSavings: 30,
  /** The most anyone gets as an allowance in a day: a day's living costs. */
  allowancePerDay: WORK_RULES.livingCost,
  /** What a council pays: the minimum wage. */
  wage: WORK_RULES.minimumWage,
} as const;

/**
 * The policies a council can campaign on and change (the user's design,
 * 2026-12-06): each is a number the council sets, from a short list of
 * options. A new council starts with the defaults; an elected council
 * enacts its platform on the day after its election (see enactPolicies).
 */
export interface CouncilPolicies {
  /** Sales tax: what a shop pays its council for every item it sells. */
  salesTaxPerItem: number;
  /** One council job for every this many residents (fewer means more jobs). */
  residentsPerJob: number;
  /** The most anyone gets from the council's allowance in a day. */
  allowancePerDay: number;
}

export const DEFAULT_POLICIES: CouncilPolicies = {
  salesTaxPerItem: COUNCIL_RULES.salesTaxPerItem,
  residentsPerJob: COUNCIL_RULES.residentsPerJob,
  allowancePerDay: COUNCIL_RULES.allowancePerDay,
};

/** The options each policy can be set to (the default is always one of them). */
export const POLICY_OPTIONS: Readonly<Record<keyof CouncilPolicies, readonly number[]>> = {
  salesTaxPerItem: [0, 1, 2, 3],
  residentsPerJob: [5, 10, 20],
  allowancePerDay: [0, Math.round(COUNCIL_RULES.allowancePerDay / 2), COUNCIL_RULES.allowancePerDay, COUNCIL_RULES.allowancePerDay * 2],
};

/** A council's policies: the ones it has set, or the defaults. */
export function policiesOf(council: CouncilState | undefined): CouncilPolicies {
  return council?.policies ?? DEFAULT_POLICIES;
}

/**
 * Enacts a platform: sets each policy it names to the option it asks for,
 * if that is one of the policy's options. Anything else is left alone.
 */
export function enactPolicies(council: CouncilState, platform: Partial<CouncilPolicies>): CouncilState {
  const policies = { ...policiesOf(council) };
  for (const key of Object.keys(POLICY_OPTIONS) as (keyof CouncilPolicies)[]) {
    const wanted = platform[key];
    if (wanted !== undefined && POLICY_OPTIONS[key].includes(wanted)) policies[key] = wanted;
  }
  return { ...council, policies };
}

/** A town council's money, the people it employs, its policies and its elected councillors. */
export interface CouncilState {
  treasury: number;
  /** Its public workers, oldest hire first. */
  staff: Worker[];
  /** What it took in (rent and payments) on each of the last few days, oldest first. */
  income: number[];
  /** The policies it has set. Missing in worlds from before the policies: the defaults. */
  policies?: CouncilPolicies;
  /** Its councillors, the winners of its last election (best first). Missing if none has been elected yet. */
  councillors?: string[];
  /** Its mayor (the top vote-getter), or null. */
  mayor?: string | null;
}

/** A council with nothing yet. */
export function createCouncil(): CouncilState {
  return { treasury: 0, staff: [], income: [] };
}

/** A council's average daily income lately (0 before it has any). */
export function averageIncome(council: CouncilState): number {
  return council.income.length === 0 ? 0 : council.income.reduce((sum, n) => sum + n, 0) / council.income.length;
}

/** The most people a council employs, for a town of this many people (at least one, in a town with anyone). */
export function councilJobs(residents: number, policies: CouncilPolicies = DEFAULT_POLICIES): number {
  return residents === 0 ? 0 : Math.max(1, Math.floor(residents / policies.residentsPerJob));
}

/** What a council has beyond its reserve of wages: what it can spend on its town. */
export function councilSpare(council: CouncilState): number {
  return Math.max(0, council.treasury - councilWages(council) * COUNCIL_RULES.reserveDays);
}

/** A council's wages for a day. */
export function councilWages(council: CouncilState): number {
  return wageBill({ workers: council.staff } as FoodMarketState);
}

/**
 * A council's day at work, once today's income (`takenIn`, already in its
 * treasury) is counted: it keeps only staff who are still free to work for
 * it (`stillFree`), lets the newest go if it must, pays its staff, and
 * takes someone on from `seekers` (its town's jobless) if its income can
 * keep them and it has fewer than `maxStaff`. Returns the council after, who it let go, and who it took on.
 */
export function runCouncil(
  council: CouncilState,
  takenIn: number,
  stillFree: (personId: string) => boolean,
  seekers: readonly string[],
  maxStaff: number,
  day: number,
  roll: () => number,
): { council: CouncilState; letGo: Worker[]; hired: Worker | null } {
  const income = [...council.income, takenIn].slice(-COUNCIL_RULES.incomeDays);
  const earning = averageIncome({ ...council, income });
  const wagesOf = (staff: Worker[]) => councilWages({ ...council, staff });
  let staff = council.staff.filter((w) => stillFree(w.personId));
  const letGo: Worker[] = [];
  const letGoNewest = () => {
    letGo.push(staff[staff.length - 1]);
    staff = staff.slice(0, -1);
  };
  // Can't pay today: the newest go until it can.
  while (staff.length > 0 && council.treasury < wagesOf(staff)) letGoNewest();
  // Income has fallen short and the reserve is spent, or the town has shrunk: one goes.
  const shortOfMoney = earning < wagesOf(staff) && council.treasury < wagesOf(staff) * COUNCIL_RULES.reserveDays;
  if (staff.length > 0 && (shortOfMoney || staff.length > maxStaff)) letGoNewest();
  const treasury = council.treasury - wagesOf(staff);

  let hired: Worker | null = null;
  const withOneMore = wagesOf(staff) + COUNCIL_RULES.wage;
  if (letGo.length === 0 && staff.length < maxStaff && earning >= withOneMore && treasury >= withOneMore * COUNCIL_RULES.reserveDays && seekers.length > 0) {
    hired = { personId: seekers[Math.min(seekers.length - 1, Math.floor(roll() * seekers.length))], wage: COUNCIL_RULES.wage, hiredDay: day };
    staff = [...staff, hired];
  }
  // (Spread from the council, so its policies, councillors and mayor are kept.)
  return { council: { ...council, treasury, staff, income }, letGo, hired };
}

/**
 * Today's allowance for each of `eligible` people: what the council has
 * beyond its reserve, shared evenly in whole coins, at most a day's living
 * costs each (0 if there's not a coin each).
 */
export function allowanceEach(council: CouncilState, eligible: number): number {
  if (eligible === 0) return 0;
  return Math.min(policiesOf(council).allowancePerDay, Math.floor(councilSpare(council) / eligible));
}

/**
 * The savings below which a town's people get the council's allowance: the
 * town's median (so the poorer half), or `allowanceBelowSavings` if that's
 * higher. The rich never get it.
 */
export function allowanceLine(savings: readonly number[]): number {
  const sorted = [...savings].sort((a, b) => a - b);
  const median = sorted.length === 0 ? 0 : sorted[Math.floor((sorted.length - 1) / 2)];
  return Math.max(COUNCIL_RULES.allowanceBelowSavings, median);
}

/** Whether someone gets the council's allowance: less saved than the line, and not in the cells. */
export function getsAllowance(person: PersonState, line: number = COUNCIL_RULES.allowanceBelowSavings): boolean {
  return person.bank < line && person.jailedUntil === null;
}
