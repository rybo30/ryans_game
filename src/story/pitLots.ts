/**
 * Chapter 9: the Council freezes the player's businesses and puts them up
 * at the fighting pits (the user, 2026-12-29; the businesses themselves are
 * simulation/frozenAssets.ts). At each pit one of the Council's champions
 * stands for the lot, tougher each time, with the town betting on it. Won
 * or lost, each lot is fought for once. The Presidential building stays
 * shut until they all have been.
 */

import type { Creature } from '../creatures/creature';
import type { Objective } from './rockBottom';
import { CHAPTER_9_BEATS, isManhunt } from './manhunt';
import { CHAMPIONS, type Champion } from './pitLotsLines';
import { isDone, markDone, type StoryState } from './storyState';
import { lotsLeft, type Lot } from '../simulation/frozenAssets';
import type { WorldState } from '../simulation/world';

const FROZEN_BEAT = 'ch9-frozen';
const LOT_BEAT = 'ch9-lot:';

/**
 * The level of each champion's creatures beside the average of the player's best four. Legendaries are worth far more
 * than their level, so it takes this much to trouble them (measured in pitLots.test.ts). The last one's lower number
 * goes with the best team, so they're still the hardest.
 */
export const CHAMPION_STRENGTH = [1.3, 1.45, 1.5, 1.5, 1.4] as const;

/** Whether the Council's freeze is still to come: once, right after the getaway. */
export const isFreezeDue = (story: StoryState) => isManhunt(story) && !isDone(story, FROZEN_BEAT);
export const froze = (story: StoryState) => markDone(story, FROZEN_BEAT);
/** Whether the player's businesses have been frozen, and the Council hasn't been faced yet. */
export const isSaleOn = (story: StoryState) => story.chapter === 9 && isManhunt(story) && isDone(story, FROZEN_BEAT) && !isDone(story, CHAPTER_9_BEATS.council);

/** The lots still to be fought for. */
export const lotsOpen = (world: WorldState, story: StoryState): Lot[] => (isSaleOn(story) ? lotsLeft(world) : []);

/** The champion for the next lot, whichever it is. */
export function nextChampion(story: StoryState): { champion: Champion; strength: number } {
  const fought = story.done.filter((d) => d.startsWith(LOT_BEAT)).length;
  const i = Math.min(fought, CHAMPIONS.length - 1);
  return { champion: CHAMPIONS[i], strength: CHAMPION_STRENGTH[i] };
}
export const foughtFor = (story: StoryState, townId: string) => markDone(story, `${LOT_BEAT}${townId}`);

/** However weak the rest of the player's team, each of their best four counts for at least this much of the strongest. */
const LEAST_COUNTED = 0.85;

/** The champion's creatures, measured against the player's best four (so bringing one giant and three babies fools nobody). */
export function championTeam(story: StoryState, party: readonly Creature[]): Creature[] {
  const { champion, strength } = nextChampion(story);
  const level = levelAgainst(party, strength);
  return champion.team.map((speciesId) => ({ speciesId, level, attack: level, health: level }));
}

/** The level that's this many times the average of the player's best four. */
export function levelAgainst(party: readonly Creature[], strength: number): number {
  const levels = party.map((c) => c.level).sort((a, b) => b - a);
  const strongest = levels[0] ?? 1;
  const best = [0, 1, 2, 3].map((i) => Math.max(levels[i] ?? 0, strongest * LEAST_COUNTED));
  return Math.max(3, Math.round((best.reduce((sum, n) => sum + n, 0) / best.length) * strength));
}

export function lotsObjective(world: WorldState, story: StoryState): Objective | null {
  const lots = lotsOpen(world, story);
  if (lots.length === 0) return null;
  const count = lots.reduce((sum, l) => sum + l.marketIds.length, 0);
  return {
    text: `Goal: fight for your ${count} frozen ${count === 1 ? 'business' : 'businesses'} at the pits (${lots.length} to go). Lose a fight, and that lot is gone for good.`,
    targets: lots.map((l) => ({ buildingId: world.markets[l.pitId].buildingId })),
  };
}
