/**
 * The main storyline's own record (docs/STORYLINE.md): which chapter the
 * player is in, which story beats are done, and the choices made at the
 * story's turning points.
 *
 * The story sits on top of the simulation and never inside it: this record
 * is saved beside the world (`SaveData.story`), not in `WorldState`, and
 * nothing in `src/simulation/` may import from `src/story/` (a test checks).
 * The story reads the world and acts only through the same actions any
 * person in it could take, so the world runs the same with or without it.
 */

import type { Creature } from '../creatures/creature';
import { parseSubplots, type SubplotMemory } from './subplots';
import { parseTale, type TaleState } from './wStory';

/** The storyline's chapters, 1 to 10. */
export const CHAPTERS = 10;

export interface StoryState {
  /** The chapter the player is in, 1 to `CHAPTERS`. */
  chapter: number;
  /** The ids of the story beats already played, in the order they happened. */
  done: string[];
  /** What the player chose at each turning point, by its id, e.g. `{ island: 'report-to-council' }`. */
  choices: Record<string, string>;
  /** The subplots seen, by id (subplots.ts). Missing: none yet. */
  subplots?: Record<string, SubplotMemory>;
  /** The W-shaped subplot the player is part-way through (wStory.ts). Missing: none. */
  tale?: TaleState;
  /** The creature the men in suits kept, and the hybrid it's part of (ranchPrice.ts), until it's given back. Missing: none. */
  taken?: { creature: Creature; hybridId: string };
}

/** The story at the start of a new game. */
export function newStory(): StoryState {
  return { chapter: 1, done: [], choices: {} };
}

/** Whether a beat has been played. */
export function isDone(story: StoryState, beatId: string): boolean {
  return story.done.includes(beatId);
}

/** The story with a beat marked as played (no change if it already was). */
export function markDone(story: StoryState, beatId: string): StoryState {
  return isDone(story, beatId) ? story : { ...story, done: [...story.done, beatId] };
}

/** The story with the player's choice at a turning point recorded (a choice, once made, stands). */
export function choose(story: StoryState, pointId: string, option: string): StoryState {
  if (story.choices[pointId] !== undefined) return story;
  return { ...story, choices: { ...story.choices, [pointId]: option } };
}

/** The story moved on to the next chapter (it stays at the last). */
export function nextChapter(story: StoryState): StoryState {
  return story.chapter >= CHAPTERS ? story : { ...story, chapter: story.chapter + 1 };
}

/**
 * Reads a story record from a save. Missing (a save from before the story
 * existed) gives a new story. Throws on anything malformed, with what was
 * wrong, like the rest of the save checks. (`taken` is read by saveData.ts,
 * which knows how to check a creature.)
 */
export function parseStory(raw: unknown): StoryState {
  if (raw === undefined) return newStory();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('story is not an object');
  const data = raw as Record<string, unknown>;
  const chapter = data.chapter;
  if (typeof chapter !== 'number' || !Number.isInteger(chapter) || chapter < 1 || chapter > CHAPTERS) {
    throw new Error(`story.chapter is not a chapter from 1 to ${CHAPTERS}`);
  }
  if (!Array.isArray(data.done) || !data.done.every((id) => typeof id === 'string')) throw new Error('story.done is not a list of beat ids');
  const done = data.done as string[];
  if (new Set(done).size !== done.length) throw new Error('story.done lists a beat twice');
  const choicesRaw = data.choices;
  if (typeof choicesRaw !== 'object' || choicesRaw === null || Array.isArray(choicesRaw)) throw new Error('story.choices is not an object');
  const choices: Record<string, string> = {};
  for (const [id, option] of Object.entries(choicesRaw)) {
    if (typeof option !== 'string') throw new Error(`story.choices.${id} is not a string`);
    choices[id] = option;
  }
  return { chapter, done: [...done], choices, ...(data.subplots === undefined ? {} : { subplots: parseSubplots(data.subplots) }), ...(data.tale === undefined ? {} : { tale: parseTale(data.tale) }) };
}
