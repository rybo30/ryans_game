/**
 * Police roadblocks (the user, 2026-12-22): the story keeps the player to
 * a few towns until they've earned the rest of the map.
 *
 * - **The three towns.** Until Chapter 4 ends, only Tin Street, Crestview
 *   and Millwick are open (`OPEN_TOWNS`). Every other town a road (or a
 *   reserve, or a cave) from them leads to has a roadblock in its gate,
 *   which keeps the player out. They can buy, build and stand for election
 *   in the open towns.
 * - **Crestview, after the pit.** From the player's first pit win in
 *   Crestview until the rival's betrayal, Crestview's own gates are
 *   blocked, keeping the player in: the betrayal happens in Crestview, and
 *   it must be seen.
 * - **The whole map.** When Chapter 4 ends, every roadblock comes down and
 *   the Lagoon's level 75 guardian leaves too (see lagoonGuardian.ts).
 *
 * A roadblock stops the player from one side only (`keeps`), so a player
 * already past one (an older save) is never shut in: they can always walk
 * back towards the open towns. Roadblocks are story things, not part of the
 * simulation: townsfolk walk through them.
 */

import { CAVE_LINKS } from '../world/caves';
import type { Gate, Side } from '../world/gates';
import { LEVEL_LINKS } from '../world/levels';
import { MINE_LINKS } from '../world/mine';
import { SOLID_TILES, type TileId } from '../world/tiles';
import { inTown, TOWNS } from '../world/worldMap';
import { isMapOpen } from './lagoonGuardian';
import { ROCK_BOTTOM_BEATS } from './rockBottom';
import { isDone, type StoryState } from './storyState';

/** The towns open until Chapter 4 ends. */
export const OPEN_TOWNS: readonly string[] = ['tin-street', 'crestview', 'millwick'];

/** The town kept closed to the player until the betrayal, after their first pit win there. */
const BETRAYAL_TOWN = 'crestview';

type Cell = { x: number; y: number };

export interface Roadblock {
  /** Unique: the town and the side of its gate. */
  id: string;
  townId: string;
  side: Side;
  /** The gate's two tiles, in world tiles. */
  tiles: Cell[];
  /** Which way it stops the player: 'out' keeps them out of the town, 'in' keeps them in it. */
  keeps: 'out' | 'in';
  /** What the officer says when the player walks into it. */
  says: string;
}

/** The two tiles of a town's gate, in world tiles. */
export function gateTiles(townId: string, gate: Gate): Cell[] {
  const along = gate.side === 'north' || gate.side === 'south' ? { x: 1, y: 0 } : { x: 0, y: 1 };
  return [inTown(townId, gate.x, gate.y), inTown(townId, gate.x + along.x, gate.y + along.y)];
}

const CLOSED_LINE = "Road's closed. Council orders. No, I can't tell you why. Yes, it's a lovely day for it.";
const BETRAYAL_LINE = 'Nobody leaves Crestview right now. Some local business owners have made a complaint. Wait here, please.';

/**
 * The roadblocks that keep the player to the open towns: the gate of every
 * other town that can be walked to from them without passing through
 * another town (along roads, through reserves, down caves). Worked out
 * from the map, so it follows the map if it changes. Slow-ish (it walks the
 * map once): work it out once and keep it.
 */
export function closedTownRoadblocks(grid: readonly (readonly TileId[])[], openTowns: readonly string[] = OPEN_TOWNS): Roadblock[] {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  // Which town each tile belongs to (-1 for none), by index into `towns`.
  const towns = Object.keys(TOWNS);
  const townAt = new Int32Array(width * height).fill(-1);
  towns.forEach((id, index) => {
    const town = TOWNS[id];
    const corner = inTown(id, 0, 0);
    for (let y = 0; y < town.rows.length; y++) {
      for (let x = 0; x < town.rows[0].length; x++) {
        const at = (corner.y + y) * width + corner.x + x;
        if (corner.x + x < width && corner.y + y < height) townAt[at] = index;
      }
    }
  });
  const open = (c: Cell) => {
    const tile = grid[c.y]?.[c.x];
    return tile !== undefined && !SOLID_TILES.includes(tile);
  };
  const links = new Map<string, Cell[]>();
  for (const link of [...CAVE_LINKS, ...LEVEL_LINKS, ...MINE_LINKS]) {
    const key = `${link.from.x},${link.from.y}`;
    links.set(key, [...(links.get(key) ?? []), link.to]);
  }
  // Walk out from the open towns' gates, never into a town; note every closed-town tile it reaches.
  const openIndex = new Set(openTowns.map((id) => towns.indexOf(id)));
  const seen = new Uint8Array(width * height);
  const queue: Cell[] = [];
  for (const id of openTowns) {
    for (const gate of TOWNS[id]?.gates ?? []) {
      for (const tile of gateTiles(id, gate)) {
        seen[tile.y * width + tile.x] = 1;
        queue.push(tile);
      }
    }
  }
  const reached = new Set<string>();
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const steps = [
      ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: cell.x + dx, y: cell.y + dy })),
      ...(links.get(`${cell.x},${cell.y}`) ?? []),
    ];
    for (const next of steps) {
      if (next.x < 0 || next.y < 0 || next.x >= width || next.y >= height) continue;
      const at = next.y * width + next.x;
      if (seen[at] || !open(next)) continue;
      seen[at] = 1;
      const town = townAt[at];
      if (town >= 0) {
        if (!openIndex.has(town)) reached.add(`${towns[town]}|${next.x},${next.y}`);
        continue;
      }
      queue.push(next);
    }
  }
  // Each closed town's gate that was reached gets a roadblock.
  const blocks: Roadblock[] = [];
  for (const id of towns) {
    if (openIndex.has(towns.indexOf(id))) continue;
    for (const gate of TOWNS[id].gates) {
      const tiles = gateTiles(id, gate);
      if (!tiles.some((t) => reached.has(`${id}|${t.x},${t.y}`))) continue;
      blocks.push({ id: `${id}:${gate.side}`, townId: id, side: gate.side, tiles, keeps: 'out', says: CLOSED_LINE });
    }
  }
  return blocks;
}

/** Crestview's gates, keeping the player in until the betrayal. */
export function betrayalRoadblocks(): Roadblock[] {
  return (TOWNS[BETRAYAL_TOWN]?.gates ?? []).map((gate) => ({
    id: `${BETRAYAL_TOWN}:${gate.side}:in`,
    townId: BETRAYAL_TOWN,
    side: gate.side,
    tiles: gateTiles(BETRAYAL_TOWN, gate),
    keeps: 'in' as const,
    says: BETRAYAL_LINE,
  }));
}

/** Whether Crestview is shut in: after the player's first pit win there, until the betrayal. */
export function crestviewShut(story: StoryState): boolean {
  return story.chapter === 2 && isDone(story, ROCK_BOTTOM_BEATS.firstWin) && !isDone(story, ROCK_BOTTOM_BEATS.betrayal);
}

/** The roadblocks standing now, given the closed towns' roadblocks (`closedTownRoadblocks`, worked out once). */
export function roadblocksStanding(story: StoryState, closedTowns: readonly Roadblock[]): Roadblock[] {
  return [...(isMapOpen(story) ? [] : closedTowns), ...(crestviewShut(story) ? betrayalRoadblocks() : [])];
}
