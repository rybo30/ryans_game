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
import { buildingById } from '../world/worldMap';
import { fillLine, KNUCKLES_GREETING, type LineWords } from './chapter2Lines';
import type { StagedScene } from './martaOpening';
import { choose, isDone, markDone, type StoryState } from './storyState';

/** The town Chapter 2 is set in. */
export const CHAPTER_2_TOWN = 'crestview';

/** The story's record of the day Chapter 2 began (threats before it don't count). */
const CHAPTER_2_DAY = 'chapter-2-day';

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

/** Something an arrow points to: a person if they're about, else the building's door. */
export interface ObjectiveTarget {
  buildingId: string;
  personId?: string;
}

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
 * Knuckles Barr's pit. Null outside Chapter 2, once the first pit win is in,
 * or if there's nothing to point to.
 */
export function chapter2Objective(world: WorldState, story: StoryState): Objective | null {
  if (story.chapter !== 2 || isDone(story, ROCK_BOTTOM_BEATS.firstWin)) return null;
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
  return { text: "Goal: win a fight in Knuckles Barr's pit. Fights are on fight nights.", targets: [{ buildingId: world.markets[pit].buildingId }] };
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
