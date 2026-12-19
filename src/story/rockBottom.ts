/**
 * Chapter 2, Rock Bottom (docs/STORYLINE.md, decided 2026-12-19): the
 * player arrives in Crestview broke, leans on its business owners and
 * fights in Knuckles Barr's pit. The owners they threaten later hire the
 * rival, who takes half of what the player has and hands it to them.
 *
 * This file is the story's memory of Chapter 2. It only reads the world:
 * the threats themselves are the player's own actions (playerActions.ts),
 * recorded in the world's news like anyone's.
 */

import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { choose, type StoryState } from './storyState';

/** The town Chapter 2 is set in. */
export const CHAPTER_2_TOWN = 'crestview';

/** The story's record of the day Chapter 2 began (threats before it don't count). */
const CHAPTER_2_DAY = 'chapter-2-day';

/** The prefix of the story's record of each owner threatened: `crestview-threat:<owner id>` is the day it first happened. */
const THREAT_PREFIX = 'crestview-threat:';

/** Whether this person owns a business in Crestview. */
function ownsInCrestview(world: WorldState, personId: string): boolean {
  return Object.values(world.markets).some((m) => m.ownerId === personId && townOfBuilding(m.buildingId) === CHAPTER_2_TOWN);
}

/**
 * The story, noting every Crestview business owner the player has
 * threatened since Chapter 2 began: robbed, extorted, or pressed for a job,
 * a cut or a sale, whether it worked or their guard creature saw the player
 * off. Outside Chapter 2 the story is returned as it is.
 */
export function noteThreats(world: WorldState, story: StoryState): StoryState {
  if (story.chapter !== 2) return story;
  let next = choose(story, CHAPTER_2_DAY, String(world.day));
  const since = Number(next.choices[CHAPTER_2_DAY]);
  for (const event of world.events) {
    if (event.type !== 'threat' || event.byId !== PLAYER_ID || event.act === 'wrecked' || event.day < since) continue;
    if (event.ownerId === PLAYER_ID || !world.people[event.ownerId] || !ownsInCrestview(world, event.ownerId)) continue;
    next = choose(next, THREAT_PREFIX + event.ownerId, String(event.day));
  }
  return next;
}

/** The Crestview owners the player has threatened in Chapter 2, in the order they were first threatened (ties by id). */
export function threatenedOwners(story: StoryState): string[] {
  return Object.entries(story.choices)
    .filter(([key]) => key.startsWith(THREAT_PREFIX))
    .map(([key, day]) => ({ id: key.slice(THREAT_PREFIX.length), day: Number(day) }))
    .sort((a, b) => a.day - b.day || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((o) => o.id);
}
