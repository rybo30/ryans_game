/**
 * Chapter 5's end (docs/STORYLINE.md, decided with the user 2026-12-22): at
 * the back of Town Hall, Duchess Vane and her Terragator hold the town's
 * politicians hostage, and the player picks a side.
 *
 * - **The politicians:** beat the Duchess and they go free. They say where
 *   the Volcano's Legendary is.
 * - **The gang:** everyone walks out and the Terragator brings the building
 *   down. The town's real politicians are killed (never the player), their
 *   seats stay empty until the town next votes, and Town Hall lies in ruins
 *   until then. The Duchess says where the Blue Lagoon's Legendary is.
 *
 * Either way Chapter 5 ends, and the side taken is remembered for Chapter 6.
 */

import { buildingFallsOn, outsidersWreck } from '../simulation/directedActions';
import { ELECTION_RULES, electionsOn } from '../simulation/elections';
import { isJailed } from '../simulation/justiceSimulation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import type { MadeCharacter } from '../player/character';
import { fillLine } from './chapter2Lines';
import { DEMOLITION, DUCHESS, FREED, SPARE_POLITICIAN, STANDOFF, STANDOFF_AGAIN, TOWN_HALL_GANG, type TownHallLine } from './chapter5Lines';
import type { StagedScene } from './martaOpening';
import { CHAPTER_5_TOWN_KEY } from './powerAndProsperity';
import { chapter2Words } from './rockBottom';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';
import { guardsInTownHall, heldTownHall } from './townHall';

export type Side = 'politicians' | 'gang';

/** The story's record of the side taken: Chapter 6 starts from it. */
export const SIDE_KEY = 'ch5-side';
/** The story's record of the day the ruined Town Hall is rebuilt: the day the town next votes. */
const REBUILT_KEY = 'ch5-town-hall-rebuilt';

export const TOWN_HALL_SCENES = { standoff: 'ch5-standoff', standoffAgain: 'ch5-standoff-again', freed: 'ch5-freed', demolition: 'ch5-demolition' } as const;
/** Town Hall has come down, and what it did to the world is done. */
const DEMOLISHED_BEAT = 'ch5-town-hall-down';

/** How the hostages' sprites are named: they stand apart from the people themselves, who are out about town as far as daily life knows. */
const HOSTAGE_PREFIX = 'hostage:';
export const hostageSpriteId = (personId: string) => `${HOSTAGE_PREFIX}${personId}`;

/** The most hostages drawn. (All of the town's politicians are in there, whether or not there's room to draw them.) */
export const HOSTAGES_DRAWN = 4;
/** How many of the townspeople share what the dead politicians leave. */
const HEIRS = 5;

/** The side the player took, or null before then. */
export function sideTaken(story: StoryState): Side | null {
  const side = story.choices[SIDE_KEY];
  return side === 'politicians' || side === 'gang' ? side : null;
}

/** Whether the Duchess is waiting at the back: all three guards beaten, and the chapter not over. */
export function duchessWaits(story: StoryState): boolean {
  return story.chapter === 5 && heldTownHall(story) !== null && guardsInTownHall(story).length === 0 && sideTaken(story) !== 'gang';
}

/** The town's politicians, held in Town Hall: everyone on its council, and any other politician living there. Never the player, or anyone in jail. */
export function hostages(world: WorldState, story: StoryState): string[] {
  const townId = story.choices[CHAPTER_5_TOWN_KEY];
  if (!townId) return [];
  const all = new Set([...(world.councils[townId]?.councillors ?? []), ...Object.keys(world.politicians).filter((id) => world.people[id]?.townId === townId)]);
  return [...all].filter((id) => id !== PLAYER_ID && world.people[id] && !isJailed(world.people[id])).sort();
}

/** The hostage who does the talking, by sprite id and name. */
function spokesperson(world: WorldState, story: StoryState): { id: string; name: string } {
  const [first] = hostages(world, story);
  return first ? { id: hostageSpriteId(first), name: knownAs(world.people[first]) } : { id: SPARE_POLITICIAN.id, name: SPARE_POLITICIAN.name };
}

function staged(world: WorldState, story: StoryState, player: MadeCharacter, beatId: string, lines: readonly TownHallLine[], extras: readonly string[] = []): StagedScene | null {
  const hall = heldTownHall(story);
  if (!hall) return null;
  const politician = spokesperson(world, story);
  const words = { ...chapter2Words(story, player), politician: politician.name };
  const speakerOf = (speaker: string) => (speaker === 'duchess' ? DUCHESS.id : speaker === 'politician' ? politician.id : speaker === 'player' ? PLAYER_ID : speaker);
  return {
    beatId,
    buildingId: hall.id,
    actorIds: [...new Set([DUCHESS.id, ...extras, ...lines.map((l) => speakerOf(l.speaker))])].filter((id) => id !== PLAYER_ID),
    lines: lines.map((line) => ({ speakerId: speakerOf(line.speaker), text: fillLine(line.text, words), ...(line.effect ? { effect: line.effect } : {}) })),
  };
}

/** What the player is up to, as far as the ending needs to know. */
export interface TownHallContext {
  /** They're at the back of the room. */
  atBack: boolean;
  /** They asked for time to think, or lost to the Duchess, and haven't walked away since. */
  thinking: boolean;
}

/** The ending's next scene, when it's ready. Null while waiting. */
export function nextTownHallScene(world: WorldState, story: StoryState, player: MadeCharacter, context: TownHallContext): StagedScene | null {
  if (story.chapter !== 5) return null;
  const side = sideTaken(story);
  if (side === 'gang') return isDone(story, DEMOLISHED_BEAT) ? null : staged(world, story, player, TOWN_HALL_SCENES.demolition, DEMOLITION);
  if (side === 'politicians') return staged(world, story, player, TOWN_HALL_SCENES.freed, FREED);
  if (!duchessWaits(story) || !context.atBack || context.thinking) return null;
  const first = !isDone(story, TOWN_HALL_SCENES.standoff);
  return staged(world, story, player, first ? TOWN_HALL_SCENES.standoff : TOWN_HALL_SCENES.standoffAgain, first ? STANDOFF : STANDOFF_AGAIN);
}

/** Whether a scene is one of the ending's. */
export function isTownHallScene(scene: StagedScene): boolean {
  return (Object.values(TOWN_HALL_SCENES) as string[]).includes(scene.beatId);
}

/** The story once one of the ending's scenes has played: the last scene of either side ends the chapter. */
export function playedTownHallScene(story: StoryState, scene: StagedScene): StoryState {
  const done = scene.beatId === TOWN_HALL_SCENES.standoffAgain ? story : markDone(story, scene.beatId);
  const last = scene.beatId === TOWN_HALL_SCENES.freed || scene.beatId === TOWN_HALL_SCENES.demolition;
  return last && done.chapter === 5 ? nextChapter(done) : done;
}

/** The player takes a side, for good. */
export function takeSide(story: StoryState, side: Side): StoryState {
  return story.chapter === 5 ? choose(story, SIDE_KEY, side) : story;
}

/** The townspeople who inherit: the town's poorest, never the player, a politician or anyone in jail. If the town has none, the county's. */
function heirsOf(world: WorldState, townId: string, dead: readonly string[]): string[] {
  const fit = Object.keys(world.people)
    .filter((id) => id !== PLAYER_ID && !dead.includes(id) && !world.politicians[id] && !isJailed(world.people[id]))
    .sort((a, b) => world.people[a].bank - world.people[b].bank || a.localeCompare(b));
  const local = fit.filter((id) => world.people[id].townId === townId);
  return (local.length > 0 ? local : fit).slice(0, HEIRS);
}

/** Town Hall comes down: its politicians are killed, any business run from it is wrecked, and the story notes when it will be rebuilt. Happens once. */
export function bringDownTownHall(world: WorldState, story: StoryState): { world: WorldState; story: StoryState; dead: string[] } {
  const hall = heldTownHall(story);
  if (!hall || isDone(story, DEMOLISHED_BEAT)) return { world, story, dead: [] };
  const dead = hostages(world, story);
  const buried = buildingFallsOn(world, dead, heirsOf(world, hall.townId, dead), TOWN_HALL_GANG);
  const inside = Object.values(buried.markets).filter((m) => m.buildingId === hall.id).map((m) => m.id);
  return {
    world: outsidersWreck(buried, TOWN_HALL_GANG, inside).world,
    story: choose(markDone(story, DEMOLISHED_BEAT), REBUILT_KEY, String(nextVoteAfter(world, hall.townId))),
    dead,
  };
}

/** The next day a town votes, after today. (Up to two cycles off: a new world's towns don't vote in its first.) */
function nextVoteAfter(world: WorldState, townId: string): number {
  for (let day = world.day + 1; day <= world.day + 2 * ELECTION_RULES.everyDays; day++) if (electionsOn(day, world.towns).towns.includes(townId)) return day;
  return world.day + ELECTION_RULES.everyDays;
}

/** A game saved after Town Hall fell but before the scene ended: there's nothing left to play, so the chapter ends. */
export function endIfInterrupted(story: StoryState): StoryState {
  return story.chapter === 5 && isDone(story, DEMOLISHED_BEAT) ? nextChapter(markDone(story, TOWN_HALL_SCENES.demolition)) : story;
}

/** Town Hall's state on this day: standing, in ruins, or due to be rebuilt (the town has voted since it fell). */
export function townHallState(story: StoryState, day: number): 'standing' | 'ruins' | 'rebuilt' {
  if (!isDone(story, DEMOLISHED_BEAT)) return 'standing';
  return day > Number(story.choices[REBUILT_KEY]) ? 'rebuilt' : 'ruins';
}
