/**
 * Moving between towns. The world is closed (the user's decision,
 * 2026-12-02): nobody leaves it and nobody arrives from outside. Someone
 * broke and out of work may pack up and move to another town (one of
 * their choices when they rethink their life; see careerSimulation.ts),
 * taking what they have with them. When a business wants to hire and
 * nobody in town can take the job, word gets around and someone jobless
 * and without a home from a nearby town may move over for it (people with
 * a home travel to work: businesses hire from their whole county). And every so often someone in
 * each county comes of age, with nothing to their name. So the population
 * gathers where there's life, and the world never settles into one fixed state.
 */

import { inAmerica } from '../config/realAmerica';
import type { PersonState } from './people';
import { buildingsInWorld, countyOf } from '../world/worldMap';
import { peoplePerHome, roofRent } from './propertySimulation';
import { runLength } from './trucking';

export const MIGRATION_RULES = {
  /** The chance, in percent, that someone from a nearby town moves over on a day when a town has work nobody can take. */
  arrivalChancePercent: 40,
  /**
   * For every 1,000 people, how many come of age in a county each day, and how many babies are born in the world (the user,
   * 2026-12-23: "births should rise with the population just like real families do"). It was one every 10 days and one
   * every 5 whatever the population; these start about 1.5 times as often.
   */
  comeOfAgePerThousandADay: 0.185,
  bornPerThousandADay: 0.37,
  /** Most people who share a home. A newcomer finds a room in a home with space, or sleeps rough. */
  peoplePerHome: 3,
  /** What each newborn, and each young person coming of age, starts with. Null: an average share of all the money (see averageShare). */
  newbornMoney: null as number | null,
  /** The chance, in percent, that a renter looks for somewhere cheaper on a day, and how much cheaper it must be for them to go. (Nobody does in the ordinary game.) */
  rentLookChancePercent: 0,
  rentSavingPercent: 20,
  /** How many people who are gone (killed) are remembered (by name, for the news). */
  departedRemembered: 100,
} as const;

// (The user, 2027-01-01: $2,000 to start, and renters leave dear towns for cheaper ones.)
inAmerica(MIGRATION_RULES, { newbornMoney: 2000, rentLookChancePercent: 1 });

/** How many newcomers a day brings to this many people at a rate per 1,000 (`roll` settles the part-person). */
export function newcomersToday(people: number, perThousand: number, roll: number): number {
  return Math.floor((people * perThousand) / 1000 + roll);
}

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

/** The share of a town's beds that are taken, in percent (100 if it has no homes). A home with more people than beds counts as full. */
export function bedsTakenPercent(townId: string, people: Readonly<Record<string, PersonState>>, built: Readonly<Record<string, unknown>> = {}): number {
  const room = new Map(buildingsInWorld(townId, built).filter((b) => b.kind === 'home').map((b) => [b.id, MIGRATION_RULES.peoplePerHome as number]));
  if (room.size === 0) return 100;
  const beds = room.size * MIGRATION_RULES.peoplePerHome;
  let taken = 0;
  for (const { homeId } of Object.values(people)) {
    const left = homeId ? (room.get(homeId) ?? 0) : 0;
    if (left <= 0) continue;
    room.set(homeId!, left - 1);
    taken += 1;
  }
  return (100 * taken) / beds;
}

/**
 * The town a newcomer (a baby, or someone coming of age) belongs to: one with room, drawn by how many people live in each,
 * so big towns have more children than small ones (2026-12-23; towns used to take turns). A town with nobody counts as one.
 * Null if every home is full.
 */
export function townOfNewcomer(towns: readonly string[], people: Readonly<Record<string, PersonState>>, built: Readonly<Record<string, unknown>>, roll: number): string | null {
  const living = new Map<string, number>();
  for (const p of Object.values(people)) living.set(p.townId, (living.get(p.townId) ?? 0) + 1);
  const open = towns.filter((t) => homeWithRoom(t, people, built) !== null).map((t) => ({ t, weight: Math.max(1, living.get(t) ?? 0) }));
  let left = roll * open.reduce((sum, o) => sum + o.weight, 0);
  for (const { t, weight } of open) if ((left -= weight) < 0) return t;
  return open.at(-1)?.t ?? null;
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
 * has a room: the liveliest first (2026-12-23), by `kindsIn`, how many
 * different kinds of business each has; then the nearest by road. (Not where the
 * jobs are: businesses hire from their whole county, so nobody has to move for one.)
 */
export function townToMoveTo(
  fromTown: string,
  towns: readonly string[],
  kindsIn: ReadonlyMap<string, number>,
  people: Readonly<Record<string, PersonState>>,
  /** Buildings put up on plots (homes among them). */
  built: Readonly<Record<string, unknown>> = {},
): { townId: string; homeId: string } | null {
  const choices = towns
    .filter((t) => t !== fromTown)
    .map((t) => ({ t, kinds: kindsIn.get(t) ?? 0, far: runLength(fromTown, t) }))
    .sort((a, b) => b.kinds - a.kinds || a.far - b.far || a.t.localeCompare(b.t));
  for (const { t } of choices) {
    const homeId = homeWithRoom(t, people, built);
    if (homeId) return { townId: t, homeId };
  }
  return null;
}

/**
 * Where a renter in `fromTown` would pay at least `rentSavingPercent` less for their roof, in the same county (so they keep
 * their job) and with a room free: the cheapest, then the nearest. Null if nowhere is. `rents` is each town's rent level.
 */
export function cheaperTown(
  fromTown: string,
  towns: readonly string[],
  rents: ReadonlyMap<string, number>,
  people: Readonly<Record<string, PersonState>>,
  built: Readonly<Record<string, unknown>> = {},
): { townId: string; homeId: string } | null {
  const pays = (t: string) => roofRent(rents.get(t) ?? 100, t);
  const most = (pays(fromTown) * (100 - MIGRATION_RULES.rentSavingPercent)) / 100;
  const choices = towns
    .filter((t) => t !== fromTown && countyOf(t) === countyOf(fromTown) && pays(t) <= most)
    .sort((a, b) => pays(a) - pays(b) || runLength(fromTown, a) - runLength(fromTown, b) || a.localeCompare(b));
  for (const townId of choices) {
    const homeId = homeWithRoom(townId, people, built);
    if (homeId) return { townId, homeId };
  }
  return null;
}

/** Moves the rent levels (in place) for one person gone from a town's homes and come to another's, so a day's movers don't all pick the same one. */
export function shiftRents(rents: Map<string, number>, fromTown: string, toTown: string, built: Readonly<Record<string, unknown>> = {}): void {
  for (const [t, by] of [[fromTown, -1], [toTown, 1]] as const) {
    const homes = buildingsInWorld(t, built).filter((b) => b.kind === 'home').length;
    if (homes > 0) rents.set(t, (rents.get(t) ?? 100) + (100 * by) / (homes * peoplePerHome(t)));
  }
}

/** The other towns, nearest first by road. */
export function nearestTowns(townId: string, towns: readonly string[]): string[] {
  return towns
    .filter((t) => t !== townId)
    .sort((a, b) => runLength(townId, a) - runLength(townId, b) || a.localeCompare(b));
}
