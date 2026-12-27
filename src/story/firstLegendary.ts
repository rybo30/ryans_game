/**
 * The start of Chapter 6 (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the side taken at Town Hall gave up one Legendary, asleep
 * in a hidden hollow of its reserve (world/legendHollows.ts). A researcher
 * is there checking the creatures: the player's romantic interest, made by
 * the player as the rival was. They speak up as the player comes near. A
 * gang guards the Legendary (legendGuards.ts): with them beaten, the
 * researcher checks its health and gives the special food that alone can
 * win it over.
 *
 * The Legendary never moves. Beaten, it goes back to sleep, so it can't be
 * lost. Caught, it's gone from the reserve for good: there is only one.
 * Like the rival, the researcher is a story character, never a person in
 * the simulation.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { parseCharacter, type MadeCharacter } from '../player/character';
import { HOLLOWS, type Hollow } from '../world/legendHollows';
import { ANSWERS, MEETING, OPINION } from './chapter6Lines';
import { rivalOf, type Objective } from './rockBottom';
import { choose, isDone, markDone, type StoryState } from './storyState';
import { sideTaken, type Side } from './townHallChoice';

/**
 * The first Legendary's level and attack (the user, 2026-12-27: 50, down
 * from 80, so ordinary creatures still matter afterwards). Everything the
 * player fights later is set against this: see
 * laterFights.test.ts before changing it.
 */
export const LEGENDARY_LEVEL = 50;

export const RESEARCHER_ID = 'story-researcher';
const RESEARCHER_KEY = 'ch6-researcher';
/** The story's record of what the player said when they met. */
export const FIRST_ANSWER_KEY = 'ch6-first-answer';
export const FIRST_LEGENDARY_CAUGHT = 'ch6-first-legendary-caught';

export interface FirstLegendary {
  speciesId: string;
  name: string;
  element: 'fire' | 'water';
  reserve: string;
  hollow: Hollow;
}

const BY_SIDE: Readonly<Record<Side, Omit<FirstLegendary, 'name'>>> = {
  politicians: { speciesId: 'volcanoth', element: 'fire', reserve: 'Volcano', hollow: HOLLOWS.fire },
  gang: { speciesId: 'abyssaur', element: 'water', reserve: 'Blue Lagoon', hollow: HOLLOWS.water },
};

/** The Legendary the player was told about, from Chapter 6 on. Null before then. */
export function firstLegendary(story: StoryState): FirstLegendary | null {
  const side = sideTaken(story);
  if (story.chapter < 6 || !side) return null;
  return { ...BY_SIDE[side], name: getSpecies(BY_SIDE[side].speciesId).name };
}

export const isFirstCaught = (story: StoryState) => isDone(story, FIRST_LEGENDARY_CAUGHT);

/** A fresh, full-health Legendary to battle. */
export function legendaryCreature(speciesId: string, level = LEGENDARY_LEVEL): Creature {
  return { ...createCreature(getSpecies(speciesId)), level, attack: level, health: level };
}

/** The researcher the player made, or null if they haven't been (or the record can't be read). */
export function researcherOf(story: StoryState): MadeCharacter | null {
  const raw = story.choices[RESEARCHER_KEY];
  if (raw === undefined) return null;
  try {
    return parseCharacter(JSON.parse(raw), 'researcher');
  } catch {
    return null;
  }
}

export function withResearcher(story: StoryState, made: MadeCharacter): StoryState {
  return choose(story, RESEARCHER_KEY, JSON.stringify(made));
}

/** Whether the two have met. */
export const hasMetResearcher = (story: StoryState) => story.choices[FIRST_ANSWER_KEY] !== undefined;

/** The story once they've met, with what the player said. */
export function metResearcher(story: StoryState, answerId: string): StoryState {
  return ANSWERS.some((a) => a.id === answerId) ? choose(story, FIRST_ANSWER_KEY, answerId) : story;
}

export function caughtFirst(story: StoryState): StoryState {
  return markDone(story, FIRST_LEGENDARY_CAUGHT);
}

/** A Chapter 6 line with its names filled in. */
export function chapter6Line(line: string, story: StoryState, playerName: string): string {
  const words: Record<string, string> = { name: playerName, researcher: researcherOf(story)?.name ?? 'the researcher', legend: firstLegendary(story)?.name ?? 'it', rival: rivalOf(story)?.name ?? 'your rival' };
  return line.replace('{opinion}', OPINION[sideTaken(story) ?? 'politicians']).replace(/\{(\w+)\}/g, (whole, key: string) => words[key] ?? whole);
}

export const meetingLines = (story: StoryState, playerName: string) => MEETING.map((line) => chapter6Line(line, story, playerName));

/** The goal: find the researcher, then feed the Legendary. */
export function chapter6Objective(story: StoryState): Objective | null {
  const legend = firstLegendary(story);
  if (!legend || isFirstCaught(story)) return null;
  const { hollow } = legend;
  if (!hasMetResearcher(story)) return { text: `Goal: the ${legend.element} Legendary sleeps somewhere in the ${legend.reserve}. Go and look.`, targets: [{ tile: hollow.lookout }] };
  return { text: `Goal: wear ${legend.name} down by at least a quarter of its health, then offer it the special food. If your creatures are hurt, go back to ${researcherOf(story)?.name ?? 'the researcher'}.`, targets: [{ tile: { x: hollow.bed.x + 1, y: hollow.bed.y } }] };
}
