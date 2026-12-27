/**
 * The gangs who guard the Legendaries (docs/STORYLINE.md, the user's idea,
 * 2026-12-27). Each of the four Legendaries has its own story-only gang,
 * who think it should roam free. The player beats the two members and then
 * the boss, in order; the researcher can then get close enough to check the
 * creature's health, and gives the player the special food (or a reminder of
 * how to use it). Only then can the Legendary be battled.
 *
 * Beaten guards stay beaten and leave for good. Losing costs nothing. They
 * own nothing and do nothing in the world. No Phaser code here.
 */

import type { MadeCharacter } from '../player/character';
import type { Hollow } from '../world/legendHollows';
import { storyWords } from './colosseum';
import { isFirstCaught } from './firstLegendary';
import { ADVICE_AGAIN, CHECK_UP, FOOD_AND_ADVICE, GANG_IN_THE_WAY, GANG_SIGHTED, GANG_STILL_THERE, LEGEND_GANGS, type LegendGuard } from './legendGuardLines';
import { othersCaught, type Legend } from './partnership';
import type { RoadTrainer } from './roadTrainers';
import type { Objective } from './rockBottom';
import { isDone, markDone, type StoryState } from './storyState';

/**
 * The first guard's first creature's level, by how many Legendaries the
 * player has already caught: the first gang is a step up from the Duchess
 * (17 to 20), and the others follow the Squeeze (24 to 36), each tougher
 * than the last in whatever order they're met.
 */
export const GUARD_LEVELS = [18, 44, 50, 56] as const;
/** How much stronger each guard is than the one before, and each creature than the one sent out before it. */
const GUARD_STEP = 2;
const CREATURE_STEP = 1;

const beatenBeat = (id: string) => `beat:${id}`;
const checkedBeat = (legend: Legend) => `legend-checked-${legend.speciesId}`;

const ALL_GUARDS = Object.values(LEGEND_GANGS).flatMap((g) => g.guards);
export const isLegendGuard = (id: string) => ALL_GUARDS.some((g) => g.id === id);
export const legendGangOf = (legend: Legend) => LEGEND_GANGS[legend.element];

/** The first in Chapter 6, then one stage up for each Legendary caught. The level of the Legendary itself goes up the same way. */
const stageOf = (story: StoryState): number => (isFirstCaught(story) ? Math.min(GUARD_LEVELS.length - 1, 1 + othersCaught(story)) : 0);

function atStage(guard: LegendGuard, index: number, stage: number): RoadTrainer {
  const level = GUARD_LEVELS[stage] + index * GUARD_STEP;
  return { ...guard, team: guard.team.map((speciesId, i) => ({ speciesId, level: level + i * CREATURE_STEP })), prize: 0 };
}

/** The guards still standing round a Legendary, in the order they fight. */
export function legendGuardsLeft(story: StoryState, legend: Legend): RoadTrainer[] {
  const stage = stageOf(story);
  return legendGangOf(legend).guards.map((g, i) => atStage(g, i, stage)).filter((g) => !isDone(story, beatenBeat(g.id)));
}

export const beatLegendGuard = (story: StoryState, id: string) => markDone(story, beatenBeat(id));

/** Where each of a gang stands: side by side between the way in and the Legendary, the boss in the middle. */
export function guardSpots({ bed, entrance }: Hollow): { x: number; y: number }[] {
  // (The air one's hollow is entered from below, the others from above.)
  const y = entrance.y > bed.y ? bed.y + bed.height + 1 : bed.y - 1;
  return [bed.x - 1, bed.x + bed.width, bed.x + 1].map((x) => ({ x, y }));
}

/** Whether the researcher has given this Legendary its check-up, so the player can battle it. */
export const isCheckedUp = (story: StoryState, legend: Legend) => isDone(story, checkedBeat(legend));
export const checkedUp = (story: StoryState, legend: Legend) => markDone(story, checkedBeat(legend));

function words(line: string, story: StoryState, legend: Legend, player: MadeCharacter): string {
  const { name } = legendGangOf(legend);
  // (A capital where the gang's name starts a sentence.)
  const named = line.replace(/(^|[.!?] )\{gang\}/g, `$1${name[0].toUpperCase()}${name.slice(1)}`).replaceAll('{gang}', name).replaceAll('{legend}', legend.name);
  return storyWords(named, story, player);
}

/** The researcher's check-up, then the special food (the first time) and how to use it. */
export const checkUpLines = (story: StoryState, legend: Legend, player: MadeCharacter) =>
  [...CHECK_UP[legend.element], ...(isFirstCaught(story) ? ADVICE_AGAIN : FOOD_AND_ADVICE)].map((line) => words(line, story, legend, player));

export const gangInTheWayLines = (story: StoryState, legend: Legend, player: MadeCharacter) => GANG_IN_THE_WAY.map((line) => words(line, story, legend, player));
export const gangStillThereLine = (story: StoryState, legend: Legend, player: MadeCharacter) => words(GANG_STILL_THERE, story, legend, player);
export const gangSightedLine = (story: StoryState, legend: Legend, player: MadeCharacter) => words(GANG_SIGHTED, story, legend, player);

/** The goal while a gang is in the way, or the check-up is still to come. Null once the Legendary can be battled. */
export function legendGuardObjective(story: StoryState, legend: Legend, player: MadeCharacter): Objective | null {
  if (isCheckedUp(story, legend)) return null;
  const left = legendGuardsLeft(story, legend).length;
  const { name, guards } = legendGangOf(legend);
  const { bed } = legend.hollow;
  const text = left === 0 ? `Goal: let {researcher} check ${legend.name}'s health.` : `Goal: beat ${name} (${guards.length - left}/${guards.length}), so {researcher} can get close enough to check ${legend.name}'s health.`;
  return { text: storyWords(text, story, player), targets: [{ tile: left === 0 ? { x: bed.x + 1, y: bed.y } : guardSpots(legend.hollow)[guards.length - left] }] };
}
