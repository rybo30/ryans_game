/**
 * Who owns which creatures (docs/CREATURES.md, step 1): anyone can, and
 * each person's creatures are on their `PersonState`, in order. For the
 * player, that order is their party. Creatures belong to people, never to a
 * gang: when a gang member dies, their creatures pass to another member
 * (the user, 2026-12-03).
 */

import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { isPlayer, type PersonState } from './people';
import type { WorldState } from './world';

/** Someone's creatures (none if they have none, or don't exist). */
export function creaturesOf(world: Pick<WorldState, 'people'>, personId: string): readonly Creature[] {
  return world.people[personId]?.creatures ?? [];
}

/** The world with someone's creatures replaced (an empty list removes them). */
export function withCreatures(world: WorldState, personId: string, creatures: readonly Creature[]): WorldState {
  const person = world.people[personId];
  if (!person) throw new Error(`Unknown person: ${personId}`);
  const { creatures: _old, ...rest } = person;
  return { ...world, people: { ...world.people, [personId]: creatures.length > 0 ? { ...rest, creatures } : rest } };
}

/**
 * A dead gang member's creatures go to another member of the gang: the
 * first of the others who isn't the player, or the player if they're the
 * only one left, as far as their party has room (any more run off into the
 * wild). Returns the people with the creatures moved, and who got them
 * (null if nobody did).
 */
export function passOnCreatures(
  people: Record<string, PersonState>,
  dead: PersonState,
  otherMemberIds: readonly string[],
): { people: Record<string, PersonState>; heirId: string | null } {
  const creatures = dead.creatures ?? [];
  const alive = otherMemberIds.filter((id) => people[id]);
  const heirId = alive.find((id) => !isPlayer(id)) ?? alive[0] ?? null;
  if (creatures.length === 0 || heirId === null) return { people, heirId: null };
  const heir = people[heirId];
  const had = heir.creatures ?? [];
  const room = isPlayer(heirId) ? Math.max(0, MAX_PARTY_SIZE - had.length) : creatures.length;
  if (room === 0) return { people, heirId: null };
  return { people: { ...people, [heirId]: { ...heir, creatures: [...had, ...creatures.slice(0, room)] } }, heirId };
}
