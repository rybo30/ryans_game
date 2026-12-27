/**
 * The first part of Chapter 8 (docs/STORYLINE.md, decided with the user
 * 2026-12-22): at the player's victory party, two men in suits lead a
 * homeless woman away. The player follows them through the city to a van,
 * hides in the back, and comes out at the Blue Lagoon, where a submarine is
 * waiting. Inside (world/submarineRoom.ts) they beat its crew, who each
 * hold a hatchway, and hear about the island.
 *
 * All of them exist only in the story: nobody in the world is taken, and no
 * money moves. It plays with the researcher at the player's side or gone.
 */

import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { SUBMARINE_DOCK, SUBMARINE_HATCHWAYS, SUBMARINE_PASSENGERS } from '../world/submarineRoom';
import { TOWNS } from '../world/worldMap';
import { AT_THE_LAGOON, CREW, CREW_AGAIN, PARTY_ENDS, PARTY_GOES_ON, PARTY_OPENS, RESCUED, SEEN_BEFORE, TUPPENCE, type Ch8Line } from './chapter8Lines';
import { COLOSSEUM, storyWords } from './colosseum';
import { RESEARCHER_ID } from './firstLegendary';
import type { StagedScene } from './martaOpening';
import { hasCompanion } from './partnership';
import { metSuits } from './ranch';
import type { Objective } from './rockBottom';
import type { RoadTrainer } from './roadTrainers';
import { isDone, markDone, type StoryState } from './storyState';
import { ANNOUNCER } from './tournamentLines';

export const CHAPTER_8_BEATS = { party: 'ch8-party', followed: 'ch8-followed', rode: 'ch8-rode', rescued: 'ch8-rescued' } as const;

const inChapter = (story: StoryState) => story.chapter === 8;
const guest = (story: StoryState) => (hasCompanion(story) ? 'stays' : 'gone');

/** The two men in suits: they're at the party, then aboard. */
const [SMITH, OTHER_SMITH] = CREW;
/** Who walks to the van, in order. */
export const LED_AWAY = [SMITH, TUPPENCE, OTHER_SMITH] as const;

// --- the party ---

/** The party, at the Colosseum's door, or null while waiting. */
export function nextPartyScene(story: StoryState, player: MadeCharacter, isNear: (buildingId: string) => boolean): StagedScene | null {
  if (!COLOSSEUM || !inChapter(story) || isDone(story, CHAPTER_8_BEATS.party) || !isNear(COLOSSEUM.id)) return null;
  const ids: Record<Ch8Line['speaker'], string> = {
    player: PLAYER_ID,
    announcer: ANNOUNCER.id,
    researcher: RESEARCHER_ID,
    tuppence: TUPPENCE.id,
    smith: SMITH.id,
    'other-smith': OTHER_SMITH.id,
  };
  // (The player has met those two before, if they went to the ranch.)
  const lines = [...PARTY_OPENS[guest(story)], ...PARTY_GOES_ON, ...(metSuits(story) ? SEEN_BEFORE : []), ...PARTY_ENDS[guest(story)]];
  return {
    beatId: CHAPTER_8_BEATS.party,
    buildingId: COLOSSEUM.id,
    actorIds: [ANNOUNCER.id, TUPPENCE.id, SMITH.id, OTHER_SMITH.id, ...(hasCompanion(story) ? [RESEARCHER_ID] : [])],
    lines: lines.map(({ speaker, text }) => ({ speakerId: ids[speaker], text: storyWords(text, story, player) })),
  };
}
export const isPartyScene = (scene: StagedScene) => scene.beatId === CHAPTER_8_BEATS.party;
export const partied = (story: StoryState) => markDone(story, CHAPTER_8_BEATS.party);

// --- following them ---

/** How far down the road the van is parked, in tiles walked from the Colosseum's door. */
export const VAN_TILES_AWAY = 38;
/** They wait for the player when they're this far ahead: nobody can lose them. */
export const LEAD_TILES = 7;

/** Whether they're on their way to the van, with the player following. */
export const isFollowing = (story: StoryState) => inChapter(story) && isDone(story, CHAPTER_8_BEATS.party) && !isDone(story, CHAPTER_8_BEATS.followed);
export const reachedVan = (story: StoryState) => markDone(story, CHAPTER_8_BEATS.followed);
/** Whether the van is still parked, ready for the player to climb in. */
export const vanWaits = (story: StoryState) => inChapter(story) && isDone(story, CHAPTER_8_BEATS.followed) && !isDone(story, CHAPTER_8_BEATS.rode);
export const rodeVan = (story: StoryState) => markDone(story, CHAPTER_8_BEATS.rode);

// --- the submarine ---

/** Whether the submarine is up at the end of the Lagoon's road. */
export const isSubmarineUp = (story: StoryState) => inChapter(story) && isDone(story, CHAPTER_8_BEATS.rode);

const crewBeat = (id: string) => `beat:${id}`;
export const isCrew = (id: string) => CREW.some((c) => c.id === id);
export const beatCrew = (story: StoryState, id: string) => markDone(story, crewBeat(id));
/** The crew still standing, nearest the ladder first, and the hatchway each one holds. */
export function crewAboard(story: StoryState): { guard: RoadTrainer; tile: { x: number; y: number } }[] {
  if (!isSubmarineUp(story)) return [];
  const met = metSuits(story);
  return CREW.map((c, i) => ({ guard: met && CREW_AGAIN[c.id] ? { ...c, challenge: [...CREW_AGAIN[c.id]] } : c, tile: SUBMARINE_HATCHWAYS[i] })).filter(({ guard }) => !isDone(story, crewBeat(guard.id)));
}

/** The researcher's words on seeing the submarine; null when they aren't there. */
export const lagoonLines = (story: StoryState, player: MadeCharacter) => (hasCompanion(story) ? AT_THE_LAGOON.stays.map((l) => storyWords(l, story, player)) : null);

/** What Tuppence has to say once the crew is beaten; null before, and once she's said it. */
export function rescuedLines(story: StoryState): readonly string[] | null {
  return isSubmarineUp(story) && crewAboard(story).length === 0 && !isDone(story, CHAPTER_8_BEATS.rescued) ? RESCUED : null;
}
export const heardTuppence = (story: StoryState) => markDone(story, CHAPTER_8_BEATS.rescued);

// --- the goal ---

/** The goal: the party, following them, the van, the submarine, its crew, then Tuppence. `van`: where it's parked. */
export function chapter8Objective(story: StoryState, here: { aboard: boolean; ledAwayAt: { x: number; y: number } | null; van: { x: number; y: number } | null }): Objective | null {
  if (!COLOSSEUM || !inChapter(story) || isDone(story, CHAPTER_8_BEATS.rescued)) return null;
  const door = [{ buildingId: COLOSSEUM.id }];
  if (!isDone(story, CHAPTER_8_BEATS.party)) return { text: `Goal: your victory party is on at the Colosseum in ${TOWNS[COLOSSEUM.townId ?? '']?.name ?? 'the capital'}.`, targets: door };
  if (isFollowing(story)) return { text: `Goal: follow the men in suits. Where are they taking ${TUPPENCE.name}?`, targets: here.ledAwayAt ? [{ tile: here.ledAwayAt }] : door };
  if (vanWaits(story)) return { text: `Goal: ${TUPPENCE.name} is in the van. Climb in the back before it goes!`, targets: here.van ? [{ tile: here.van }] : door };
  const left = crewAboard(story);
  if (!here.aboard) return { text: `Goal: get aboard the submarine at the Blue Lagoon and find ${TUPPENCE.name}.`, targets: [{ tile: SUBMARINE_DOCK }] };
  if (left.length > 0) return { text: `Goal: get to ${TUPPENCE.name}. ${left[0].guard.name} is in the way. (${CREW.length - left.length}/${CREW.length} beaten)`, targets: [{ tile: left[0].tile }] };
  return { text: `Goal: talk to ${TUPPENCE.name}.`, targets: [{ tile: SUBMARINE_PASSENGERS[0] }] };
}
