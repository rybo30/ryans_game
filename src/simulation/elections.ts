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
 * Days count from 1, as the world does. No town votes before day 50: the
 * first elections are the ones on day 50 and after.
 */

export const ELECTION_RULES = {
  /** Days from one election to the next, for each town and for the county. */
  everyDays: 50,
  /** The day in each cycle on which the county's Federal election falls. */
  federalCycleDay: 25,
  /** One council seat for every this many buildings in a town (at least one seat). Matches the seats the world starts with (worldGenerator.ts). */
  buildingsPerSeat: 12,
  /**
   * Placeholder until NPCs choose to run (see the design notes): each adult
   * who isn't a councillor stands with this chance, times (0.5 + ambition).
   */
  nominatePercent: 5,
} as const;

/** The day in each cycle on which a town of this position in the sorted list votes. */
export function townCycleDay(townIndex: number): number {
  return townIndex % ELECTION_RULES.everyDays;
}

/** Whether a day is one a cycle day falls on, from the first election (day 50) on. */
export function isCycleDay(day: number, cycleDay: number): boolean {
  return day >= ELECTION_RULES.everyDays && day % ELECTION_RULES.everyDays === cycleDay;
}

/** The towns that vote on a day, and whether the county does (the Federal election). */
export function electionsOn(day: number, towns: readonly string[]): { federal: boolean; towns: string[] } {
  const sorted = [...towns].sort();
  return {
    federal: isCycleDay(day, ELECTION_RULES.federalCycleDay),
    towns: sorted.filter((_, index) => isCycleDay(day, townCycleDay(index))),
  };
}

/** How many council seats a town has, from its number of buildings (not counting the municipal building). */
export function seatsFor(buildings: number): number {
  return Math.max(1, Math.floor(buildings / ELECTION_RULES.buildingsPerSeat));
}

/** Placeholder nomination: whether someone with this ambition (0 to 1) stands, from a roll in [0, 1). */
export function nominates(ambition: number, roll: number): boolean {
  return roll * 100 < ELECTION_RULES.nominatePercent * (0.5 + ambition);
}

/** Placeholder ballot: one candidate, picked by a roll in [0, 1). Candidates are in a fixed order, so the result is the same for the same rolls. */
export function castBallot(candidates: readonly string[], roll: number): string {
  return candidates[Math.min(candidates.length - 1, Math.floor(roll * candidates.length))];
}

/**
 * Counts the ballots. Each candidate with votes is ranked by votes (ties go
 * to the earlier name, alphabetically); the top `seats` win, and the top
 * vote-getter is mayor. A candidate with no votes never wins. Nobody wins if
 * nobody voted.
 */
export function countVotes(ballots: readonly string[], candidates: readonly string[], seats: number): { ranked: { id: string; votes: number }[]; winners: string[]; mayor: string | null } {
  const counts = new Map<string, number>(candidates.map((id) => [id, 0]));
  for (const vote of ballots) if (counts.has(vote)) counts.set(vote, (counts.get(vote) ?? 0) + 1);
  const ranked = [...counts.entries()]
    .map(([id, votes]) => ({ id, votes }))
    .sort((a, b) => b.votes - a.votes || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const winners = ranked.filter((r) => r.votes > 0).slice(0, seats).map((r) => r.id);
  return { ranked, winners, mayor: winners[0] ?? null };
}
