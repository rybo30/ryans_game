import { describe, expect, it } from 'vitest';
import { buildingArt, colosseumArt, darken, FACADE_COLOUR, ROOF_COLOURS, WINDOW_COLOUR, WRECK_COLOURS, wreckedBuildingArt } from './buildingArt';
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

describe('how a wrecked building looks', () => {
  const box = { x: 0, y: 0, width: 9, height: 5 };
  const solid = () => true;
  const S = TILE_SIZE;

  it('keeps to the building: every piece is on one of its wall tiles', () => {
    for (const r of wreckedBuildingArt(box, solid, ROOF_COLOURS.shop)) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(box.width * S);
      expect(r.y + r.height).toBeLessThanOrEqual(box.height * S);
    }
  });

  it('has a sooty roof with holes, and no whole windows: they are broken and boarded', () => {
    const rects = wreckedBuildingArt(box, solid, ROOF_COLOURS.shop);
    const colours = new Set(rects.map((r) => r.colour));
    expect(colours.has(WINDOW_COLOUR)).toBe(false);
    expect(colours.has(ROOF_COLOURS.shop)).toBe(false);
    expect(colours.has(WRECK_COLOURS.board)).toBe(true);
    expect(colours.has(WRECK_COLOURS.hole)).toBe(true);
  });

  it('looks the same every time it is drawn', () => {
    expect(wreckedBuildingArt(box, solid, ROOF_COLOURS.shop)).toEqual(wreckedBuildingArt(box, solid, ROOF_COLOURS.shop));
  });

  it('draws nothing for a building that has been destroyed', () => {
    expect(wreckedBuildingArt(box, () => false, ROOF_COLOURS.shop)).toEqual([]);
  });
});

describe("the Colosseum's arches", () => {
  const box = { x: 222, y: 482, width: 66, height: 14 };
  const door = { x: 255, y: 482 };
  const art = colosseumArt(box, door);
  it('stay inside the building, and leave the door clear', () => {
    for (const r of art) {
      expect(r.width > 0 && r.height > 0).toBe(true);
      expect(r.x >= box.x * 16 && r.x + r.width <= (box.x + box.width) * 16, JSON.stringify(r)).toBe(true);
      expect(r.y >= box.y * 16 && r.y + r.height <= (box.y + box.height) * 16, JSON.stringify(r)).toBe(true);
      const overDoor = r.x < (door.x + 1) * 16 && r.x + r.width > door.x * 16 && r.y < (door.y + 1) * 16 && r.y + r.height > door.y * 16;
      expect(overDoor).toBe(false);
    }
  });
});

describe('a tall business building (the user, 2026-12-31)', () => {
  it('shows its upper floors on its front, keeping a row of roof in its colour', () => {
    const box = { x: 0, y: 0, width: 5, height: 4 };
    const art = (floors: number) => buildingArt(box, () => true, 0x123456, { floors });
    const glass = (floors: number) => art(floors).filter((r) => r.colour === WINDOW_COLOUR).length;
    expect(art(1)).toEqual(buildingArt(box, () => true, 0x123456));
    expect(glass(3)).toBeGreaterThan(glass(1));
    expect(glass(5)).toBeGreaterThan(glass(3));
    expect(glass(99)).toBe(glass(5));
    for (let x = 0; x < 5; x++) expect(art(99).some((r) => r.x === x * 16 && r.y === 0 && r.width === 16 && r.height === 16 && r.colour === 0x123456)).toBe(true);
  });
});
