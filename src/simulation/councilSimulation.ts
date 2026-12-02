/**
 * Town councils as landlords and employers. A council owns every building
 * in its town that nobody has bought (see propertySimulation.ts): the rent
 * and mortgage payments come into its treasury, as does a sales tax on
 * every item the town's shops sell, and the owner's share of repairs its
 * crews make to wrecked buildings (the user's decisions, 2026-12-02). The user's decision
 * (2026-12-02): that money goes back into circulation through public jobs,
 * not to the police or the councillors, who are rich already.
 *
 * Beyond its reserve, a council's money feeds its town's homeless: it pays
 * for their food, which they buy at the town's shops. (The user's decision,
 * 2026-12-02: the government shouldn't make that much money, and what it
 * does make goes back to the town.)
 *
 * A council takes on one of its town's jobless at a time, at the minimum
 * wage, when what it has been taking in (over the last `incomeDays` days)
 * would pay everyone, the new hire included, and it has `reserveDays` of
 * their wages put by. When its income no longer covers the wages and the
 * reserve has run down, it lets the newest go first; it always does when
 * it can't pay today's wages.
 */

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
  /** What a council pays: the minimum wage. */
  wage: WORK_RULES.minimumWage,
} as const;

/** A town council's money and the people it employs. */
export interface CouncilState {
  treasury: number;
  /** Its public workers, oldest hire first. */
  staff: Worker[];
  /** What it took in (rent and payments) on each of the last few days, oldest first. */
  income: number[];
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
export function councilJobs(residents: number): number {
  return residents === 0 ? 0 : Math.max(1, Math.floor(residents / COUNCIL_RULES.residentsPerJob));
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
  return { council: { treasury, staff, income }, letGo, hired };
}
