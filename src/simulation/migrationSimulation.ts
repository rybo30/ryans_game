/**
 * Moving between towns. The world is closed (the user's decision,
 * 2026-12-02): nobody leaves it and nobody arrives from outside. Someone
 * broke and out of work may pack up and move to another town (one of
 * their choices when they rethink their life; see careerSimulation.ts),
 * taking what they have with them. When a business wants to hire and
 * nobody in town can take the job, word gets around and someone jobless
 * from a nearby town may move over for it. And every so often someone in
 * each county comes of age, with nothing to their name. So the population
 * follows the jobs, and the world never settles into one fixed state.
 */

import type { PersonState } from './people';
import { buildingsInWorld } from '../world/worldMap';
import { runLength } from './distributorSimulation';

export const MIGRATION_RULES = {
  /** The chance, in percent, that someone from a nearby town moves over on a day when a town has work nobody can take. */
  arrivalChancePercent: 40,
  /** Every this many days, someone in each county comes of age. 10, the user's choice (it was 20), so the population grows. */
  comingOfAgeEveryDays: 10,
  /**
   * Coins printed for each newborn, and for each young person coming of age, and put straight into their wallet (the
   * user, 2026-12-10: "each newborn is given 300 coins the day they are born"). So money per person holds as the
   * population grows; the economy calculator (src/economy) showed a growing world falls apart without it.
   * Counted in WorldState.moneyPrinted.
   */
  newbornMoney: 300,
  /** Every this many days, a baby is born into a home with room, in a town that has one (2026-12-06: one every 5 days, the user's choice). */
  birthEveryDays: 5,
  /** Most people who share a home. A newcomer finds a room in a home with space, or sleeps rough. */
  peoplePerHome: 3,
  /** How many people who are gone (killed) are remembered (by name, for the news). */
  departedRemembered: 100,
} as const;

/** Someone who has left town, remembered so old news can still name them. */
export interface DepartedPerson {
  name: string;
  /** The day they left. */
  day: number;
  /** The town they left. */
  townId: string;
  /** Whether they moved away or were killed. */
  fate: 'left' | 'killed';
}

/**
 * A home in the town with room for one more (fewest people first, so
 * newcomers spread out), or null if every home is full. Shop flats are
 * for their owners.
 */
export function homeWithRoom(townId: string, people: Readonly<Record<string, PersonState>>, built: Readonly<Record<string, unknown>> = {}): string | null {
  const counts = new Map<string, number>();
  for (const person of Object.values(people)) {
    if (person.homeId) counts.set(person.homeId, (counts.get(person.homeId) ?? 0) + 1);
  }
  const homes = buildingsInWorld(townId, built)
    .filter((b) => b.kind === 'home')
    .map((b) => ({ id: b.id, count: counts.get(b.id) ?? 0 }))
    .filter((h) => h.count < MIGRATION_RULES.peoplePerHome)
    .sort((a, b) => a.count - b.count || a.id.localeCompare(b.id));
  return homes[0]?.id ?? null;
}

/** Remembers someone leaving, forgetting the oldest leavers beyond the limit. */
export function rememberDeparture(
  departed: Readonly<Record<string, DepartedPerson>>,
  id: string,
  person: DepartedPerson,
): Record<string, DepartedPerson> {
  const entries = [...Object.entries(departed), [id, person] as const].sort((a, b) => a[1].day - b[1].day);
  return Object.fromEntries(entries.slice(-MIGRATION_RULES.departedRemembered));
}

/**
 * Where someone moving out of `fromTown` goes, or null if no other town
 * has a room: a town where businesses wanted workers today if there is
 * one, then the nearest by road.
 */
export function townToMoveTo(
  fromTown: string,
  towns: readonly string[],
  needingWorkers: ReadonlySet<string>,
  people: Readonly<Record<string, PersonState>>,
  /** Buildings put up on plots (homes among them). */
  built: Readonly<Record<string, unknown>> = {},
): { townId: string; homeId: string } | null {
  const choices = towns
    .filter((t) => t !== fromTown)
    .map((t) => ({ t, needs: needingWorkers.has(t) ? 0 : 1, far: runLength(fromTown, t) }))
    .sort((a, b) => a.needs - b.needs || a.far - b.far || a.t.localeCompare(b.t));
  for (const { t } of choices) {
    const homeId = homeWithRoom(t, people, built);
    if (homeId) return { townId: t, homeId };
  }
  return null;
}

/** The other towns, nearest first by road. */
export function nearestTowns(townId: string, towns: readonly string[]): string[] {
  return towns
    .filter((t) => t !== townId)
    .sort((a, b) => runLength(townId, a) - runLength(townId, b) || a.localeCompare(b));
}
