/**
 * Chapter 5, The Town Hall Incident (docs/STORYLINE.md, decided with the
 * user 2026-12-22). Built so far: the opening. The player is a councillor,
 * and a new story-only gang, Claw & Order, wrecks shops in their town. The
 * gang isn't in the world, but the damage is real: real shops, real owners,
 * real repairs, and the usual councillor's bargains (simulation/
 * directedActions.ts). It can't be avoided, so the chapter never waits on
 * the simulation's own gangs. Once the player buys one of the wrecks, the
 * opening is over. If every offer runs out first, the gang strikes again.
 *
 * Then the gang takes over Town Hall. The player walks in (the room is in
 * world/townHallRoom.ts) and fights three of them, each standing in the
 * only way on. The boss, the hostages and the choice of side are in
 * townHallChoice.ts.
 */

import { isJailed } from '../simulation/justiceSimulation';
import { outsidersWreck } from '../simulation/directedActions';
import { knownAs, PLAYER_ID, townOfBuilding } from '../simulation/people';
import { bargainPrice, type WorldState } from '../simulation/world';
import type { FoodMarketState } from '../simulation/foodMarketSimulation';
import type { MadeCharacter } from '../player/character';
import { TOWN_HALL_BACK, TOWN_HALL_GAPS } from '../world/townHallRoom';
import { buildingById, buildingsIn, TOWNS, type WorldBuilding } from '../world/worldMap';
import { trainerBeat, type RoadTrainer } from './roadTrainers';
import { fillLine } from './chapter2Lines';
import { CLAW_AND_ORDER, HALL_GUARDS, SHOP_WRECKED, SHOP_WRECKED_AGAIN, TOWN_HALL_GANG } from './chapter5Lines';
import type { StagedScene } from './martaOpening';
import { CHAPTER_5_TOWN_KEY } from './powerAndProsperity';
import { chapter2Words, type Objective } from './rockBottom';
import { choose, isDone, markDone, type StoryState } from './storyState';

/** Chapter 5's beats so far. */
export const CHAPTER_5_BEATS = { firstBargain: 'ch5-first-bargain' } as const;

/** The gang wrecking shops: not a beat, as it can happen more than once. */
export const STRIKE_SCENE = 'ch5-strike';

/** The player has been told how the distressed businesses page works (any chapter: anyone can win a seat early). */
export const BARGAINS_EXPLAINED_BEAT = 'bargains-explained';

/** The most shops wrecked in one strike. Never more than half the town's, so people can still buy food. */
export const SHOPS_PER_STRIKE = 3;

/** Kinds left alone: a town can't rebuild without its builders, and the bank and the pit aren't ordinary shops. */
const SPARED: readonly FoodMarketState['kind'][] = ['builder', 'bank', 'pit'];

/** The story's record of the shop the gang gathers at, and of the shops wrecked, for the nth strike (from 1). */
const targetKey = (n: number) => `ch5-target-${n}`;
const struckKey = (n: number) => `ch5-struck-${n}`;

/** How many times the gang has struck. */
function strikes(story: StoryState): number {
  let n = 0;
  while (story.choices[struckKey(n + 1)] !== undefined) n++;
  return n;
}

/** Every business the gang has wrecked for the story, by id. */
function struckMarkets(story: StoryState): string[] {
  return Array.from({ length: strikes(story) }, (_, i) => story.choices[struckKey(i + 1)].split(',')).flat();
}

/** Whether the gang could wreck this business: open, and run by someone ordinary and free. */
function canWreck(world: WorldState, market: FoodMarketState | undefined): market is FoodMarketState {
  if (!market || market.wrecked || SPARED.includes(market.kind) || market.ownerId === PLAYER_ID || world.politicians[market.ownerId]) return false;
  const owner = world.people[market.ownerId];
  return !!owner && !isJailed(owner);
}

/** The shops the gang could wreck, cheapest to buy first: the seat's town, or, if it has none, anywhere. */
function possibleTargets(world: WorldState, townId: string): FoodMarketState[] {
  const priceOf = (m: FoodMarketState) => bargainPrice({ ...m, wrecked: true });
  const open = Object.values(world.markets)
    .filter((m) => canWreck(world, m))
    .sort((a, b) => priceOf(a) - priceOf(b) || a.id.localeCompare(b.id));
  const here = open.filter((m) => townOfBuilding(m.buildingId) === townId);
  const shops = here.filter((m) => buildingById(m.buildingId).kind === 'storefront' && !buildingById(m.buildingId).floor);
  return shops.length > 0 ? shops : here.length > 0 ? here : open;
}

/** Whether the player can still buy one of the gang's wrecks as a bargain. */
function offerOpen(world: WorldState, story: StoryState): boolean {
  return struckMarkets(story).some((id) => {
    const bargain = world.bargains?.[id];
    return !!bargain && bargain.until >= world.day && world.markets[id]?.ownerId === bargain.ownerId;
  });
}

/** Whether a strike is due: none yet, or every offer from the last has gone. */
function strikeDue(world: WorldState, story: StoryState): boolean {
  return story.chapter === 5 && !isDone(story, CHAPTER_5_BEATS.firstBargain) && !offerOpen(world, story);
}

/** The shop the next strike starts at: the one the story chose, while it still stands, or the cheapest. */
function strikeTarget(world: WorldState, story: StoryState): FoodMarketState | null {
  const chosen = world.markets[story.choices[targetKey(strikes(story) + 1)]];
  if (canWreck(world, chosen)) return chosen;
  const townId = story.choices[CHAPTER_5_TOWN_KEY];
  return townId ? (possibleTargets(world, townId)[0] ?? null) : null;
}

/** The story, noting what has happened in the world: the shop the gang will start at, and that the player has bought one of its wrecks. */
export function noteChapter5(world: WorldState, story: StoryState): StoryState {
  if (story.chapter !== 5) return story;
  if (struckMarkets(story).some((id) => world.markets[id]?.ownerId === PLAYER_ID)) return markDone(story, CHAPTER_5_BEATS.firstBargain);
  if (!strikeDue(world, story)) return story;
  const target = strikeTarget(world, story);
  return target ? choose(story, targetKey(strikes(story) + 1), target.id) : story;
}

/** The gang's next strike, once it's due and the player is near the shop. Null while waiting. */
export function nextStrikeScene(world: WorldState, story: StoryState, player: MadeCharacter, isNear: (buildingId: string) => boolean): StagedScene | null {
  if (!strikeDue(world, story)) return null;
  const target = strikeTarget(world, story);
  if (!target || !isNear(target.buildingId)) return null;
  const words = { ...chapter2Words(story, player), owner: knownAs(world.people[target.ownerId]) };
  const speakerOf = (speaker: string) => (speaker === 'owner' ? target.ownerId : speaker === 'player' ? PLAYER_ID : speaker);
  return {
    beatId: STRIKE_SCENE,
    buildingId: target.buildingId,
    actorIds: [target.ownerId, ...CLAW_AND_ORDER.map((c) => c.id)],
    lines: (strikes(story) === 0 ? SHOP_WRECKED : SHOP_WRECKED_AGAIN).map((line) => ({
      speakerId: speakerOf(line.speaker),
      text: fillLine(line.text, words),
      ...(line.effect ? { effect: line.effect } : {}),
    })),
  };
}

/** Whether a scene is the gang's strike. */
export function isStrikeScene(scene: StagedScene): boolean {
  return scene.beatId === STRIKE_SCENE;
}

/** The gang wrecks the shop it's at and others in the same town: up to `SHOPS_PER_STRIKE`, and never more than half (but always one). */
export function applyStrike(world: WorldState, story: StoryState, scene: StagedScene): { world: WorldState; story: StoryState; wrecked: string[] } {
  const target = Object.values(world.markets).find((m) => m.buildingId === scene.buildingId && canWreck(world, m)) ?? strikeTarget(world, story);
  if (!target) return { world, story, wrecked: [] };
  const townId = townOfBuilding(target.buildingId);
  const sameTown = possibleTargets(world, townId).filter((m) => townOfBuilding(m.buildingId) === townId);
  const count = Math.max(1, Math.min(SHOPS_PER_STRIKE, Math.floor(sameTown.length / 2)));
  const wrecked = [target.id, ...sameTown.map((m) => m.id).filter((id) => id !== target.id)].slice(0, count);
  return { world: outsidersWreck(world, TOWN_HALL_GANG, wrecked).world, story: choose(story, struckKey(strikes(story) + 1), wrecked.join(',')), wrecked };
}

// --- Town Hall ---

/** The Town Hall the gang holds, which the player can walk into: their seat's town's, from the end of the opening. Null before then. */
export function heldTownHall(story: StoryState): WorldBuilding | null {
  if (story.chapter < 5 || !isDone(story, CHAPTER_5_BEATS.firstBargain)) return null;
  return buildingsIn(story.choices[CHAPTER_5_TOWN_KEY] ?? '').find((b) => b.kind === 'municipal') ?? null;
}

/** The gang members still standing in Town Hall's gaps, nearest the door first, and the tile each one holds. */
export function guardsInTownHall(story: StoryState): { guard: RoadTrainer; tile: { x: number; y: number } }[] {
  if (!heldTownHall(story)) return [];
  return HALL_GUARDS.map((guard, i) => ({ guard, tile: TOWN_HALL_GAPS[i] })).filter(({ guard }) => !isDone(story, trainerBeat(guard.id)));
}

/** Whether this is one of the three holding Town Hall. */
export function isHallGuard(id: string): boolean {
  return HALL_GUARDS.some((g) => g.id === id);
}

/** The goal once the gang holds Town Hall: go in, then get past each of them, then face the Duchess. */
function townHallObjective(story: StoryState, inside: boolean): Objective | null {
  const hall = heldTownHall(story);
  const left = guardsInTownHall(story);
  if (!hall || story.choices['ch5-side'] !== undefined) return null;
  if (left.length === 0) {
    const text = `Goal: Duchess Vane has the politicians at the back of Town Hall. ${inside ? 'Go and face her.' : 'Heal your creatures, then go in and face her.'}`;
    return { text, targets: [inside ? { tile: TOWN_HALL_BACK } : { buildingId: hall.id }] };
  }
  const beaten = `(${HALL_GUARDS.length - left.length}/${HALL_GUARDS.length} beaten)`;
  if (inside) return { text: `Goal: get to the back of Town Hall. ${left[0].guard.name} is in the way. ${beaten}`, targets: [{ tile: left[0].tile }] };
  return { text: `Goal: ${TOWN_HALL_GANG.name} have taken over Town Hall in ${TOWNS[hall.townId]?.name ?? 'town'}. Heal your creatures, then go inside. ${beaten}`, targets: [{ buildingId: hall.id }] };
}

/** Chapter 5's goal: go and see the gang's strike, buy one of the wrecks, then fight through Town Hall. `inside`: the player is in Town Hall. */
export function chapter5Objective(world: WorldState, story: StoryState, inside = false): Objective | null {
  if (story.chapter !== 5) return null;
  if (isDone(story, CHAPTER_5_BEATS.firstBargain)) return townHallObjective(story, inside);
  if (strikeDue(world, story)) {
    const target = strikeTarget(world, story);
    if (!target) return null;
    const town = TOWNS[townOfBuilding(target.buildingId)]?.name ?? 'town';
    const owner = knownAs(world.people[target.ownerId]);
    const start = strikes(story) === 0 ? "you're a councillor now, and there's trouble already" : 'the offers ran out, and Claw & Order are back';
    return { text: `Goal: ${start}. A gang is outside ${owner}'s place in ${town}. Go and see.`, targets: [{ buildingId: target.buildingId }] };
  }
  // Voted out since: no bargains, but the wrecks can still be bought from their owners like any business.
  if (!world.politicians[PLAYER_ID]) {
    const targets = struckMarkets(story).filter((id) => world.markets[id]).map((id) => ({ buildingId: world.markets[id].buildingId }));
    return { text: "Goal: you've lost your seat, so no councillor's discount. Buy one of the wrecked businesses from its owner instead.", targets };
  }
  return { text: 'Goal: ruined owners will sell to a councillor for next to nothing. Press G, choose Distressed businesses, and buy one.', targets: [] };
}

/** The story after the player buys any bargain from the councillor's page: in Chapter 5, once the gang has struck, that ends the opening. */
export function boughtBargain(story: StoryState): StoryState {
  return story.chapter === 5 && strikes(story) > 0 ? markDone(story, CHAPTER_5_BEATS.firstBargain) : story;
}
