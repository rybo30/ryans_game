import { describe, expect, it } from 'vitest';
import { CAVE_LINKS, CAVE_PIECE } from './caves';
import { WORLD_MAP } from './worldMap';
import { SOLID_TILES } from './tiles';

const SOLID_CHARS = new Set(['T', 'C', '~', '#', 'L', 'W', 'F']); // solid map characters (see tiles.ts)
const walkable = (x: number, y: number) => {
  const ch = WORLD_MAP[y]?.[x];
  return ch !== undefined && !SOLID_CHARS.has(ch);
};
const key = (c: { x: number; y: number }) => `${c.x},${c.y}`;
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Every walkable tile reachable from `start`, not stepping onto the tiles in `blocked`. */
function reachable(start: { x: number; y: number }, blocked: Set<string>): Set<string> {
  const seen = new Set<string>([key(start)]);
  const queue = [start];
  while (queue.length > 0) {
    const { x, y } = queue.shift()!;
    for (const [dx, dy] of NEIGHBOURS) {
      const next = { x: x + dx, y: y + dy };
      if (!walkable(next.x, next.y) || seen.has(key(next)) || blocked.has(key(next))) continue;
      seen.add(key(next));
      queue.push(next);
    }
  }
  return seen;
}

describe('the caves', () => {
  const [inward, outward] = CAVE_LINKS;
  const links = new Set(CAVE_LINKS.map((l) => key(l.from)));

  it('are on the map, and their links stand on walkable tiles', () => {
    for (const link of CAVE_LINKS) {
      expect(walkable(link.from.x, link.from.y)).toBe(true);
      expect(walkable(link.to.x, link.to.y)).toBe(true);
      expect(links.has(key(link.to))).toBe(false); // arriving doesn't take you straight back out
    }
  });

  it('the Blue Lagoon mouth is reachable from the rest of the map', () => {
    const fromOutside = reachable(outward.to, new Set());
    expect(fromOutside.size).toBeGreaterThan(10_000);
    expect(fromOutside.has(key(inward.from))).toBe(true);
  });

  it('the chamber can only be left through its exit', () => {
    const chamber = { x0: CAVE_PIECE.at.x, y0: CAVE_PIECE.at.y, x1: CAVE_PIECE.at.x + CAVE_PIECE.rows[0].length, y1: CAVE_PIECE.at.y + CAVE_PIECE.rows.length };
    const inside = reachable(inward.to, new Set([key(outward.from)]));
    for (const cell of inside) {
      const [x, y] = cell.split(',').map(Number);
      expect(x >= chamber.x0 && x < chamber.x1 && y >= chamber.y0 && y < chamber.y1).toBe(true);
    }
    expect(inside.size).toBeGreaterThan(30);
  });

  it('the cave piece is made of known solid rock, floor, boulders and the exit path only', () => {
    const allowed = new Set(['C', 'q', '=']);
    for (const row of CAVE_PIECE.rows) for (const ch of row) expect(allowed.has(ch)).toBe(true);
    expect(SOLID_TILES.length).toBeGreaterThan(0);
  });
});
