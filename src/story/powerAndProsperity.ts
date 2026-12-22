/**
 * Chapter 4, Power and Prosperity (docs/STORYLINE.md, decided with the user
 * 2026-12-22): open play with little help. The player makes their own way
 * from Millwick: the goal on screen says only what's wanted. After they
 * first own a business, an old catcher (story-only) tells them of a
 * Legendary creature seen in a reserve. The chapter ends once the player
 * holds a council seat, in any town, and owns at least 3 businesses or
 * buildings, both at once. Chapter 5 then happens in their seat's town.
 *
 * Nothing here changes the world: it only reads what the player owns and
 * which seat they hold. Gangs go after the player's businesses the same way
 * they go after anyone's (the story doesn't push them).
 */

import { PLAYER_ID } from '../simulation/people';
import { playerSeats } from '../simulation/playerElection';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import type { MadeCharacter } from '../player/character';
import { fillLine } from './chapter2Lines';
import { LEGEND_RUMOUR, OLD_CATCHER } from './chapter4Lines';
import type { StagedScene } from './martaOpening';
import { chapter2Words, type Objective } from './rockBottom';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';

/** How many businesses or buildings the player must own to end Chapter 4 (with a council seat). */
export const PLACES_NEEDED = 3;

/** Chapter 4's beats. */
export const CHAPTER_4_BEATS = { rumour: 'legend-rumour' } as const;

/** The story's record of the town whose seat the player held when Chapter 4 ended: Chapter 5 happens there. */
export const CHAPTER_5_TOWN_KEY = 'ch5-town';

/**
 * The places the player owns: every building with a business of theirs in
 * it, and every building of theirs, each counted once.
 */
export function placesOwned(world: WorldState): number {
  const places = new Set<string>();
  for (const market of Object.values(world.markets)) if (market.ownerId === PLAYER_ID) places.add(market.buildingId);
  for (const [buildingId, owned] of Object.entries(world.property)) if (owned.ownerId === PLAYER_ID) places.add(buildingId);
  return places.size;
}

/** Whether the player owns a business of their own. */
function ownsBusiness(world: WorldState): boolean {
  return Object.values(world.markets).some((m) => m.ownerId === PLAYER_ID);
}

/** Chapter 4's goal: a seat and 3 places, and how far along the player is. Null outside Chapter 4. */
export function chapter4Objective(world: WorldState, story: StoryState): Objective | null {
  if (story.chapter !== 4) return null;
  const seats = playerSeats(world);
  const seat = seats.length > 0 ? `seat in ${TOWNS[seats[0]]?.name ?? seats[0]} ✓` : 'no seat yet';
  const owned = Math.min(placesOwned(world), PLACES_NEEDED);
  return {
    text: `Goal: make your fortune. Win a council seat in Tin Street, Crestview or Millwick (G) and own ${PLACES_NEEDED} businesses or buildings, and the whole map opens. (${seat} · ${owned}/${PLACES_NEEDED} owned)`,
    targets: [],
  };
}

/** The rumour scene, once the player owns a business in Chapter 4 and is in a town: at the building nearest them. Null while waiting. */
export function nextRumourScene(world: WorldState, story: StoryState, player: MadeCharacter, nearestBuilding: () => string | null): StagedScene | null {
  if (story.chapter !== 4 || isDone(story, CHAPTER_4_BEATS.rumour) || !ownsBusiness(world)) return null;
  const buildingId = nearestBuilding();
  if (!buildingId) return null;
  const words = chapter2Words(story, player);
  return {
    beatId: CHAPTER_4_BEATS.rumour,
    buildingId,
    actorIds: [OLD_CATCHER.id],
    lines: LEGEND_RUMOUR.map((line) => ({ speakerId: line.speaker === 'player' ? PLAYER_ID : OLD_CATCHER.id, text: fillLine(line.text, words) })),
  };
}

/** Whether a scene is Chapter 4's. */
export function isChapter4Scene(scene: StagedScene): boolean {
  return (Object.values(CHAPTER_4_BEATS) as string[]).includes(scene.beatId);
}

/** The story once a Chapter 4 scene has played. */
export function playedChapter4Scene(story: StoryState, scene: StagedScene): StoryState {
  return markDone(story, scene.beatId);
}

/**
 * The story, ending Chapter 4 once the player holds exactly one council seat
 * (with two, they're still choosing) and owns enough places: the seat's
 * town is remembered for Chapter 5. Otherwise unchanged.
 */
export function checkChapter4End(world: WorldState, story: StoryState): StoryState {
  if (story.chapter !== 4) return story;
  const seats = playerSeats(world);
  if (seats.length !== 1 || placesOwned(world) < PLACES_NEEDED) return story;
  return nextChapter(choose(story, CHAPTER_5_TOWN_KEY, seats[0]));
}
