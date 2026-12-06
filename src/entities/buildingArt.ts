/**
 * How a business building looks from above (graphics, phase E, started
 * 2026-12-06): a roof over its walls in a colour for what it does, and a
 * front row of windows along its bottom edge. Homes keep their brick. The
 * geometry is pure: it turns a building's wall tiles into pixel rectangles,
 * and the scene draws them (see WorldScene.refreshBuildingArt). Trees,
 * grass, flowers and the rest of the ground are not touched.
 */

import type { BusinessKind } from '../simulation/foodMarketSimulation';
import { TILE_SIZE } from '../world/tiles';

/** What a roof can be for: a business's kind, an empty storefront, or the colosseum. */
export type RoofKind = BusinessKind | 'empty' | 'arena';

/** Roof colours, by what the building does. A plain shop is grey; a luxury store gold; a builder firm navy, as the user asked. */
export const ROOF_COLOURS: Readonly<Record<RoofKind, number>> = {
  shop: 0x9e9e9e,
  luxury: 0xd4af37,
  farm: 0x7a5230,
  distributor: 0x00695c,
  depot: 0x546e7a,
  mine: 0x3e2723,
  factory: 0xbf5b2a,
  builder: 0x1a237e,
  media: 0x1e88e5,
  bank: 0x263238,
  vet: 0x26c6da,
  creatureStore: 0x7cb342,
  breeder: 0x8d6e63,
  kennel: 0x7e57c2,
  pit: 0xf5f5f5,
  empty: 0x5c5c5c,
  arena: 0xd7ccc8,
};

/** The front row's brick (a little darker than the walls), and its windows. */
export const FACADE_COLOUR = 0x8a4740;
export const WINDOW_COLOUR = 0xbfe6ff;

/** One rectangle to draw, in world pixels. */
export interface ArtRect {
  x: number;
  y: number;
  width: number;
  height: number;
  colour: number;
}

/** A building's bounding box, in tiles. */
export interface TileBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Windows are spaced one every this many tiles along the front. */
const WINDOW_EVERY = 3;
/** The roof's outline: how wide, and how much darker than the roof. */
const ROOF_EDGE_PX = 2;
const ROOF_EDGE_DARKEN = 0.35;

/**
 * The roof and front of a business building. `isWall` says whether a tile is
 * still wall (a destroyed building has none, so nothing is drawn). The bottom
 * row of the box is the front: it's brick with windows, and its door (which
 * isn't wall) stays as it is. Every other wall tile is roof: the roof is one
 * solid shape, with a darker outline where it meets the outside, so no brick
 * shows through between its tiles.
 */
export function buildingArt(box: TileBox, isWall: (x: number, y: number) => boolean, roof: number): ArtRect[] {
  const rects: ArtRect[] = [];
  const S = TILE_SIZE;
  const front = box.y + box.height - 1;
  const inBox = (x: number, y: number) => x >= box.x && x < box.x + box.width && y >= box.y && y < front;
  const inRoof = (x: number, y: number) => inBox(x, y) && isWall(x, y);
  const edge = darken(roof, ROOF_EDGE_DARKEN);
  for (let cy = box.y; cy < box.y + box.height; cy++) {
    for (let cx = box.x; cx < box.x + box.width; cx++) {
      if (!isWall(cx, cy)) continue;
      const px = cx * S;
      const py = cy * S;
      if (cy === front) {
        rects.push({ x: px, y: py, width: S, height: S, colour: FACADE_COLOUR });
        if ((cx - box.x) % WINDOW_EVERY === 1) rects.push({ x: px + 5, y: py + 4, width: 6, height: 7, colour: WINDOW_COLOUR });
        continue;
      }
      // The roof is one solid shape: each roof tile is whole, and only the outer edge is drawn darker.
      rects.push({ x: px, y: py, width: S, height: S, colour: roof });
      if (!inRoof(cx, cy - 1)) rects.push({ x: px, y: py, width: S, height: ROOF_EDGE_PX, colour: edge });
      if (!inRoof(cx, cy + 1)) rects.push({ x: px, y: py + S - ROOF_EDGE_PX, width: S, height: ROOF_EDGE_PX, colour: edge });
      if (!inRoof(cx - 1, cy)) rects.push({ x: px, y: py, width: ROOF_EDGE_PX, height: S, colour: edge });
      if (!inRoof(cx + 1, cy)) rects.push({ x: px + S - ROOF_EDGE_PX, y: py, width: ROOF_EDGE_PX, height: S, colour: edge });
    }
  }
  return rects;
}

/** A colour a fraction darker (0 to 1): the roof's outline. */
export function darken(colour: number, fraction: number): number {
  const channel = (shift: number) => Math.round(((colour >> shift) & 0xff) * (1 - fraction));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}
