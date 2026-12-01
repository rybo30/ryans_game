/**
 * Migration: people come and go with the work. Someone broke and out of
 * work may leave town for good (one of their choices when they rethink
 * their life; see careerSimulation.ts). When a shop wants to hire and
 * nobody in town can take the job, word gets around and a newcomer may
 * arrive looking for work; and now and then someone drifts in anyway,
 * looking for a fresh start. So the population follows the jobs, and the
 * world never settles into one fixed state.
 */

import type { PersonState } from './people';
import { WORLD_BUILDINGS } from '../world/worldMap';

export const MIGRATION_RULES = {
  /** The chance, in percent, that a newcomer turns up on a day when a town has work nobody can take. */
  arrivalChancePercent: 40,
  /** The chance, in percent, that someone drifts into a town on any day, looking for a fresh start. */
  drifterChancePercent: 2,
  /** A newcomer's savings, in coins (an inclusive range). */
  newcomerSavings: [20, 150] as const,
  /** Most people who share a home. A newcomer finds a room in a home with space, or sleeps rough. */
  peoplePerHome: 3,
  /** How many people who have left are remembered (by name, for the news). */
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
export function homeWithRoom(townId: string, people: Readonly<Record<string, PersonState>>): string | null {
  const counts = new Map<string, number>();
  for (const person of Object.values(people)) {
    if (person.homeId) counts.set(person.homeId, (counts.get(person.homeId) ?? 0) + 1);
  }
  const homes = WORLD_BUILDINGS.filter((b) => b.kind === 'home' && b.townId === townId)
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
