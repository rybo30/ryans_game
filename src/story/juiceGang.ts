/**
 * The end of Chapter 6 (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the bottle the rival dropped leads to the gang that sold the
 * juice, the Squeeze, in a basement under a real shop in the capital. The
 * player beats every member, then the boss, Granny Poppy, who says where the
 * other three Legendaries are. That ends the chapter.
 *
 * Like the Weir Wolves, the gang exists only in the story: the shop is only
 * read, and nothing in the world changes. The researcher is there to heal
 * the player's creatures after every fight, so losing costs nothing.
 */

import { knownAs, PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import type { MadeCharacter } from '../player/character';
import { buildingById, TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import { COLOSSEUM, COLOSSEUM_BEATS, storyWords } from './colosseum';
import { firstLegendary, RESEARCHER_ID, researcherOf } from './firstLegendary';
import {
  AFTER_LOSING,
  BETWEEN_FIGHTS,
  DUMPLING_JUICING,
  JUICE_BAR,
  JUICE_BAR_AGAIN,
  JUICE_BAR_FIRST,
  JUICE_GANG,
  JUICE_GANG_NAME,
  REVEAL,
  THIRD_LEGENDARY,
  type JuiceLine,
} from './juiceGangLines';
import type { StagedScene } from './martaOpening';
import type { RoadTrainer } from './roadTrainers';
import type { Objective } from './rockBottom';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';

export const JUICE_BEATS = { bar: 'ch6-juice-bar', reveal: 'ch6-legendaries-revealed' } as const;
/** The first scene again, after losing: not a beat, it plays each time the player comes back. */
export const JUICE_BAR_AGAIN_SCENE = 'ch6-juice-bar-again';
/** The story's record of the building whose basement the juice bar is in. */
const BAR_KEY = 'ch6-juice-bar-building';

/** Whether the player is after the gang now. */
const isHunting = (story: StoryState) => story.chapter === 6 && isDone(story, COLOSSEUM_BEATS.comfort);

/**
 * The building over the juice bar: the one the story remembers, or else the
 * capital's shopfront nearest the Colosseum that isn't the player's.
 */
export function juiceBar(world: WorldState, story: StoryState): string | null {
  const remembered = story.choices[BAR_KEY];
  if (remembered) return remembered;
  if (!COLOSSEUM) return null;
  const { door, townId } = COLOSSEUM;
  const away = (b: { door: { x: number; y: number } }) => Math.abs(b.door.x - door.x) + Math.abs(b.door.y - door.y);
  const players = new Set(Object.values(world.markets).filter((m) => m.ownerId === PLAYER_ID).map((m) => m.buildingId));
  const fronts = WORLD_BUILDINGS.filter((b) => b.townId === townId && b.kind === 'storefront' && !b.floor);
  const open = fronts.filter((b) => !players.has(b.id));
  return [...(open.length > 0 ? open : fronts)].sort((a, b) => away(a) - away(b) || a.id.localeCompare(b.id))[0]?.id ?? null;
}

/** The story, remembering where the juice bar is once the player is after it. */
export function noteJuiceBar(world: WorldState, story: StoryState): StoryState {
  if (!isHunting(story) || story.choices[BAR_KEY] !== undefined) return story;
  const bar = juiceBar(world, story);
  return bar ? choose(story, BAR_KEY, bar) : story;
}

// --- the gang ---

const squeezeBeat = (id: string) => `beat:${id}`;
export const isSqueezeId = (id: string) => JUICE_GANG.some((f) => f.id === id);
/** The member to fight next, the boss last; null once all are beaten. */
export const nextSqueezer = (story: StoryState): RoadTrainer | null => JUICE_GANG.find((f) => !isDone(story, squeezeBeat(f.id))) ?? null;
export const squeezersBeaten = (story: StoryState) => JUICE_GANG.filter((f) => isDone(story, squeezeBeat(f.id))).length;
/** Beaten for good, even if the player loses the next fight. */
export const beatSqueezer = (story: StoryState, id: string) => markDone(story, squeezeBeat(id));

// --- the lines ---

function words(line: string, story: StoryState, player: MadeCharacter): string {
  const uncaught = firstLegendary(story)?.element === 'fire' ? 'water' : 'fire';
  return storyWords(line.replace('{third}', THIRD_LEGENDARY[uncaught]).replace('{juicebar}', JUICE_BAR), story, player);
}

/** What the researcher says after a fight, as they heal everyone. */
export function healingLine(story: StoryState, player: MadeCharacter, won: boolean): string {
  return words(won ? BETWEEN_FIGHTS[Math.min(squeezersBeaten(story), BETWEEN_FIGHTS.length) - 1] ?? BETWEEN_FIGHTS[0] : AFTER_LOSING, story, player);
}

export const dumplingLines = (story: StoryState, player: MadeCharacter) => DUMPLING_JUICING.map((line) => words(line, story, player));

// --- the scenes ---

export function isJuiceScene(scene: StagedScene): boolean {
  return scene.beatId === JUICE_BAR_AGAIN_SCENE || (Object.values(JUICE_BEATS) as string[]).includes(scene.beatId);
}

export const startsSqueezeFight = (scene: StagedScene) => scene.beatId === JUICE_BEATS.bar || scene.beatId === JUICE_BAR_AGAIN_SCENE;

/**
 * The next scene, when it's ready: at the juice bar's door (the fights
 * follow), then, with all of them beaten, Granny Poppy telling all. Null
 * while waiting. `justLost`: the player has lost, and hasn't walked away yet.
 */
export function nextJuiceScene(
  world: WorldState,
  story: StoryState,
  player: MadeCharacter,
  here: { isNear: (buildingId: string) => boolean; hasCreature: boolean; justLost: boolean },
): StagedScene | null {
  if (!isHunting(story)) return null;
  const bar = juiceBar(world, story);
  if (!bar || !here.isNear(bar)) return null;
  const staged = (beatId: string, actorIds: string[], lines: readonly JuiceLine[]): StagedScene => ({
    beatId,
    buildingId: bar,
    actorIds,
    lines: lines.map(({ speaker, text }) => ({
      speakerId: speaker === 'player' ? PLAYER_ID : speaker === 'researcher' ? RESEARCHER_ID : speaker,
      text: words(text, story, player),
    })),
  });
  if (!nextSqueezer(story)) return staged(JUICE_BEATS.reveal, [RESEARCHER_ID, ...[...JUICE_GANG].reverse().map((f) => f.id)], REVEAL);
  if (!here.hasCreature || here.justLost) return null;
  const standing = JUICE_GANG.filter((f) => !isDone(story, squeezeBeat(f.id))).map((f) => f.id);
  const again = isDone(story, JUICE_BEATS.bar);
  return staged(again ? JUICE_BAR_AGAIN_SCENE : JUICE_BEATS.bar, [RESEARCHER_ID, ...standing.reverse()], again ? JUICE_BAR_AGAIN : JUICE_BAR_FIRST);
}

/** The story once one of these scenes has played to the end. The reveal ends Chapter 6. */
export function playedJuiceScene(story: StoryState, scene: StagedScene): StoryState {
  if (scene.beatId === JUICE_BAR_AGAIN_SCENE) return story;
  const done = markDone(story, scene.beatId);
  return scene.beatId === JUICE_BEATS.reveal && done.chapter === 6 ? nextChapter(done) : done;
}

/** The goal: to the juice bar, to beat the gang. Null at any other time. */
export function juiceObjective(world: WorldState, story: StoryState): Objective | null {
  if (!isHunting(story)) return null;
  const bar = juiceBar(world, story);
  if (!bar) return null;
  const targets = [{ buildingId: bar }];
  if (!nextSqueezer(story)) return { text: 'Goal: Granny Poppy is beaten. Go back and hear what she has to say.', targets };
  const owner = Object.values(world.markets).find((m) => m.buildingId === bar)?.ownerId;
  const under = owner && world.people[owner] ? `, under ${knownAs(world.people[owner])}'s shop` : '';
  const { townId } = buildingById(bar);
  const town = townId ? ` in ${TOWNS[townId].name}` : '';
  return {
    text: `Goal: the bottle came from ${JUICE_BAR}${town}${under}. Beat ${JUICE_GANG_NAME} (${squeezersBeaten(story)}/${JUICE_GANG.length}). ${researcherOf(story)?.name ?? 'The researcher'} will heal your creatures.`,
    targets,
  };
}
