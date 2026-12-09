import { describe, expect, it } from 'vitest';
import { LEDGES, LEVEL_LINKS, LEVEL_PIECES } from './levels';
import { WORLD_MAP } from './worldMap';

const SOLID_CHARS = new Set(['T', 'C', '~', '#', 'L', 'W', 'F']);
const walkable = (x: number, y: number) => {
  const ch = WORLD_MAP[y]?.[x];
  return ch !== undefined && !SOLID_CHARS.has(ch);
};
const key = (c: { x: number; y: number }) => `${c.x},${c.y}`;
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Every tile reachable from `start` on foot, taking a stair when a player steps on one. `useLinks` false: no stairs. */
function reach(start: { x: number; y: number }, useLinks: boolean): Set<string> {
  const links = new Map(useLinks ? LEVEL_LINKS.map((l) => [key(l.from), l.to]) : []);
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

describe('the volcano climb', () => {
  const foot = LEVEL_LINKS[0].from; // the foot stair
  const lower = LEVEL_LINKS[0].to;
  const upper = LEVEL_LINKS[2].to;

  it('its stairs stand on walkable path tiles, and their arrivals on walkable ground that is not a stair', () => {
    const stairs = new Set(LEVEL_LINKS.map((l) => key(l.from)));
    for (const link of LEVEL_LINKS) {
      expect(walkable(link.from.x, link.from.y)).toBe(true);
      expect(walkable(link.to.x, link.to.y)).toBe(true);
      expect(stairs.has(key(link.to))).toBe(false);
    }
  });

  it('can be climbed from the foot to the upper ledge, and back down', () => {
    const fromFoot = reach(foot, true);
    expect(fromFoot.has(key(lower))).toBe(true);
    expect(fromFoot.has(key(upper))).toBe(true);
    expect(reach(upper, true).has(key(foot))).toBe(true);
  });

  it('each ledge can only be left by its stairs', () => {
    for (const ledge of LEDGES) {
      const arrival = { x: ledge.at.x + 2, y: ledge.at.y + 5 };
      const inside = reach(arrival, false);
      for (const cell of inside) {
        const [x, y] = cell.split(',').map(Number);
        expect(x >= ledge.at.x && x < ledge.at.x + ledge.width && y >= ledge.at.y && y < ledge.at.y + ledge.height).toBe(true);
      }
    }
  });

  it('the ledges are map pieces, so they are on the world map', () => {
    for (const piece of LEVEL_PIECES) expect(WORLD_MAP[piece.at.y + 4][piece.at.x + 1]).toBe(piece.rows[4][1]);
  });
});
