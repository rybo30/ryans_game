import { describe, expect, it } from 'vitest';
import { MINE_LEVELS, MINE_LINKS } from './mine';
import { WORLD_MAP } from './worldMap';

const SOLID_CHARS = new Set(['T', 'C', '~', '#', 'L', 'W', 'F']);
const walkable = (x: number, y: number) => {
  const ch = WORLD_MAP[y]?.[x];
  return ch !== undefined && !SOLID_CHARS.has(ch);
};
const key = (c: { x: number; y: number }) => `${c.x},${c.y}`;
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Every tile reachable on foot from `start`, taking a stair when a player steps on one (if `useLinks`). */
function reach(start: { x: number; y: number }, useLinks: boolean): Set<string> {
  const links = new Map(useLinks ? MINE_LINKS.map((l) => [key(l.from), l.to]) : []);
  const seen = new Set<string>([key(start)]);
  const queue = [start];
  while (queue.length > 0) {
    const here = queue.shift()!;
    const next = [...STEPS.map(([dx, dy]) => ({ x: here.x + dx, y: here.y + dy })), ...(links.has(key(here)) ? [links.get(key(here))!] : [])];
    for (const cell of next) {
      if (!walkable(cell.x, cell.y) || seen.has(key(cell))) continue;
      seen.add(key(cell));
      queue.push(cell);
    }
  }
  return seen;
}

describe('the abandoned mine shafts', () => {
  const surface = MINE_LINKS[1].to;
  const deepest = MINE_LINKS[4].to; // the arrival on the deepest level from above
  const levelArrivals = [MINE_LINKS[0].to, MINE_LINKS[2].to, MINE_LINKS[4].to];

  it('have three levels, and every stair stands on a walkable path tile, with arrivals beside a stair', () => {
    expect(MINE_LEVELS).toHaveLength(3);
    const stairs = new Set(MINE_LINKS.map((l) => key(l.from)));
    for (const link of MINE_LINKS) {
      expect(walkable(link.from.x, link.from.y)).toBe(true);
      expect(walkable(link.to.x, link.to.y)).toBe(true);
      expect(stairs.has(key(link.to))).toBe(false);
    }
  });

  it('can be walked down to the deepest level from the surface, and back up', () => {
    const fromSurface = reach(surface, true);
    for (const arrival of levelArrivals) expect(fromSurface.has(key(arrival))).toBe(true);
    expect(reach(deepest, true).has(key(surface))).toBe(true);
  });

  it('each level can only be left by its stairs', () => {
    for (const level of MINE_LEVELS) {
      const inside = reach({ x: level.at.x + 4, y: level.at.y + 4 }, false);
      for (const cell of inside) {
        const [x, y] = cell.split(',').map(Number);
        expect(x >= level.at.x && x < level.at.x + 11 && y >= level.at.y && y < level.at.y + 9).toBe(true);
      }
    }
  });
});
