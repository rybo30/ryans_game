/**
 * Elections (the user's design, 2026-12-06). Every town elects a mayor and
 * its local council, and the county elects its President and the Federal
 * council, every 50 days. This file only decides WHEN: which towns vote on
 * a given day. Who may vote, who stands, and who wins come with the next
 * steps of phase F.
 *
 * The towns' days are staggered so that only one or two towns vote on any
 * day (for up to 100 towns): each town gets a fixed place in the 50-day
 * cycle from its position in the list of towns (sorted by id). The county's
 * Federal election has its own day in the cycle, so it never shares one with
 * the first 25 towns.
 *
 * Days count from 1, as the world does.
 */

export const ELECTION_RULES = {
  /** Days from one election to the next, for each town and for the county. */
  everyDays: 50,
  /** The day in each cycle on which the county's Federal election falls. */
  federalCycleDay: 25,
} as const;

/** The day in each cycle on which a town of this position in the sorted list votes. */
export function townCycleDay(townIndex: number): number {
  return townIndex % ELECTION_RULES.everyDays;
}

/** Whether a day (from 1) is the one a cycle day falls on. */
export function isCycleDay(day: number, cycleDay: number): boolean {
  return day >= 1 && day % ELECTION_RULES.everyDays === cycleDay;
}

/** The towns that vote on a day, and whether the county does (the Federal election). */
export function electionsOn(day: number, towns: readonly string[]): { federal: boolean; towns: string[] } {
  const sorted = [...towns].sort();
  return {
    federal: isCycleDay(day, ELECTION_RULES.federalCycleDay),
    towns: sorted.filter((_, index) => isCycleDay(day, townCycleDay(index))),
  };
}
