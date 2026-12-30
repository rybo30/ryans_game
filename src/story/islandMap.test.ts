import { describe, expect, it } from 'vitest';
import { findPath } from '../npc/dailyLife';
import { BUYERS_WALK, GROUP_SPOTS, PATROLS } from './island';
import { SECONDS_A_STEP, stepsUnseen, walked } from './sneaking.testkit';
import { GUESTS } from './islandLines';
import { AUCTION_BLOCK, COUNCIL_SEATS_KEPT, GUARD_SIGHT, isInPavilion, PEN_GAP, SEATS, ISLAND_MIDDLE, ISLAND_PATCH, isIslandPatch, JETTY, onIsland, seenFrom, withIsland } from '../world/islandMap';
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

  it('leaves nothing behind where it used to be, in a save from before it moved', () => {
    const old = others.map((row, y) => row.map((t, x) => (x >= 276 && x < 354 && y >= 42 && y < 94 ? TILE.WATER : t)));
    expect(withIsland(old, false)).toEqual(grid);
  });

  it('can be laid again, saved, and laid as a crater over the top', () => {
    expect(withIsland(grid, false)).toEqual(grid);
    expect(parseAsciiMap(toAsciiMap(grid))).toEqual(grid);
    const gone = withIsland(grid, true);
    expect(withIsland(gone, true)).toEqual(gone);
    expect(gone[ISLAND_MIDDLE.y][ISLAND_MIDDLE.x]).toBe(TILE.LAVA);
    for (const seat of SEATS) expect(gone[seat.y][seat.x]).not.toBe(TILE.DESK);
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

describe('the auction pavilion', () => {
  const shut = (cells: readonly Cell[]) => grid.map((row, y) => row.map((t, x) => (cells.some((c) => c.x === x && c.y === y) ? TILE.WALL : t)));
  it('seats a large audience, with five places kept for the Council, and an aisle to the stage', () => {
    expect(SEATS).toHaveLength(70);
    for (const seat of SEATS) expect(isInPavilion(seat) && !open(seat), key(seat)).toBe(true);
    for (const kept of COUNCIL_SEATS_KEPT) expect(SEATS.map(key)).toContain(key(kept));
    expect(findPath(grid, JETTY, AUCTION_BLOCK)).toBeTruthy();
  });
  it('has a pen with one way in, which the guard on it fills', () => {
    const [first] = GROUP_SPOTS.kitchen;
    expect(findPath(grid, JETTY, first)).toBeTruthy();
    expect(findPath(shut([PEN_GAP]), JETTY, first)).toBeNull();
    for (const spot of GROUP_SPOTS.kitchen) expect(Math.max(Math.abs(spot.x - PEN_GAP.x), Math.abs(spot.y + 1 - PEN_GAP.y)), key(spot)).toBeGreaterThan(1);
  });
  it('lets the buyer out into the garden, where they can always be crept up on from behind', () => {
    const [stageDoor] = BUYERS_WALK;
    expect(isInPavilion(stageDoor)).toBe(false);
    const out = findPath(grid, AUCTION_BLOCK, stageDoor)!;
    expect(out.length).toBeLessThan(25);
    const rounds = [...Object.values(PATROLS), BUYERS_WALK];
    for (const landed of [0, 60, 150]) {
      // From the pen to within two tiles of where they're strolling, unseen by them or anybody else.
      const walk = walked(grid, BUYERS_WALK);
      let caught = false;
      const near = (to: Cell, steps: number) => {
        const at = walk[Math.floor((landed + steps) / 3) % walk.length].at;
        return Math.max(Math.abs(at.x - to.x), Math.abs(at.y - to.y)) <= 2;
      };
      for (let steps = 10; steps <= 160 && !caught; steps += 5) {
        const target = walk[Math.floor((landed + steps) / 3) % walk.length].at;
        const took = stepsUnseen(grid, rounds, { x: PEN_GAP.x, y: PEN_GAP.y + 1 }, (to) => Math.max(Math.abs(target.x - to.x), Math.abs(target.y - to.y)) <= 1, isIslandPatch, landed);
        caught = took > 0 && took <= steps && near(target, steps);
      }
      expect(caught, `starting at ${landed}`).toBe(true);
    }
  }, 60_000);
});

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
    for (const round of Object.values(PATROLS)) for (const { at, facing } of walked(grid, round)) expect(seenFrom(grid, at, facing).map(key)).not.toContain(key(JETTY));
  });

  it('can all be slipped past: every group can be reached without a fight, whenever the player lands', () => {
    for (const landed of [0, 40, 95]) {
      for (const [group, spots] of Object.entries(GROUP_SPOTS)) {
        const steps = stepsUnseen(grid, Object.values(PATROLS), JETTY, (to) => spots.some((s) => Math.max(Math.abs(s.x - to.x), Math.abs(s.y - to.y)) <= 1), isIslandPatch, landed);
        expect(steps, `${group}, landing at ${landed}`).toBeGreaterThan(0);
        // And without a long wait: under half a minute.
        expect(steps * SECONDS_A_STEP, group).toBeLessThan(30);
      }
    }
  });
});
