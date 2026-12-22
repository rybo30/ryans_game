import { describe, expect, it } from 'vitest';
import { findPath } from '../npc/dailyLife';
import { GROUP_SPOTS, PATROLS } from './island';
import { GUESTS } from './islandLines';
import type { Direction } from '../world/direction';
import { GUARD_SIGHT, ISLAND_MIDDLE, ISLAND_PATCH, isIslandPatch, JETTY, onIsland, seenFrom, withIsland } from '../world/islandMap';
import { withHollows } from '../world/legendHollows';
import { SUBMARINE_PATCH, withSubmarine } from '../world/submarineRoom';
import { parseAsciiMap, SOLID_TILES, TILE, toAsciiMap, type TileId } from '../world/tiles';
import { TOWN_HALL_PATCH, withTownHall } from '../world/townHallRoom';
import { gateOf, RESERVE_LAYOUT, WORLD_LAYOUT, WORLD_MAP } from '../world/worldMap';

const others = withSubmarine(withHollows(withTownHall(parseAsciiMap(WORLD_MAP))));
const grid = withIsland(others, false);
type Cell = { x: number; y: number };
const key = ({ x, y }: Cell) => `${x},${y}`;
const open = ({ x, y }: Cell) => !SOLID_TILES.includes(grid[y][x]);

describe('the island', () => {
  it('lies where there was only forest, clear of every town, reserve and other hidden place', () => {
    const { at, rows } = ISLAND_PATCH;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[0].length; x++) expect(others[at.y + y][at.x + x]).toBe(TILE.TREE);
    for (const p of [...WORLD_LAYOUT, ...RESERVE_LAYOUT, { id: 'town hall', ...TOWN_HALL_PATCH }, { id: 'submarine', ...SUBMARINE_PATCH }]) {
      const apart = p.at.x >= at.x + rows[0].length || p.at.x + p.rows[0].length <= at.x || p.at.y >= at.y + rows.length || p.at.y + p.rows.length <= at.y;
      expect(apart, p.id).toBe(true);
    }
  });

  it('can be laid again, saved, and laid as a crater over the top', () => {
    expect(withIsland(grid, false)).toEqual(grid);
    expect(parseAsciiMap(toAsciiMap(grid))).toEqual(grid);
    const gone = withIsland(grid, true);
    expect(withIsland(gone, true)).toEqual(gone);
    expect(gone[ISLAND_MIDDLE.y][ISLAND_MIDDLE.x]).toBe(TILE.LAVA);
    const pool = onIsland(34, 21);
    expect(grid[pool.y][pool.x]).toBe(TILE.WATER);
    expect(gone[pool.y][pool.x]).toBe(TILE.SCORCHED);
    // Nothing of the resort is left, and nothing outside it is touched.
    gone.forEach((row, y) =>
      row.forEach((tile, x) => {
        if (!isIslandPatch({ x, y })) expect(tile).toBe(others[y][x]);
        else expect([TILE.WATER, TILE.SHALLOW, TILE.LAVA, TILE.CLIFF, TILE.SCORCHED]).toContain(tile);
      }),
    );
  });

  it('can only be left by sea, and everyone on it can be walked to', () => {
    expect(findPath(grid, JETTY, gateOf('stonefield'))).toBeFalsy();
    for (const spot of Object.values(GROUP_SPOTS).flat()) expect(findPath(grid, JETTY, spot), key(spot)).toBeTruthy();
    for (const g of GUESTS) expect(open(onIsland(...g.at)), g.name).toBe(true);
  });
});

/** A guard's patrol as they walk it: every tile, and the way they face there. */
function walked(round: readonly Cell[]): { at: Cell; facing: Direction }[] {
  return round.flatMap((from, i) => {
    let last = from;
    return findPath(grid, from, round[(i + 1) % round.length])!.filter((c) => key(c) !== key(from)).map((at) => {
      const facing: Direction = at.x > last.x ? 'right' : at.x < last.x ? 'left' : at.y > last.y ? 'down' : 'up';
      last = at;
      return { at, facing };
    });
  });
}

describe('the guards', () => {
  it('see a cone ahead of them, and nothing behind a hedge or a wall', () => {
    const field: TileId[][] = Array.from({ length: 21 }, () => Array<TileId>(21).fill(TILE.GRASS));
    const at = { x: 10, y: 10 };
    for (const [facing, dx, dy] of [['right', 1, 0], ['left', -1, 0], ['up', 0, -1], ['down', 0, 1]] as const) {
      const seen = new Set(seenFrom(field, at, facing).map(key));
      expect(seen.has(key({ x: 10 + dx * GUARD_SIGHT, y: 10 + dy * GUARD_SIGHT }))).toBe(true);
      expect(seen.has(key({ x: 10 + dx * (GUARD_SIGHT + 1), y: 10 + dy * (GUARD_SIGHT + 1) }))).toBe(false);
      expect(seen.has(key({ x: 10 - dx, y: 10 - dy }))).toBe(false);
    }
    field[10][12] = TILE.TREE;
    const seen = new Set(seenFrom(field, at, 'right').map(key));
    expect(seen.has('11,10')).toBe(true);
    for (const x of [12, 13, 14, 15]) expect(seen.has(`${x},10`)).toBe(false);
  });

  it('never see the jetty', () => {
    for (const round of Object.values(PATROLS)) for (const { at, facing } of walked(round)) expect(seenFrom(grid, at, facing).map(key)).not.toContain(key(JETTY));
  });

  it('can all be slipped past: every group can be reached without a fight, whenever the player lands', () => {
    // In steps of the time the player takes to walk a tile (90 pixels a second; a guard, 30).
    const rounds = Object.values(PATROLS).map(walked);
    const cache = new Map<string, Set<string>>();
    const watched = (t: number) =>
      rounds.map((round, g) => {
        const i = Math.floor(t / 3) % round.length;
        const id = `${g}:${i}`;
        if (!cache.has(id)) cache.set(id, new Set(seenFrom(grid, round[i].at, round[i].facing).map(key)));
        return cache.get(id)!;
      });
    for (const landed of [0, 40, 95]) {
      for (const [group, spots] of Object.entries(GROUP_SPOTS)) {
        let front = new Map([[key(JETTY), JETTY]]);
        let reached = -1;
        for (let t = landed; t < landed + 500 && reached < 0; t++) {
          const eyes = watched(t + 1);
          const next = new Map<string, Cell>();
          for (const cell of front.values()) {
            for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const to = { x: cell.x + dx, y: cell.y + dy };
              if (next.has(key(to)) || !isIslandPatch(to) || !open(to) || eyes.some((e) => e.has(key(to)))) continue;
              next.set(key(to), to);
              if (spots.some((s) => Math.max(Math.abs(s.x - to.x), Math.abs(s.y - to.y)) <= 1)) reached = t - landed;
            }
          }
          front = next;
        }
        expect(reached, `${group}, landing at ${landed}`).toBeGreaterThan(0);
        // And without a long wait: under half a minute.
        expect(reached * (16 / 90), group).toBeLessThan(30);
      }
    }
  });
});
