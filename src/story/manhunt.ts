/**
 * Chapter 9, The Toxic Aftermath (docs/STORYLINE.md, decided with the user
 * 2026-12-22). The police come for the player, for a nuke
 * they set off or one the Council blames them for. Tuppence gets them away
 * to the edge of the capital, and they sneak or fight their way back across
 * it to the Presidential building, then fight through its three halls to
 * the Council. The Council already knew about the cloud, and sends for its
 * five hybrids. That battle is in hybrids.ts.
 *
 * The officers and guards exist only in the story, apart from the
 * simulation's own police.
 */

import type { MadeCharacter } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { COUNCIL_CHAMBER, COUNCIL_GAPS } from '../world/councilRoom';
import { COUNCIL, OFFICERS, POLICE_CHIEF, PRESIDENTIAL_GUARDS, THEY_KNEW, TOLD_AT_LAST, WANTED, WANTED_ENDS, type Chapter9Line } from './chapter9Lines';
import { TUPPENCE } from './chapter8Lines';
import { storyWords } from './colosseum';
import { COUNCIL_BUILDING, fateOf } from './island';
import type { StagedScene } from './martaOpening';
import { RIVAL_ID, type Objective } from './rockBottom';
import type { RoadTrainer } from './roadTrainers';
import { isDone, markDone, type StoryState } from './storyState';

interface Cell {
  x: number;
  y: number;
}

export const CHAPTER_9_BEATS = { wanted: 'ch9-wanted', council: 'ch9-council' } as const;

/** A tile of the capital's streets, measured from the Presidential building's door, so it moves with the building. */
const fromDoor = (dx: number, dy: number): Cell => ({ x: (COUNCIL_BUILDING?.door.x ?? 0) + dx, y: (COUNCIL_BUILDING?.door.y ?? 0) + dy });

/** Where Tuppence drops the player, and gets them back to if they lose: the road at the capital's southern edge. */
export const HIDEOUT: Cell = fromDoor(0, 32);

/** Whether the police are out looking for the player: from the getaway until the Council has shown its hand. */
export const isManhunt = (story: StoryState) => story.chapter === 9 && isDone(story, CHAPTER_9_BEATS.wanted) && !isDone(story, CHAPTER_9_BEATS.council);
/** Whether the player can walk into the Presidential building: from the getaway on. */
export const isCouncilOpen = (story: StoryState) => story.chapter === 9 && isDone(story, CHAPTER_9_BEATS.wanted);

const beatenBeat = (id: string) => `beat:${id}`;
export const isOfficer = (id: string) => OFFICERS.some((o) => o.id === id);
export const isPresidentialGuard = (id: string) => PRESIDENTIAL_GUARDS.some((g) => g.id === id);
/** An officer or guard is beaten for good. */
export const beatPursuer = (story: StoryState, id: string) => markDone(story, beatenBeat(id));

/** Each officer's patrol through the capital's streets: from corner to corner, and round again. */
export const BEATS_WALKED: Readonly<Record<string, readonly Cell[]>> = {
  'story-officer-south': [fromDoor(-31, 24), fromDoor(30, 24)],
  'story-officer-west': [fromDoor(-35, 23), fromDoor(-35, 6)],
  'story-officer-east': [fromDoor(34, 6), fromDoor(34, 23)],
  'story-officer-square': [fromDoor(-27, 6), fromDoor(27, 6)],
  'story-officer-door': [fromDoor(-9, 2), fromDoor(9, 2)],
};
export const officersOut = (story: StoryState): readonly RoadTrainer[] => (isManhunt(story) ? OFFICERS.filter((o) => !isDone(story, beatenBeat(o.id))) : []);

/** The guards still standing in the building's gaps. */
export function guardsInCouncil(story: StoryState): { guard: RoadTrainer; tile: Cell }[] {
  if (!isCouncilOpen(story)) return [];
  return PRESIDENTIAL_GUARDS.map((guard, i) => ({ guard, tile: COUNCIL_GAPS[i] })).filter(({ guard }) => !isDone(story, beatenBeat(guard.id)));
}

/** The chapter's next scene: the police catching up with the player, or the Council. Null while waiting. */
export function nextChapter9Scene(story: StoryState, player: MadeCharacter, here: { inChamber: boolean }): StagedScene | null {
  if (story.chapter !== 9 || !COUNCIL_BUILDING || isDone(story, CHAPTER_9_BEATS.council)) return null;
  const [sneed, frost, grasp, thorne, quill] = COUNCIL.map((c) => c.id);
  const ids: Record<Chapter9Line['speaker'], string> = { player: PLAYER_ID, rival: RIVAL_ID, chief: POLICE_CHIEF.id, tuppence: TUPPENCE.id, sneed, frost, grasp, thorne, quill };
  const wanted = isDone(story, CHAPTER_9_BEATS.wanted);
  if (wanted && (!here.inChamber || guardsInCouncil(story).length > 0)) return null;
  const lines = wanted ? [TOLD_AT_LAST[fateOf(story) ?? 'nuked'], ...THEY_KNEW] : [...WANTED[fateOf(story) ?? 'nuked'], ...WANTED_ENDS];
  return {
    beatId: wanted ? CHAPTER_9_BEATS.council : CHAPTER_9_BEATS.wanted,
    buildingId: COUNCIL_BUILDING.id,
    actorIds: wanted ? [...COUNCIL.map((c) => c.id), RIVAL_ID] : [POLICE_CHIEF.id, TUPPENCE.id],
    lines: lines.map(({ speaker, text, effect }) => ({ speakerId: ids[speaker], text: storyWords(text, story, player), ...(effect ? { effect } : {}) })),
  };
}
export const isChapter9Scene = (scene: StagedScene) => scene.beatId === CHAPTER_9_BEATS.wanted || scene.beatId === CHAPTER_9_BEATS.council;
export const playedChapter9Scene = (story: StoryState, scene: StagedScene) => markDone(story, scene.beatId);

export function chapter9Objective(story: StoryState, here: { inside: boolean }): Objective | null {
  if (!isManhunt(story) || !COUNCIL_BUILDING) return null;
  if (here.inside) return { text: 'Goal: fight your way through to the Council, and tell them about the island and its toxic cloud.', targets: [{ tile: guardsInCouncil(story)[0]?.tile ?? COUNCIL_CHAMBER }] };
  return { text: 'Goal: get to the Presidential building and tell the Council about the toxic island. Sneak past the police, or fight them.', targets: [{ buildingId: COUNCIL_BUILDING.id }] };
}
