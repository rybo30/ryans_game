/**
 * Chapter 7, The Partnership (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the researcher walks with the player, fights beside them and
 * heals their creatures, and together they catch the other three
 * Legendaries. Each is stronger than the last, whatever order they're
 * caught in. After each catch the two of them talk, and what the player
 * says is remembered for the end of the chapter.
 */

import type { Ally } from '../battle/battle';
import { createCreature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import type { ElementType } from '../creatures/elements';
import type { MadeCharacter } from '../player/character';
import { HOLLOWS, type Hollow } from '../world/legendHollows';
import { CHATTER, SIGHTINGS, WALK_TALKS, type WalkTalk } from './chapter7Lines';
import { storyWords } from './colosseum';
import { caughtFirst, firstLegendary, isFirstCaught, LEGENDARY_LEVEL, researcherOf } from './firstLegendary';
import { JUICE_BEATS } from './juiceGang';
import type { Objective } from './rockBottom';
import { choose, isDone, markDone, type StoryState } from './storyState';

/** A Legendary still asleep in its hollow. */
export interface Legend {
  speciesId: string;
  name: string;
  element: ElementType;
  /** Where it is, as the goal says it. */
  place: string;
  hollow: Hollow;
  level: number;
}

const ALL: readonly Omit<Legend, 'name' | 'level'>[] = [
  { speciesId: 'titanolith', element: 'earth', place: 'a cave in the Great Forest', hollow: HOLLOWS.earth },
  { speciesId: 'tempestrix', element: 'air', place: 'a ring of trees in the Great Forest', hollow: HOLLOWS.air },
  { speciesId: 'volcanoth', element: 'fire', place: 'a corner of the Volcano', hollow: HOLLOWS.fire },
  { speciesId: 'abyssaur', element: 'water', place: 'a corner of the Blue Lagoon', hollow: HOLLOWS.water },
];

/** How much stronger each Legendary is than the one caught before it. */
export const LEVELS_APART = 5;

const caughtBeat = (speciesId: string) => `ch7-caught-${speciesId}`;
const sightedBeat = (speciesId: string) => `ch7-sighted-${speciesId}`;
const talkKey = (index: number) => `ch7-talk-${index + 1}`;

/** The three on the ranch's map. */
const others = (story: StoryState) => ALL.filter((l) => l.speciesId !== firstLegendary(story)?.speciesId);

/** How many of those three the player has. */
export const othersCaught = (story: StoryState) => others(story).filter((l) => isDone(story, caughtBeat(l.speciesId))).length;

/** The Legendaries asleep in their hollows, for the player to find: the first in Chapter 6, the others from Chapter 7. */
export function legendsAsleep(story: StoryState): Legend[] {
  const first = firstLegendary(story);
  if (!first) return [];
  const named = (l: Omit<Legend, 'name' | 'level'>, level: number): Legend => ({ ...l, name: getSpecies(l.speciesId).name, level });
  if (!isFirstCaught(story)) return ALL.filter((l) => l.speciesId === first.speciesId).map((l) => named(l, LEGENDARY_LEVEL));
  if (story.chapter < 7) return [];
  const level = LEGENDARY_LEVEL + LEVELS_APART * (othersCaught(story) + 1);
  return others(story).filter((l) => !isDone(story, caughtBeat(l.speciesId))).map((l) => named(l, level));
}

/** The story once a Legendary is caught. */
export function caughtLegend(story: StoryState, speciesId: string): StoryState {
  return firstLegendary(story)?.speciesId === speciesId ? caughtFirst(story) : markDone(story, caughtBeat(speciesId));
}

// --- the researcher, at the player's side ---

/** The story's record of the fight with the rival that ends Chapter 7 (tournament.ts): `won` or `lost`. */
export const SHOWDOWN_KEY = 'ch7-showdown';

/** Whether the researcher is travelling with the player: from the moment they hear of the ranch, at the end of Chapter 6, unless losing to the rival sent them away. */
export const hasCompanion = (story: StoryState) => (story.chapter >= 7 || (story.chapter === 6 && isDone(story, JUICE_BEATS.reveal))) && researcherOf(story) !== null && story.choices[SHOWDOWN_KEY] !== 'lost';

/** How often they can put a fallen creature back on its feet in one battle. */
export const REVIVES = 2;
/** The Aquacrab that sleeps in their hood, and its level. */
const COMPANION_CREATURE = { speciesId: 'aquacrab', level: 30 } as const;

/**
 * The researcher's help in a battle, or undefined when they aren't there.
 * With a wild creature their Aquacrab is `gentle`: it never spoils a catch.
 */
export function companionAlly(story: StoryState, gentle: boolean): Ally | undefined {
  if (!hasCompanion(story)) return undefined;
  const { speciesId, level } = COMPANION_CREATURE;
  return { name: researcherOf(story)!.name, creature: { ...createCreature(getSpecies(speciesId)), level, attack: level, health: level }, revives: REVIVES, gentle };
}

/** What they say on first seeing a Legendary, or null if they've said it. */
export function sightingLines(story: StoryState, legend: Legend, player: MadeCharacter): string[] | null {
  if (!hasCompanion(story) || isDone(story, sightedBeat(legend.speciesId))) return null;
  return SIGHTINGS[legend.element].map((line) => storyWords(line, story, player));
}
export const sighted = (story: StoryState, legend: Legend) => markDone(story, sightedBeat(legend.speciesId));

/** The talk due after a catch, if the player hasn't had it yet. */
export function talkDue(story: StoryState, player: MadeCharacter): { index: number; talk: WalkTalk } | null {
  if (!hasCompanion(story)) return null;
  const index = WALK_TALKS.findIndex((_, i) => i < othersCaught(story) && story.choices[talkKey(i)] === undefined);
  if (index < 0) return null;
  const say = (line: string) => storyWords(line, story, player);
  const { lines, answers } = WALK_TALKS[index];
  return { index, talk: { lines: lines.map(say), answers: answers.map((a) => ({ id: a.id, label: say(a.label), reply: say(a.reply) })) } };
}

/** The story once the player has answered a talk. */
export const answeredTalk = (story: StoryState, index: number, answerId: string) => choose(story, talkKey(index), answerId);

/** Something for them to say when the player just wants to chat. */
export const chatter = (story: StoryState, player: MadeCharacter, turn: number) => storyWords(CHATTER[turn % CHATTER.length], story, player);

/** Whether all four Legendaries are the player's, and there's nothing left to say about it. */
export const allFourCaught = (story: StoryState) => story.chapter >= 7 && othersCaught(story) === WALK_TALKS.length;

/** The goal: the Legendaries still out there. Null outside Chapter 7, and once all are caught. */
export function chapter7Objective(story: StoryState, isInside: (hollow: Hollow) => boolean): Objective | null {
  if (story.chapter !== 7) return null;
  const left = legendsAsleep(story);
  if (left.length === 0) return null;
  return {
    text: `Goal: get past the gangs and catch the other Legendaries (${othersCaught(story)}/3). ${left.map((l) => `${l.name}: ${l.place}`).join('. ')}.`,
    // To the way in, until the player is there: a cave is nowhere near its mouth.
    targets: left.map(({ hollow }) => ({ tile: isInside(hollow) ? { x: hollow.bed.x + 1, y: hollow.bed.y } : hollow.entrance })),
  };
}
