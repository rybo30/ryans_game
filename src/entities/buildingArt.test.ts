import { describe, expect, it } from 'vitest';
import { buildingArt, darken, FACADE_COLOUR, ROOF_COLOURS, WINDOW_COLOUR } from './buildingArt';
import { TILE_SIZE } from '../world/tiles';

const S = TILE_SIZE;
const allWalls = () => true;

describe('how a business building looks', () => {
  it('gives a plain shop a grey roof, a luxury store a gold one and a builder firm navy', () => {
    expect(ROOF_COLOURS.shop).toBe(0x9e9e9e);
    expect(ROOF_COLOURS.luxury).toBe(0xd4af37);
    expect(ROOF_COLOURS.builder).toBe(0x1a237e);
  });

  it('covers the walls above the front row with the roof, and puts windows along the front', () => {
    // A 3 wide, 2 tall building: one row of roof, then a front row.
    const rects = buildingArt({ x: 0, y: 0, width: 3, height: 2 }, allWalls, ROOF_COLOURS.luxury);
    const roof = rects.filter((r) => r.colour === ROOF_COLOURS.luxury);
    const front = rects.filter((r) => r.colour === FACADE_COLOUR);
    const windows = rects.filter((r) => r.colour === WINDOW_COLOUR);
    expect(roof).toHaveLength(3);
    expect(front).toHaveLength(3);
    // Windows every third tile, starting one in: only the middle of the front gets one.
    expect(windows).toHaveLength(1);
    expect(windows[0].x).toBe(1 * S + 5);
    // The roof sits on the first row, in pixels.
    expect(Math.min(...roof.map((r) => r.y))).toBe(0);
  });

  it('makes the roof one solid shape: whole tiles, with only the outside edge drawn darker', () => {
    const rects = buildingArt({ x: 0, y: 0, width: 3, height: 2 }, allWalls, ROOF_COLOURS.luxury);
    const roof = rects.filter((r) => r.colour === ROOF_COLOURS.luxury);
    // Every roof tile is a whole tile, so neighbours meet with no brick between them.
    for (const r of roof) expect(r.width).toBe(S);
    // Outline: the top, both ends, and the edge against the front row (8 in all for this shape).
    const outline = rects.filter((r) => r.colour === darken(ROOF_COLOURS.luxury, 0.35));
    expect(outline).toHaveLength(8);
  });

  it('leaves out tiles that are not wall, such as the door', () => {
    const doorAt = (x: number, y: number) => !(x === 1 && y === 1);
    const rects = buildingArt({ x: 0, y: 0, width: 3, height: 2 }, doorAt, ROOF_COLOURS.shop);
    expect(rects.filter((r) => r.colour === FACADE_COLOUR)).toHaveLength(2);
  });

  it('draws nothing once the building is wrecked into rubble', () => {
    expect(buildingArt({ x: 0, y: 0, width: 3, height: 2 }, () => false, ROOF_COLOURS.shop)).toEqual([]);
  });
});
