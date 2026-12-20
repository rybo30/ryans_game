/**
 * Chapter 2, Rock Bottom (docs/STORYLINE.md, decided 2026-12-19): the
 * player arrives in Crestview broke, leans on its business owners and
 * fights in Knuckles Barr's pit. The owners they threaten later hire the
 * rival, who takes half of what the player has and hands it to them.
 *
 * This file is the story's memory of Chapter 2. It only reads the world:
 * the threats themselves are the player's own actions (playerActions.ts),
 * recorded in the world's news like anyone's.
 */

import { isJailed } from '../simulation/justiceSimulation';
import { knownAs, PLAYER_ID, townOfBuilding } from '../simulation/people';
import { extort } from '../simulation/playerActions';
import { pitIn } from '../simulation/playerPit';
import type { WorldState } from '../simulation/world';
import { buildingById, gateOf } from '../world/worldMap';
import { parseCharacter, type MadeCharacter } from '../player/character';
import { BETRAYAL, fillLine, KNUCKLES_GREETING, RIVAL_ASKS, RIVAL_MEETS, type Ch2Line, type LineWords } from './chapter2Lines';
import { takeEverything, type TakenEverything } from '../simulation/directedActions';
import type { StagedScene } from './martaOpening';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';

/** The town Chapter 2 is set in. */
export const CHAPTER_2_TOWN = 'crestview';

/** The story's record of the day Chapter 2 began (threats before it don't count). */
const CHAPTER_2_DAY = 'chapter-2-day';

/** The story's record of the day the player first reached Crestview in Chapter 2. */
const REACHED_CRESTVIEW = 'reached-crestview';

/** The story, noting the first time the player is in Crestview in Chapter 2 (the goal moves on from the road). */
export function noteArrival(world: WorldState, story: StoryState, townHere: string | null): StoryState {
  if (story.chapter !== 2 || townHere !== CHAPTER_2_TOWN) return story;
  return choose(story, REACHED_CRESTVIEW, String(world.day));
}

/** The prefix of the story's record of each owner threatened: `crestview-threat:<owner id>` is the day it first happened. */
const THREAT_PREFIX = 'crestview-threat:';

/** Whether this person owns a business in Crestview. */
function ownsInCrestview(world: WorldState, personId: string): boolean {
  return Object.values(world.markets).some((m) => m.ownerId === personId && townOfBuilding(m.buildingId) === CHAPTER_2_TOWN);
}

/**
 * The story, noting every Crestview business owner the player has
 * threatened since Chapter 2 began: robbed, extorted, or pressed for a job,
 * a cut or a sale, whether it worked or their guard creature saw the player
 * off. Outside Chapter 2 the story is returned as it is.
 */
export function noteThreats(world: WorldState, story: StoryState): StoryState {
  if (story.chapter !== 2) return story;
  let next = choose(story, CHAPTER_2_DAY, String(world.day));
  const since = Number(next.choices[CHAPTER_2_DAY]);
  for (const event of world.events) {
    if (event.type !== 'threat' || event.byId !== PLAYER_ID || event.act === 'wrecked' || event.day < since) continue;
    if (event.ownerId === PLAYER_ID || !world.people[event.ownerId] || !ownsInCrestview(world, event.ownerId)) continue;
    next = choose(next, THREAT_PREFIX + event.ownerId, String(event.day));
  }
  return next;
}

/** The Crestview owners the player has threatened in Chapter 2, in the order they were first threatened (ties by id). */
export function threatenedOwners(story: StoryState): string[] {
  return Object.entries(story.choices)
    .filter(([key]) => key.startsWith(THREAT_PREFIX))
    .map(([key, day]) => ({ id: key.slice(THREAT_PREFIX.length), day: Number(day) }))
    .sort((a, b) => a.day - b.day || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((o) => o.id);
}

/** Chapter 2's beats. */
export const ROCK_BOTTOM_BEATS = {
  knuckles: 'knuckles-greeting',
  firstWin: 'first-pit-win',
  rival: 'rival-met',
  betrayal: 'rival-betrayal',
} as const;

/** Whether a scene is one of Chapter 2's (its beat is marked done when it ends, as it changes nothing in the world). */
export function isRockBottomScene(scene: StagedScene): boolean {
  return (Object.values(ROCK_BOTTOM_BEATS) as string[]).includes(scene.beatId);
}

/** How many Crestview owners the player is asked to threaten before the pit. */
export const THREATS_NEEDED = 2;

/** The pit's owner, as the story seed names him (simulation/storySeeds.ts). */
export const PIT_BOSS_ID = 'knuckles-barr';

/** Something an arrow points to: a person if they're about, else the building's door; or a tile on the map (a road out of town). */
export type ObjectiveTarget = { buildingId: string; personId?: string } | { tile: { x: number; y: number } };

/** What the player is asked to do next, and what the arrows point to. */
export interface Objective {
  text: string;
  targets: ObjectiveTarget[];
}

/**
 * The Crestview businesses the arrows point the player to: food shops (and
 * the like) run by someone ordinary, not the player, a councillor or the
 * pit, whose owners haven't been threatened yet. Real owners: threatening
 * them is the player's own action, like anyone's. The first ones by id, so
 * the arrows stay put while the player walks over.
 */
export function crestviewTargets(world: WorldState, story: StoryState): string[] {
  const done = new Set(threatenedOwners(story));
  const picked = new Set<string>();
  const targets: string[] = [];
  for (const id of Object.keys(world.markets).sort()) {
    const market = world.markets[id];
    const owner = world.people[market.ownerId];
    if (targets.length >= THREATS_NEEDED - done.size) break;
    if (!owner || townOfBuilding(market.buildingId) !== CHAPTER_2_TOWN || market.wrecked) continue;
    // (Shops on the street only: the homestead and the warehouse are businesses too, but not what "shop owners" means.)
    if (buildingById(market.buildingId).kind !== 'storefront') continue;
    if (market.kind === 'pit' || market.kind === 'bank' || market.ownerId === PLAYER_ID || owner.role === 'politician' || isJailed(owner)) continue;
    if (done.has(market.ownerId) || picked.has(market.ownerId)) continue;
    // (Only owners an extortion would work on today: not one leaned on too lately, or with nothing to take.)
    if (!extort(world, id).outcome.done) continue;
    picked.add(market.ownerId);
    targets.push(id);
  }
  return targets;
}

/**
 * Chapter 2's goal on screen: lean on two Crestview owners, then fight in
 * Knuckles Barr's pit, then (after the first win) back to the pit to meet
 * the rival, then to stay in town for the next day. Null outside Chapter 2,
 * or if there's nothing to point to.
 */
export function chapter2Objective(world: WorldState, story: StoryState): Objective | null {
  if (story.chapter !== 2) return null;
  // (Chapter 2 begins in Tin Street, the day it all goes wrong: first, the road north.)
  if (story.choices[REACHED_CRESTVIEW] === undefined) {
    return {
      text: "Goal: you've lost everything. Head north up the road to Crestview. Trainers on the road pay if you beat them.",
      targets: [{ tile: gateOf(CHAPTER_2_TOWN, 'south') }],
    };
  }
  if (isDone(story, ROCK_BOTTOM_BEATS.firstWin)) {
    // (Pit fights can be started from anywhere in town: back to the pit, where the rival walks up.)
    const buildingId = story.choices[FIRST_WIN_BUILDING];
    if (isDone(story, ROCK_BOTTOM_BEATS.rival)) {
      return { text: "Goal: you're making a name in Crestview's pits. Stay in Crestview: tomorrow's another day.", targets: [] };
    }
    if (!buildingId) return null;
    return { text: 'Goal: you won! Someone is waiting for you outside the pit.', targets: [{ buildingId }] };
  }
  const threatened = threatenedOwners(story).length;
  if (threatened < THREATS_NEEDED) {
    const targets = crestviewTargets(world, story);
    if (targets.length > 0) {
      const names = targets.map((id) => knownAs(world.people[world.markets[id].ownerId])).join(' and ');
      return {
        text: `Goal: you're broke. Threaten Crestview's shop owners (${threatened}/${THREATS_NEEDED}): talk to ${names} and pick Threaten.`,
        targets: targets.map((id) => ({ buildingId: world.markets[id].buildingId, personId: world.markets[id].ownerId })),
      };
    }
  }
  const pit = pitIn(world, CHAPTER_2_TOWN);
  if (!pit) return null;
  return { text: "Goal: win a fight in Knuckles Barr's pit. Walk up to its door and pick Enter the pit, then E to fight.", targets: [{ buildingId: world.markets[pit].buildingId }] };
}

/**
 * Knuckles Barr greets the player the first time they walk up to his pit in
 * Chapter 2. Null while waiting (not Chapter 2, already greeted, not near).
 * If Knuckles no longer runs the pit, `'skip'`: the greeting can't play.
 */
export function nextKnucklesScene(world: WorldState, story: StoryState, words: LineWords, nearPit: boolean): StagedScene | 'skip' | null {
  if (story.chapter !== 2 || isDone(story, ROCK_BOTTOM_BEATS.knuckles) || !nearPit) return null;
  const pit = pitIn(world, CHAPTER_2_TOWN);
  if (!pit || world.markets[pit].ownerId !== PIT_BOSS_ID || !world.people[PIT_BOSS_ID] || isJailed(world.people[PIT_BOSS_ID])) return 'skip';
  return {
    beatId: ROCK_BOTTOM_BEATS.knuckles,
    buildingId: world.markets[pit].buildingId,
    actorIds: [PIT_BOSS_ID],
    lines: KNUCKLES_GREETING.map((line) => ({ speakerId: PIT_BOSS_ID, text: fillLine(line.text, words) })),
  };
}

/** The story with a Chapter 2 beat marked as played (a scene that ended, or one skipped). */
export function playedBeat(story: StoryState, beatId: string): StoryState {
  return markDone(story, beatId);
}

// --- "Do you remember me?": the rival, after the first pit win ---

/** The rival's id in story scenes. A story character, like the road trainers: never a person in the world. */
export const RIVAL_ID = 'rival';

/** The first half of the rival's scene, before the naming menu. Not a beat: it plays again if the game is left before the menu is finished. */
export const RIVAL_ASKS_SCENE = 'rival-asks';

/** The story's record of the rival the player made: their name, gender and look, as JSON. */
const RIVAL_KEY = 'rival';
/** The building of the pit where the player first won in Crestview (where the rival walks up). */
const FIRST_WIN_BUILDING = 'first-pit-win-building';
/** The day the player met the rival (the betrayal comes the morning after). */
const RIVAL_MET_DAY = 'rival-met-day';

/**
 * The story, after a fight at a pit: a win in Crestview's pit during
 * Chapter 2 is the player's first pit win (once), and where it was.
 */
export function notePitWin(story: StoryState, town: string | null, outcome: string, pitBuildingId: string): StoryState {
  if (story.chapter !== 2 || town !== CHAPTER_2_TOWN || outcome !== 'won' || isDone(story, ROCK_BOTTOM_BEATS.firstWin)) return story;
  return choose(markDone(story, ROCK_BOTTOM_BEATS.firstWin), FIRST_WIN_BUILDING, pitBuildingId);
}

/** The rival the player made, or null if they haven't been made yet (or the record can't be read). */
export function rivalOf(story: StoryState): MadeCharacter | null {
  const raw = story.choices[RIVAL_KEY];
  if (raw === undefined) return null;
  try {
    return parseCharacter(JSON.parse(raw), 'rival');
  } catch {
    return null;
  }
}

/** The story with the rival the player made in the menu (once made, the rival stays as they are). */
export function withRival(story: StoryState, rival: MadeCharacter): StoryState {
  return choose(story, RIVAL_KEY, JSON.stringify(rival));
}

/** The story once the rival's scene has played: the beat is done, and the day remembered. */
export function metRival(story: StoryState, day: number): StoryState {
  return choose(markDone(story, ROCK_BOTTOM_BEATS.rival), RIVAL_MET_DAY, String(day));
}

/** The day the player met the rival, or null before then. */
export function rivalMetDay(story: StoryState): number | null {
  const day = story.choices[RIVAL_MET_DAY];
  return day === undefined ? null : Number(day);
}

/** The words a Chapter 2 line is filled with: the player's, and the rival's once made. */
export function chapter2Words(story: StoryState, player: MadeCharacter): LineWords {
  const rival = rivalOf(story);
  return { name: player.name, playerGender: player.gender, ...(rival ? { rival: rival.name, rivalGender: rival.gender } : {}) };
}

/** Who speaks a line, by id. */
function speakerOf(line: Ch2Line, ownerId?: string): string {
  if (line.speaker === 'rival') return RIVAL_ID;
  if (line.speaker === 'player') return PLAYER_ID;
  if (line.speaker === 'knuckles') return PIT_BOSS_ID;
  if (line.speaker === 'owner' && ownerId) return ownerId;
  throw new Error(`no ${line.speaker} in this scene`);
}

/**
 * The rival's scene, after the player's first pit win in Crestview, when
 * the player is near that pit's door. Before the rival is made, the first
 * half ("Do you remember me?"), after which the naming menu opens; once
 * made, the rest. Null while waiting.
 */
export function nextRivalScene(story: StoryState, player: MadeCharacter, isNear: (buildingId: string) => boolean): StagedScene | null {
  if (story.chapter !== 2 || !isDone(story, ROCK_BOTTOM_BEATS.firstWin) || isDone(story, ROCK_BOTTOM_BEATS.rival)) return null;
  const buildingId = story.choices[FIRST_WIN_BUILDING];
  if (!buildingId || !isNear(buildingId)) return null;
  const made = rivalOf(story) !== null;
  const words = chapter2Words(story, player);
  return {
    beatId: made ? ROCK_BOTTOM_BEATS.rival : RIVAL_ASKS_SCENE,
    buildingId,
    actorIds: [RIVAL_ID],
    lines: (made ? RIVAL_MEETS : RIVAL_ASKS).map((line) => ({ speakerId: speakerOf(line), text: fillLine(line.text, words) })),
  };
}

// --- the betrayal: the morning after meeting the rival ---

/** The town Chapter 3 begins in: the next town east, along the road out of Crestview. */
export const CHAPTER_3_TOWN = 'millwick';

/** How many owners come with the rival, at most. */
const BETRAYERS_MAX = 3;

/**
 * Who comes with the rival: the Crestview owners the player threatened who
 * are still about (not jailed), first threatened first. If none are (the
 * player never threatened anyone, or they've gone), Crestview's other shop
 * owners stand in, so someone real takes what's taken.
 */
export function betrayers(world: WorldState, story: StoryState): string[] {
  const about = (id: string) => !!world.people[id] && !isJailed(world.people[id]) && id !== PLAYER_ID;
  const threatened = threatenedOwners(story).filter(about);
  if (threatened.length > 0) return threatened.slice(0, BETRAYERS_MAX);
  const owners = Object.keys(world.markets)
    .sort()
    .map((id) => world.markets[id])
    .filter((m) => townOfBuilding(m.buildingId) === CHAPTER_2_TOWN && buildingById(m.buildingId).kind === 'storefront' && m.kind !== 'pit' && m.kind !== 'bank')
    .map((m) => m.ownerId)
    .filter((id, i, all) => all.indexOf(id) === i && about(id) && world.people[id].role !== 'politician');
  return owners.slice(0, 2);
}

/**
 * The betrayal, once a day has passed since the player met the rival, when
 * the player is in Crestview: the rival turns up with the owners, at the
 * building nearest the player (`nearestBuilding`). Null while waiting.
 */
export function nextBetrayalScene(
  world: WorldState,
  story: StoryState,
  player: MadeCharacter,
  townHere: string | null,
  nearestBuilding: () => string | null,
): StagedScene | null {
  if (story.chapter !== 2 || isDone(story, ROCK_BOTTOM_BEATS.betrayal)) return null;
  const met = rivalMetDay(story);
  if (met === null || world.day <= met || townHere !== CHAPTER_2_TOWN) return null;
  const owners = betrayers(world, story);
  const buildingId = nearestBuilding();
  if (owners.length === 0 || !buildingId) return null;
  const words = { ...chapter2Words(story, player), owner: knownAs(world.people[owners[0]]) };
  return {
    beatId: ROCK_BOTTOM_BEATS.betrayal,
    buildingId,
    actorIds: [RIVAL_ID, ...owners],
    lines: BETRAYAL.map((line) => ({ speakerId: speakerOf(line, owners[0]), text: fillLine(line.text, words), ...(line.effect ? { effect: line.effect } : {}) })),
  };
}

/**
 * The betrayal's line is said: the owners in the scene take everything in
 * the player's pocket and every business, share and building they own
 * (the bank and the creatures are safe), and Chapter 2 is over. If nobody
 * can take it any more, the chapter ends all the same.
 */
export function applyBetrayal(world: WorldState, story: StoryState, scene: StagedScene): { world: WorldState; story: StoryState; taken: TakenEverything | null } {
  const done = takeEverything(world, PLAYER_ID, scene.actorIds.filter((id) => id !== RIVAL_ID));
  return { world: done?.world ?? world, story: endChapter2(story), taken: done?.taken ?? null };
}

/** Chapter 2 over: the betrayal is done, and the story moves on to Chapter 3. */
export function endChapter2(story: StoryState): StoryState {
  if (story.chapter !== 2) return story;
  return nextChapter(markDone(story, ROCK_BOTTOM_BEATS.betrayal));
}

/** Chapter 3's first goal: the road east to Millwick, until the player is first there. */
export function chapter3Objective(story: StoryState): Objective | null {
  if (story.chapter !== 3 || story.choices[REACHED_MILLWICK] !== undefined) return null;
  return {
    text: 'Goal: Crestview has taken everything. Head east along the road to Millwick and start again.',
    targets: [{ tile: gateOf(CHAPTER_3_TOWN, 'west') }],
  };
}

/** The story's record of the day the player first reached Millwick in Chapter 3. */
const REACHED_MILLWICK = 'reached-millwick';

/** The story, noting the first time the player is in Millwick in Chapter 3. */
export function noteMillwick(world: WorldState, story: StoryState, townHere: string | null): StoryState {
  if (story.chapter !== 3 || townHere !== CHAPTER_3_TOWN) return story;
  return choose(story, REACHED_MILLWICK, String(world.day));
}
