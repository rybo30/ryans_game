/**
 * Police roadblocks (the user, 2026-12-22): the story keeps the player to
 * a few towns until they've earned the rest of the map.
 *
 * - **The three towns.** Until Chapter 4 ends, only Tin Street, Crestview
 *   and Millwick are open (`OPEN_TOWNS`). Every other town a road (or a
 *   reserve, or a cave) from them leads to has a roadblock in its gate,
 *   which keeps the player out. They can buy, build and stand for election
 *   in the open towns.
 * - **One town at a time** (the user, 2026-12-23). Crestview opens when
 *   Chapter 1 ends and Millwick when Chapter 2 does (`TOWN_OPENS_IN`);
 *   before then their gates are closed like any other town's.
 * - **No leaving early.** Tin Street's gates are shut in Chapter 1,
 *   Crestview's east gate in Chapter 2 (until the owners have robbed the
 *   player: the pit is right beside that gate, so they'd walk out of town
 *   before the robbery could start), and Millwick's roads onward in
 *   Chapters 3 and 4 (`shutGates`).
 * - **A road once open stays open** (the user, 2026-12-24). No roadblock
 *   between the three open towns ever comes back: from Chapter 2 the player
 *   goes freely between Tin Street and Crestview, and from Chapter 3
 *   Millwick too. Nothing shuts behind them when they reach a town.
 * - **No blasting out.** While any of this stands, creatures' powers can't
 *   break the trees round a town (`edgesHold`), or the player could walk
 *   out beside the barrier.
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

/** The open towns the player hasn't been let into from the start, and the chapter that lets them in. */
export const TOWN_OPENS_IN: Readonly<Record<string, number>> = { crestview: 2, millwick: 3 };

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
  /** The chapter it comes down in, if that's before the whole map opens. */
  opensIn?: number;
}

/** The two tiles of a town's gate, in world tiles. */
export function gateTiles(townId: string, gate: Gate): Cell[] {
  const along = gate.side === 'north' || gate.side === 'south' ? { x: 1, y: 0 } : { x: 0, y: 1 };
  return [inTown(townId, gate.x, gate.y), inTown(townId, gate.x + along.x, gate.y + along.y)];
}

const CLOSED_LINE = "Road's closed. Council orders. No, I can't tell you why. Yes, it's a lovely day for it.";
const TIN_STREET_LINE = "Nobody leaves Tin Street today. You've got savings and there's an empty shop. The Council calls that an opportunity.";
const CRESTVIEW_LINE = "Road east's closed. You've only just got here. Make a name for yourself in Crestview first. Everyone regrets it eventually.";
const CRESTVIEW_WALK_LINE = "Road east's closed. Take a walk round town instead, over on the west side. Nobody's waiting for you there. Why would I say that?";
const MILLWICK_GANG_LINE = "Road's closed while there's a gang about. You can go back to Crestview if you must. Nobody ever wants to.";
const MILLWICK_LINE = "Only people who matter go past Millwick. Win a council seat and own three places, and I'll lift the barrier myself. And salute.";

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

/**
 * The roadblocks that keep the player out of Crestview and Millwick until
 * the chapter that opens each: the gates that can be walked to from the
 * towns already open. (Only those gates: anyone already past one, in an
 * older save, can still walk back through the town.) Like
 * `closedTownRoadblocks`, work it out once.
 */
export function laterTownRoadblocks(grid: readonly (readonly TileId[])[]): Roadblock[] {
  return Object.entries(TOWN_OPENS_IN).flatMap(([townId, opensIn]) => {
    const openBefore = OPEN_TOWNS.filter((id) => (TOWN_OPENS_IN[id] ?? 1) < opensIn);
    return closedTownRoadblocks(grid, openBefore)
      .filter((block) => block.townId === townId)
      .map((block) => ({ ...block, opensIn }));
  });
}

/** The town the story keeps the player in now, which of its gates stay open, and what its officers say. Null once the map is open. */
function shutTown(story: StoryState): { townId: string; says: string; openSides: readonly Side[] } | null {
  if (isMapOpen(story)) return null;
  switch (story.chapter) {
    case 1:
      return { townId: 'tin-street', says: TIN_STREET_LINE, openSides: [] };
    case 2:
      return { townId: 'crestview', says: isDone(story, ROCK_BOTTOM_BEATS.rival) ? CRESTVIEW_WALK_LINE : CRESTVIEW_LINE, openSides: ['south'] };
    case 3:
      return { townId: 'millwick', says: MILLWICK_GANG_LINE, openSides: ['west'] };
    case 4:
      return { townId: 'millwick', says: MILLWICK_LINE, openSides: ['west'] };
    default:
      return null;
  }
}

/** The gates shut to keep the player in the chapter's town, while they're inside it (`townHere`: the town they're in, or null). */
export function shutGates(story: StoryState, townHere: string | null): Roadblock[] {
  const shut = shutTown(story);
  if (!shut || shut.townId !== townHere) return [];
  return TOWNS[shut.townId].gates
    .filter((gate) => !shut.openSides.includes(gate.side))
    .map((gate) => ({
      id: `${shut.townId}:${gate.side}:in`,
      townId: shut.townId,
      side: gate.side,
      tiles: gateTiles(shut.townId, gate),
      keeps: 'in' as const,
      says: shut.says,
    }));
}

/**
 * The roadblocks standing now: `closed` are the ones that keep the player
 * out of towns (`closedTownRoadblocks` and `laterTownRoadblocks`, worked
 * out once), and the gates shut behind them join those while they're in
 * the chapter's town.
 */
export function roadblocksStanding(story: StoryState, closed: readonly Roadblock[], townHere: string | null = null): Roadblock[] {
  if (isMapOpen(story)) return [];
  return [...closed.filter((b) => b.opensIn === undefined || story.chapter < b.opensIn), ...shutGates(story, townHere)];
}

/** Whether the trees round every town stand up to creatures' powers: while the story still has roads closed. */
export function edgesHold(story: StoryState): boolean {
  return !isMapOpen(story);
}

/** Whether a world tile is in the outer edge of a town (its ring of trees and gates). */
export function onTownEdge(tile: Cell): boolean {
  return Object.keys(TOWNS).some((id) => {
    const corner = inTown(id, 0, 0);
    const x = tile.x - corner.x;
    const y = tile.y - corner.y;
    const width = TOWNS[id].rows[0].length;
    const height = TOWNS[id].rows.length;
    return x >= 0 && y >= 0 && x < width && y < height && (x === 0 || y === 0 || x === width - 1 || y === height - 1);
  });
}
