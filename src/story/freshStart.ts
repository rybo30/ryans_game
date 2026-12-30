/**
 * Dying to an assassin (the user, 2026-12-29): the player wakes up in Tin
 * Street with 100 coins (simulation/assassins.ts takes the rest), and Marta
 * has a new starter for them, as at the very beginning. Nothing else goes
 * back: the chapter, and every road that's open, stay as they were.
 *
 * Kept in the story's own record, so closing the game partway through is
 * fine: it carries on from wherever it was.
 */

import type { WorldState } from '../simulation/world';
import { OPENING_CAST } from './martaOpening';
import type { Objective } from './rockBottom';
import type { StoryState } from './storyState';

const FRESH_START = 'fresh-start';
/** Dead: about to wake up. Awake: Marta has a starter for them. Done: they have it. */
type Stage = 'dead' | 'awake' | 'done';

const at = (story: StoryState, stage: Stage): StoryState => ({ ...story, choices: { ...story.choices, [FRESH_START]: stage } });

export const died = (story: StoryState): StoryState => at(story, 'dead');
export const wokeUp = (story: StoryState): StoryState => at(story, 'awake');
export const hasFreshStarter = (story: StoryState): StoryState => at(story, 'done');

export const isDead = (story: StoryState): boolean => story.choices[FRESH_START] === 'dead';
/** Whether Marta is waiting with a new starter for the player. */
export const wantsStarter = (story: StoryState): boolean => story.choices[FRESH_START] === 'awake';

/** On the way back to life. */
export const WAKING = 'You are dead. It’s very dark, and there’s a queue. Somebody at the front says there’s been a mix-up...';

/** The goal until the player has their new starter: it comes before the story's own. Null otherwise. */
export function freshStartObjective(world: WorldState, story: StoryState): Objective | null {
  if (!wantsStarter(story) || !world.people[OPENING_CAST.ownerId]) return null;
  const buildingId = world.markets[OPENING_CAST.shopId]?.buildingId ?? 'tin-street/building-26-8';
  return { text: 'Goal: you died, and woke up back in Tin Street with next to nothing. Go and see Marta: she has a new creature for you.', targets: [{ buildingId, personId: OPENING_CAST.ownerId }] };
}
