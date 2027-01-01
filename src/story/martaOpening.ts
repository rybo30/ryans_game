/**
 * Chapter 1's opening (docs/STORYLINE.md): after the player takes one of
 * Marta's eggs, they watch the Tin Street Crew wreck her shop when she
 * won't pay, then Councillor Voss stroll over and buy the rubble for
 * pennies. Marta takes it, and ends up sleeping in the doorway.
 *
 * Two staged scenes, one after the other. Each says who takes part and
 * what they say; at its key line the world really changes, through the
 * same actions the daily rules use (simulation/directedActions.ts). The
 * story only decides when it happens and Marta's answer.
 */

import { buyoutPrice, gangWrecks, politicianOffers } from '../simulation/directedActions';
import { isJailed } from '../simulation/justiceSimulation';
import type { WorldState } from '../simulation/world';
import { isDone, markDone, type StoryState } from './storyState';

/** The cast and the shop, as the Tin Street story seed names them (simulation/storySeeds.ts). */
export const OPENING_CAST = { shopId: 'marta-shop', ownerId: 'marta', gangId: 'tin-street-crew', politicianId: 'councillor-voss' } as const;

/** The opening's beats, in order. */
export const OPENING_BEATS = { wrecked: 'marta-shop-wrecked', sold: 'marta-shop-sold' } as const;

/** What happens in the world as a line is said. */
export type StagedEffect = 'wreck' | 'sell' | 'rob' | 'take-everything' | 'roar' | 'demolish' | 'gather' | 'unmask' | 'greys-gone';

export interface StagedLine {
  speakerId: string;
  text: string;
  effect?: StagedEffect;
}

/** A little scene played on the street: who gathers at which building, and what they say. */
export interface StagedScene {
  beatId: string;
  buildingId: string;
  /** Everyone taking part, the one already there (if any) first. */
  actorIds: string[];
  lines: StagedLine[];
}

/** What the scene knows about the player. */
export interface PlayerContext {
  /** The player has a creature (they've taken one of Marta's eggs). */
  hasCreature: boolean;
  /** The player is near enough Marta's shop to watch. */
  nearShop: boolean;
}

/**
 * What the opening does next: a scene to play, `'skip'` when it can never
 * play as written (Marta no longer runs the shop, say, in an older game),
 * or null when it's waiting (for the egg, or for the player to be nearby).
 */
export function nextOpeningScene(world: WorldState, story: StoryState, player: PlayerContext): StagedScene | 'skip' | null {
  if (isDone(story, OPENING_BEATS.sold)) return null;
  const { shopId, ownerId, gangId, politicianId } = OPENING_CAST;
  const shop = world.markets[shopId];
  if (!shop || shop.ownerId !== ownerId || !world.people[ownerId]) return 'skip';
  if (!player.hasCreature || !player.nearShop) return null;

  if (!isDone(story, OPENING_BEATS.wrecked)) {
    if (shop.wrecked) return 'skip';
    const crew = (world.gangs[gangId]?.memberIds ?? []).filter((id) => world.people[id] && !isJailed(world.people[id])).slice(0, 3);
    if (crew.length === 0) return 'skip';
    return { beatId: OPENING_BEATS.wrecked, buildingId: shop.buildingId, actorIds: [ownerId, ...crew], lines: wreckingLines(ownerId, crew, firstName(world, crew[0])) };
  }

  if (!world.people[politicianId] || !world.politicians[politicianId]) return 'skip';
  const price = buyoutPrice(world, politicianId, shopId);
  if (price <= 0) return 'skip';
  return { beatId: OPENING_BEATS.sold, buildingId: shop.buildingId, actorIds: [ownerId, politicianId], lines: buyoutLines(ownerId, politicianId, price) };
}

/** The opening, moved past a scene that can't play: both beats are marked done, so the story goes on. */
export function skipOpening(story: StoryState): StoryState {
  return markDone(markDone(story, OPENING_BEATS.wrecked), OPENING_BEATS.sold);
}

/**
 * A scene's line has been said: the world changes as it says, and the
 * story notes the beat. If the change can't happen any more (things moved
 * on mid-scene), the story notes it all the same and the world is left as is.
 */
export function applyEffect(world: WorldState, story: StoryState, scene: StagedScene, effect: StagedEffect): { world: WorldState; story: StoryState } {
  const { shopId, gangId, politicianId } = OPENING_CAST;
  if (effect === 'wreck') {
    const crew = scene.actorIds.filter((id) => world.gangs[gangId]?.memberIds.includes(id));
    const done = gangWrecks(world, gangId, shopId, crew);
    return { world: done?.world ?? world, story: markDone(story, OPENING_BEATS.wrecked) };
  }
  const done = politicianOffers(world, politicianId, shopId, 'sell');
  return { world: done?.world ?? world, story: markDone(story, OPENING_BEATS.sold) };
}

/** Someone's first name, as their friends would say it. */
function firstName(world: WorldState, personId: string): string {
  return world.people[personId].name.split(' ')[0];
}

function wreckingLines(ownerId: string, crew: readonly string[], bossName: string): StagedLine[] {
  const [boss, second = boss, third = second] = crew;
  return [
    { speakerId: boss, text: "Morning, Marta! Collection day. The Crew's cut, if you please." },
    { speakerId: ownerId, text: `Not one more coin, ${bossName}. Not today. Not ever.` },
    { speakerId: second, text: "Ooh. She said 'ever'." },
    { speakerId: boss, text: 'Wrong answer. Right, Crew. Redecorate.' },
    { speakerId: third, text: 'With pleasure!', effect: 'wreck' },
    { speakerId: boss, text: "Same time next week! Oh, wait. You won't be open." },
    { speakerId: ownerId, text: 'My shop... All those years behind that counter.' },
  ];
}

function buyoutLines(ownerId: string, politicianId: string, price: number): StagedLine[] {
  const coins = `${price} coin${price === 1 ? '' : 's'}`;
  return [
    { speakerId: politicianId, text: 'Marta! I came the moment I heard. Dreadful. Simply dreadful.' },
    { speakerId: ownerId, text: 'Councillor Voss. You got here fast.' },
    { speakerId: politicianId, text: "I'm a public servant. Now, rubble doesn't sell itself." },
    { speakerId: politicianId, text: `I'll take it off your hands. ${coins}. Today only.` },
    { speakerId: ownerId, text: `${coins}?! The flat upstairs is worth more than that!` },
    { speakerId: politicianId, text: 'The flat upstairs is currently downstairs, Marta.' },
    { speakerId: ownerId, text: '...Fine. Take it. Take all of it.', effect: 'sell' },
    { speakerId: politicianId, text: "Pleasure doing business. Mind the doorway on your way out. It's mine now." },
  ];
}
