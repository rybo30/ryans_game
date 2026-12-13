import { describe, expect, it } from 'vitest';
import { blast } from './destruction';
import { GROUND_HEAL_DAYS, healDay, healGround, scarsFrom, unrememberedScars, type Scar } from './groundHealing';
import { SOLID_TILES, TILE, type TileId } from './tiles';

const G = TILE.GRASS;
const T = TILE.TREE;
const W = TILE.WALL;
const nobody = () => false;
const solid = (t: TileId) => SOLID_TILES.includes(t);

/** A 21×21 field of grass, a row of trees and a building's wall through the middle. */
function field(): TileId[][] {
  return Array.from({ length: 21 }, (_, y) => Array.from({ length: 21 }, (_, x) => (y === 10 ? T : x === 10 ? W : G)));
}

const power = { speciesId: 'dragon', level: 6, attack: 9, health: 6 };

describe('ground heals by itself', () => {
  it("remembers the ground a blast scorched, but not a building's rubble", () => {
    const { changes } = blast(field(), { x: 10, y: 10 }, power);
    const scars = scarsFrom(changes, 4);
    expect(scars.length).toBeGreaterThan(0);
    expect(scars.every((s) => s.day === 4 && (s.from === G || s.from === T))).toBe(true);
    expect(changes.some((c) => c.to === TILE.RUBBLE)).toBe(true);
    expect(scars.some((s) => s.from === W)).toBe(false);
  });

  it(`a little each day, and all of it within ${GROUND_HEAL_DAYS} days`, () => {
    const start = blast(field(), { x: 10, y: 10 }, power);
    let grid = start.grid;
    let scars = scarsFrom(start.changes, 1);
    const total = scars.length;
    const healedEachDay: number[] = [];
    for (let day = 2; day <= 1 + GROUND_HEAL_DAYS; day++) {
      const done = healGround(grid, scars, day, nobody, solid);
      healedEachDay.push(done.healed.length);
      grid = done.grid;
      scars = done.scars;
    }
    expect(scars).toEqual([]);
    expect(healedEachDay.reduce((a, b) => a + b, 0)).toBe(total);
    // Spread out: no single day heals most of it, and most days heal some.
    expect(Math.max(...healedEachDay)).toBeLessThan(total / 2);
    expect(healedEachDay.filter((n) => n > 0).length).toBeGreaterThanOrEqual(GROUND_HEAL_DAYS - 1);
    // Back as it was, rubble and all: the wall is still broken.
    const back = field();
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if (back[y][x] !== W) expect(grid[y][x]).toBe(back[y][x]);
    expect(grid[8][10]).toBe(TILE.RUBBLE);
  });

  it('nothing heals the day it burns', () => {
    const scar: Scar = { x: 3, y: 4, from: G, day: 9 };
    expect(healDay(scar)).toBeGreaterThan(9);
    expect(healDay(scar)).toBeLessThanOrEqual(9 + GROUND_HEAL_DAYS);
  });

  it('forgets a scar that was built over', () => {
    const grid = field();
    grid[2][2] = TILE.FENCE;
    const done = healGround(grid, [{ x: 2, y: 2, from: G, day: 1 }], 100, nobody, solid);
    expect(done.grid[2][2]).toBe(TILE.FENCE);
    expect(done.scars).toEqual([]);
    expect(done.healed).toEqual([]);
  });

  it("doesn't grow a tree where someone stands: it waits a day", () => {
    const grid = field();
    grid[3][3] = TILE.SCORCHED;
    const scar: Scar = { x: 3, y: 3, from: T, day: 1 };
    const blocked = healGround(grid, [scar], 100, (x, y) => x === 3 && y === 3, solid);
    expect(blocked.grid[3][3]).toBe(TILE.SCORCHED);
    expect(blocked.scars).toEqual([scar]);
    expect(healGround(blocked.grid, blocked.scars, 101, nobody, solid).grid[3][3]).toBe(T);
  });

  it('picks up scorched ground from a game saved before it healed, as the map had it', () => {
    const original = field();
    const grid = field();
    grid[1][1] = TILE.SCORCHED;
    grid[10][3] = TILE.SCORCHED;
    grid[5][10] = TILE.SCORCHED; // A wall can't be scorched; nothing to grow back there.
    const found = unrememberedScars(grid, original, [{ x: 1, y: 1, from: G, day: 2 }], 8);
    expect(found).toEqual([{ x: 3, y: 10, from: T, day: 8 }]);
  });
});
