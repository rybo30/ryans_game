/**
 * The Blue Lagoon's guardian (the user, 2026-12-20): a giant level 75
 * Sharky blocking the Lagoon's way out to Stonegate, so the early story
 * can't be skipped by walking through the reserve. The player can still
 * go in and catch creatures from the Tin Street side.
 *
 * It is a real creature to fight, and it can be won over with food, but
 * only 1 time in 100, whatever the food and however hurt it is. Caught,
 * it joins the player at level 75 and the way is open (though the roads
 * beyond stay closed until Chapter 4 ends: see roadblocks.ts). Beaten, it
 * shakes it off and keeps blocking. When Chapter 4 ends it leaves, along
 * with every roadblock, and the whole map is open.
 *
 * Like the road trainers, it's a story character, not part of the world's
 * simulation: wild creatures aren't simulated.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { findPath } from '../npc/dailyLife';
import { RESERVES } from '../world/reserves';
import { SOLID_TILES, type TileId } from '../world/tiles';
import { gateOf } from '../world/worldMap';
import { choose, isDone, markDone, type StoryState } from './storyState';

/** The guardian (the user's choice of creature, level and catch chance). */
export const GUARDIAN = { speciesId: 'sharky', level: 75, catchPercent: 1 } as const;

/** The reserve it guards, and the town on the far side. */
const LAGOON_ID = 'reserve-blue-lagoon';
const FAR_TOWN = 'stonegate';

/** The story's record of the day the player caught the guardian. */
const CAUGHT = 'lagoon-guardian-caught';
/** The beat that sends the guardian off for good, for a later chapter. */
export const LAGOON_OPENED = 'lagoon-opened';

/** The chapter whose start opens the whole map (the user, 2026-12-22: once Chapter 4 ends, every barrier goes). */
export const MAP_OPENS_IN_CHAPTER = 5;

/** Whether the whole map is open: Chapter 4 is over (or the story has opened the Lagoon). */
export function isMapOpen(story: StoryState): boolean {
  return story.chapter >= MAP_OPENS_IN_CHAPTER || isDone(story, LAGOON_OPENED);
}

/** Whether the guardian still blocks the way: not caught, and the map isn't open yet. */
export function guardianStands(story: StoryState): boolean {
  return story.choices[CAUGHT] === undefined && !isMapOpen(story);
}

/** The story once the player has caught the guardian. */
export function caughtGuardian(story: StoryState, day: number): StoryState {
  return choose(story, CAUGHT, String(day));
}

/** The story once a chapter opens the Lagoon (the guardian leaves; not used by any chapter yet). */
export function openLagoon(story: StoryState): StoryState {
  return markDone(story, LAGOON_OPENED);
}

/** A fresh, full-health guardian to battle. */
export function guardianCreature(): Creature {
  const base = createCreature(getSpecies(GUARDIAN.speciesId));
  return { ...base, level: GUARDIAN.level, attack: GUARDIAN.level, health: GUARDIAN.level, catchPercent: GUARDIAN.catchPercent };
}

/** The guardian, as it joins the player: just a creature, without its fixed catch chance. */
export function asCaught(guardian: Creature): Creature {
  const { catchPercent: _gone, ...creature } = guardian;
  return creature;
}

type Cell = { x: number; y: number };

/**
 * The tiles the guardian fills: right outside the Lagoon on the way to
 * Stonegate, every open tile across the way there (the gap between the
 * trees), so nobody can slip past. Found from the map, so it follows the
 * Lagoon if the map changes. Empty if there's no way through at all.
 */
export function guardianTiles(grid: readonly (readonly TileId[])[]): Cell[] {
  const lagoon = RESERVES.find((r) => r.id === LAGOON_ID);
  if (!lagoon) return [];
  const inside = (c: Cell) => c.x >= lagoon.at.x && c.x < lagoon.at.x + lagoon.width && c.y >= lagoon.at.y && c.y < lagoon.at.y + lagoon.height;
  const open = (c: Cell) => {
    const tile = grid[c.y]?.[c.x];
    return tile !== undefined && !SOLID_TILES.includes(tile);
  };
  // From the Lagoon's middle-most open tile to Stonegate's road: the first step out of the Lagoon is the way out.
  const middle = { x: lagoon.at.x + Math.floor(lagoon.width / 2), y: lagoon.at.y + Math.floor(lagoon.height / 2) };
  let start: Cell | null = null;
  for (let r = 0; r < lagoon.width && !start; r++) {
    for (let dy = -r; dy <= r && !start; dy++) {
      for (let dx = -r; dx <= r && !start; dx++) {
        const c = { x: middle.x + dx, y: middle.y + dy };
        if (inside(c) && open(c)) start = c;
      }
    }
  }
  if (!start) return [];
  const route = findPath(grid, start, gateOf(FAR_TOWN));
  if (!route) return [];
  const index = route.findIndex((c) => !inside(c));
  if (index < 0) return [];
  const out = route[index];
  const before = index > 0 ? route[index - 1] : start;
  // Across the way: up and down if the way runs sideways, left and right if it runs up or down.
  const across = out.x !== before.x ? { x: 0, y: 1 } : { x: 1, y: 0 };
  const tiles = [out];
  for (const sign of [-1, 1]) {
    for (let step = 1; ; step++) {
      const c = { x: out.x + across.x * step * sign, y: out.y + across.y * step * sign };
      if (!open(c) || inside(c)) break;
      tiles.push(c);
    }
  }
  return tiles.sort((a, b) => a.y - b.y || a.x - b.x);
}
