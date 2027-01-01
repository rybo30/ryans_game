/**
 * The rest of Chapter 1 (docs/STORYLINE.md, decided 2026-12-13): the player
 * starts with a little life savings, buys a business in Tin Street, and a
 * few days later the Tin Street Crew empties their pockets and wrecks it
 * anyway. Councillor Voss comes by and offers pennies for the rubble; the
 * player chooses whether to sell. Either way, Chapter 1 ends there: the
 * player has lost everything, and Chapter 2 starts on the road to Crestview.
 *
 * As in the opening, the world changes only through the same actions the
 * daily rules use (simulation/directedActions.ts). The life savings are the
 * one exception: a fixed sum, once, from outside the world.
 */

import { MONEY } from '../config/economy';
import { buyoutPrice, gangEmptiesPockets, gangWrecks, politicianOffers } from '../simulation/directedActions';
import { isJailed } from '../simulation/justiceSimulation';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingById } from '../world/worldMap';
import { OPENING_BEATS, OPENING_CAST, type StagedEffect, type StagedLine, type StagedScene } from './martaOpening';
import { choose, isDone, markDone, nextChapter, type StoryState } from './storyState';

/** The coins the player starts with: enough for a business in Tin Street (about 112 in a new world). */
export const LIFE_SAVINGS = 150;

/** The same, in this game's money (see MONEY in config/economy.ts). */
export const lifeSavings = (): number => LIFE_SAVINGS * MONEY.times;

/** The days between the player buying in Tin Street and the Crew coming for it. */
export const WRECK_AFTER_DAYS = 2;

export const DOWNFALL_BEATS = {
  savings: 'life-savings',
  robbed: 'player-business-robbed',
  wrecked: 'player-business-wrecked',
  offered: 'player-business-offered',
} as const;

/** The story's record of the day the player first owned a business in Tin Street. */
const BOUGHT_DAY = 'tin-street-business-day';

/** The answers the player can give Voss. */
export type OfferAnswer = 'sell' | 'keep';

/** A choice put to the player once a scene's lines are said. */
export interface StagedChoice {
  speakerId: string;
  prompt: string;
  options: { id: OfferAnswer; label: string }[];
}

/** A scene of the player's downfall: a staged scene, and for Voss's offer, the choice that follows it. */
export interface DownfallScene extends StagedScene {
  marketId: string;
  /** The gang that comes for the business (the Tin Street Crew, or whoever works the town if the Crew broke up). */
  gangId?: string;
  choice?: StagedChoice;
}

/** What the downfall knows about the player. */
export interface DownfallContext {
  /** The player's name, as the Crew says it. */
  name: string;
  /** Whether the player is near a building (by id), near enough to watch. */
  isNear: (buildingId: string) => boolean;
}

/** The world and story with the player's life savings in their pocket, once (a new game, or an older one that never had them). */
export function giveLifeSavings(world: WorldState, story: StoryState): { world: WorldState; story: StoryState } {
  const player = world.people[PLAYER_ID];
  if (isDone(story, DOWNFALL_BEATS.savings) || !player) return { world, story };
  return {
    world: { ...world, people: { ...world.people, [PLAYER_ID]: { ...player, bank: player.bank + lifeSavings() } } },
    story: markDone(story, DOWNFALL_BEATS.savings),
  };
}

/** The businesses in Tin Street the player owns, in a fixed order. */
export function playerBusinessesInTinStreet(world: WorldState): string[] {
  return Object.keys(world.markets)
    .filter((id) => world.markets[id].ownerId === PLAYER_ID && buildingById(world.markets[id].buildingId).townId === 'tin-street')
    .sort();
}

/** The first day the player owned a business in Tin Street, or null before then. */
export function boughtDay(story: StoryState): number | null {
  const day = story.choices[BOUGHT_DAY];
  return day === undefined ? null : Number(day);
}

/** The story, noting the first day the player owns a business in Tin Street (the Crew's clock starts then). */
export function noteBusiness(world: WorldState, story: StoryState): StoryState {
  if (story.choices[BOUGHT_DAY] !== undefined || !isDone(story, OPENING_BEATS.sold)) return story;
  if (playerBusinessesInTinStreet(world).length === 0) return story;
  return choose(story, BOUGHT_DAY, String(world.day));
}

/**
 * What the downfall does next: a scene to play, or null while it waits (for
 * the opening to finish, for the player to own a business in Tin Street,
 * for the days to pass, or for the player to be near it). Chapter 1 is over
 * once the offer has been answered.
 */
export function nextDownfallScene(world: WorldState, story: StoryState, player: DownfallContext): DownfallScene | null {
  if (story.chapter !== 1 || !isDone(story, OPENING_BEATS.sold) || isDone(story, DOWNFALL_BEATS.offered)) return null;
  const since = story.choices[BOUGHT_DAY];
  if (since === undefined || world.day < Number(since) + WRECK_AFTER_DAYS) return null;
  const marketId = playerBusinessesInTinStreet(world).find((id) => player.isNear(world.markets[id].buildingId));
  if (!marketId) return null;
  const buildingId = world.markets[marketId].buildingId;
  const { politicianId } = OPENING_CAST;

  if (!isDone(story, DOWNFALL_BEATS.wrecked)) {
    const gang = wreckingGang(world);
    if (!gang) return null;
    const crew = freeMembers(world, gang).slice(0, 3);
    return { beatId: DOWNFALL_BEATS.wrecked, buildingId, marketId, gangId: gang, actorIds: crew, lines: wreckingLines(crew, player.name) };
  }

  if (!world.people[politicianId] || !world.politicians[politicianId]) return null;
  const price = buyoutPrice(world, politicianId, marketId);
  return {
    beatId: DOWNFALL_BEATS.offered,
    buildingId,
    marketId,
    actorIds: [politicianId],
    lines: offerLines(politicianId, player.name, price),
    choice: {
      speakerId: politicianId,
      prompt: `${coins(price)}, today only. What do you say?`,
      options: [
        { id: 'sell', label: `Sell it to Voss for ${coins(price)}` },
        { id: 'keep', label: 'Keep the wreck' },
      ],
    },
  };
}

/** A line of the downfall has been said: the Crew empties the player's pockets, or wrecks the business. */
export function applyDownfallEffect(world: WorldState, story: StoryState, scene: DownfallScene, effect: StagedEffect): { world: WorldState; story: StoryState } {
  const gangId = scene.gangId ?? OPENING_CAST.gangId;
  const crew = scene.actorIds.filter((id) => world.gangs[gangId]?.memberIds.includes(id));
  if (effect === 'rob') {
    const done = gangEmptiesPockets(world, gangId, scene.marketId, crew);
    return { world: done?.world ?? world, story: markDone(story, DOWNFALL_BEATS.robbed) };
  }
  if (effect === 'wreck') {
    const done = gangWrecks(world, gangId, scene.marketId, crew);
    return { world: done?.world ?? world, story: markDone(story, DOWNFALL_BEATS.wrecked) };
  }
  return { world, story };
}

/**
 * The player answers Voss: sold, he pays and takes the business; kept, the
 * player keeps the wreck. Either way Chapter 1 ends. Returns what Voss says
 * last.
 */
export function answerOffer(world: WorldState, story: StoryState, marketId: string, answer: OfferAnswer): { world: WorldState; story: StoryState; reply: string } {
  const done = world.markets[marketId]?.ownerId === PLAYER_ID ? politicianOffers(world, OPENING_CAST.politicianId, marketId, answer) : null;
  const sold = done?.event.accepted ?? false;
  const next = nextChapter(choose(markDone(story, DOWNFALL_BEATS.offered), 'voss-offer', answer));
  const reply = sold
    ? "Splendid! A pleasure, as always. Do mind the doorway. It's mine now."
    : "Suit yourself. Rubble is a lonely business. My offer won't get any better.";
  return { world: done?.world ?? world, story: next, reply };
}

/** A gang's members who are about and out of jail. */
function freeMembers(world: WorldState, gangId: string): string[] {
  return (world.gangs[gangId]?.memberIds ?? []).filter((id) => world.people[id] && !isJailed(world.people[id]));
}

/**
 * The gang that comes for the player's business: the Tin Street Crew; or,
 * if the Crew has broken up (more jobs in town can do that), the gang with
 * the most members living in Tin Street; or failing that, the biggest gang
 * anywhere, come down the road. Null only if there's no gang with anyone
 * free at all.
 */
export function wreckingGang(world: WorldState): string | null {
  if (freeMembers(world, OPENING_CAST.gangId).length > 0) return OPENING_CAST.gangId;
  const free = Object.keys(world.gangs).sort().filter((id) => freeMembers(world, id).length > 0);
  if (free.length === 0) return null;
  const locals = (id: string) => freeMembers(world, id).filter((m) => world.people[m].townId === 'tin-street').length;
  const size = (id: string) => freeMembers(world, id).length;
  // Most members in Tin Street first, then the biggest; ties go to the first by id.
  return free.reduce((top, id) => (locals(id) > locals(top) || (locals(id) === locals(top) && size(id) > size(top)) ? id : top));
}

function coins(price: number): string {
  return `${price} coin${price === 1 ? '' : 's'}`;
}

function wreckingLines(crew: readonly string[], name: string): StagedLine[] {
  const [boss, second = boss, third = second] = crew;
  return [
    { speakerId: boss, text: `Well, well. Fresh owner, fresh paint. Welcome to Tin Street, ${name}!` },
    { speakerId: second, text: "We're the welcome committee." },
    { speakerId: boss, text: "The welcome fee's simple. Everything in your pockets. Thank you kindly.", effect: 'rob' },
    { speakerId: third, text: "And Marta set such a bad example. Can't have that catching on." },
    { speakerId: boss, text: 'Right, Crew. Redecorate.' },
    { speakerId: third, text: 'Love this bit!', effect: 'wreck' },
    { speakerId: boss, text: `Same time next week, ${name}. Bring bigger pockets.` },
  ];
}

function offerLines(politicianId: string, name: string, price: number): StagedLine[] {
  return [
    { speakerId: politicianId, text: `${name}! I came the moment I heard. Dreadful. Simply dreadful.` },
    { speakerId: politicianId, text: 'Tin Street is no place for a small business. Believe me, I own most of them.' },
    { speakerId: politicianId, text: `Here's what I'll do. I'll take the rubble off your hands. ${coins(price)}.` },
  ];
}
