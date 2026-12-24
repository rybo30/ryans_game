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

/** What a roof can be for: a business's kind, an empty storefront, the colosseum, or the municipal building. */
export type RoofKind = BusinessKind | 'empty' | 'arena' | 'municipal';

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
  mill: 0xe0d6c3,
  workshop: 0xa1887f,
  clothing: 0xec407a,
  brewery: 0x8d5524,
  tavern: 0xc62828,
  barber: 0x29b6f6,
  sawmill: 0xc8a165,
  joinery: 0xa0693a,
  furniture: 0x00897b,
  papermill: 0xcfd8dc,
  press: 0x37474f,
  newsstand: 0xffca28,
  roaster: 0x4e342e,
  cafe: 0xd7a86e,
  empty: 0x5c5c5c,
  arena: 0xd7ccc8,
  municipal: 0xffffff,
};

/** The front row's brick (a little darker than the walls), and its windows. */
export const FACADE_COLOUR = 0x8a4740;
export const WINDOW_COLOUR = 0xbfe6ff;

/** The municipal building (the council's hall): white brick, a white roof with a thick gold outline (the user's design, 2026-12-06). */
export const MUNICIPAL_FACADE_COLOUR = 0xf2f2f2;
export const MUNICIPAL_EDGE_COLOUR = 0xd4af37;
export const MUNICIPAL_EDGE_PX = 4;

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
 * How a roof's outline and its front look. The defaults suit a business: a
 * darker outline and the usual brick. A building can change any of them.
 */
export interface RoofLook {
  /** The outline's colour (default: the roof, darkened). */
  edge?: number;
  /** The outline's width in pixels (default: ROOF_EDGE_PX). */
  edgePx?: number;
  /** The front row's brick (default: FACADE_COLOUR). */
  facade?: number;
}

/** The look of a roof kind: the municipal building's white brick and thick gold outline, else the usual. */
export function roofLook(kind: RoofKind): RoofLook {
  return kind === 'municipal' ? { edge: MUNICIPAL_EDGE_COLOUR, edgePx: MUNICIPAL_EDGE_PX, facade: MUNICIPAL_FACADE_COLOUR } : {};
}

/**
 * The roof and front of a business building. `isWall` says whether a tile is
 * still wall (a destroyed building has none, so nothing is drawn). The bottom
 * row of the box is the front: it's brick with windows, and its door (which
 * isn't wall) stays as it is. Every other wall tile is roof: the roof is one
 * solid shape, with a darker outline where it meets the outside, so no brick
 * shows through between its tiles.
 */
export function buildingArt(box: TileBox, isWall: (x: number, y: number) => boolean, roof: number, look: RoofLook = {}): ArtRect[] {
  const rects: ArtRect[] = [];
  const S = TILE_SIZE;
  const front = box.y + box.height - 1;
  const inBox = (x: number, y: number) => x >= box.x && x < box.x + box.width && y >= box.y && y < front;
  const inRoof = (x: number, y: number) => inBox(x, y) && isWall(x, y);
  const edge = look.edge ?? darken(roof, ROOF_EDGE_DARKEN);
  const edgePx = look.edgePx ?? ROOF_EDGE_PX;
  const facade = look.facade ?? FACADE_COLOUR;
  for (let cy = box.y; cy < box.y + box.height; cy++) {
    for (let cx = box.x; cx < box.x + box.width; cx++) {
      if (!isWall(cx, cy)) continue;
      const px = cx * S;
      const py = cy * S;
      if (cy === front) {
        rects.push({ x: px, y: py, width: S, height: S, colour: facade });
        if ((cx - box.x) % WINDOW_EVERY === 1) rects.push({ x: px + 5, y: py + 4, width: 6, height: 7, colour: WINDOW_COLOUR });
        continue;
      }
      // The roof is one solid shape: each roof tile is whole, and only the outer edge is drawn darker.
      rects.push({ x: px, y: py, width: S, height: S, colour: roof });
      if (!inRoof(cx, cy - 1)) rects.push({ x: px, y: py, width: S, height: edgePx, colour: edge });
      if (!inRoof(cx, cy + 1)) rects.push({ x: px, y: py + S - edgePx, width: S, height: edgePx, colour: edge });
      if (!inRoof(cx - 1, cy)) rects.push({ x: px, y: py, width: edgePx, height: S, colour: edge });
      if (!inRoof(cx + 1, cy)) rects.push({ x: px + S - edgePx, y: py, width: edgePx, height: S, colour: edge });
    }
  }
  return rects;
}

/** A colour a fraction darker (0 to 1): the roof's outline. */
export function darken(colour: number, fraction: number): number {
  const channel = (shift: number) => Math.round(((colour >> shift) & 0xff) * (1 - fraction));
  return (channel(16) << 16) | (channel(8) << 8) | channel(0);
}

/** A wrecked building's colours (2026-12-13): a scorched roof with holes punched through, rubble, and boarded-up windows. */
export const WRECK_COLOURS = {
  /** Through a hole in the roof: the dark inside. */
  hole: 0x1c1714,
  rubble: 0x8d8d8d,
  rubbleDark: 0x5e5e5e,
  /** Planks nailed over the broken windows. */
  board: 0x8a6a42,
  /** A broken window behind the boards. */
  brokenWindow: 0x2b3640,
} as const;
/** How much of the roof's colour is lost to soot and dust. */
const WRECK_DARKEN = 0.45;

/** A steady pseudo-random number from 0 to 1 for a tile, so a wreck looks the same every time it's drawn. */
function tileNoise(x: number, y: number, salt: number): number {
  let h = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

/**
 * A wrecked business building: the roof as usual but darkened by soot, with
 * holes punched through and rubble lying on it, and the front's windows
 * broken and boarded over. Drawn over the same wall tiles as
 * `buildingArt`, so a destroyed building (no wall) still draws nothing.
 */
export function wreckedBuildingArt(box: TileBox, isWall: (x: number, y: number) => boolean, roof: number, look: RoofLook = {}): ArtRect[] {
  const S = TILE_SIZE;
  const front = box.y + box.height - 1;
  const rects = buildingArt(box, isWall, darken(roof, WRECK_DARKEN), { ...look, facade: darken(look.facade ?? FACADE_COLOUR, 0.25) }).filter(
    (r) => r.colour !== WINDOW_COLOUR,
  );
  for (let cy = box.y; cy < box.y + box.height; cy++) {
    for (let cx = box.x; cx < box.x + box.width; cx++) {
      if (!isWall(cx, cy)) continue;
      const px = cx * S;
      const py = cy * S;
      if (cy === front) {
        // Each window broken, and two planks nailed across it.
        if ((cx - box.x) % WINDOW_EVERY !== 1) continue;
        rects.push({ x: px + 5, y: py + 4, width: 6, height: 7, colour: WRECK_COLOURS.brokenWindow });
        rects.push({ x: px + 3, y: py + 5, width: 10, height: 2, colour: WRECK_COLOURS.board });
        rects.push({ x: px + 3, y: py + 9, width: 10, height: 2, colour: WRECK_COLOURS.board });
        continue;
      }
      // About one roof tile in four has a hole through it; others have a little rubble on them.
      const noise = tileNoise(cx, cy, 1);
      if (noise < 0.25) {
        const w = 6 + Math.floor(tileNoise(cx, cy, 2) * 6);
        const h = 5 + Math.floor(tileNoise(cx, cy, 3) * 6);
        rects.push({ x: px + Math.floor((S - w) / 2), y: py + Math.floor((S - h) / 2), width: w, height: h, colour: WRECK_COLOURS.hole });
      } else if (noise < 0.6) {
        const rx = px + 2 + Math.floor(tileNoise(cx, cy, 4) * 9);
        const ry = py + 2 + Math.floor(tileNoise(cx, cy, 5) * 9);
        rects.push({ x: rx, y: ry, width: 4, height: 3, colour: WRECK_COLOURS.rubble });
        rects.push({ x: rx + 1, y: ry + 3, width: 3, height: 2, colour: WRECK_COLOURS.rubbleDark });
      }
    }
  }
  return rects;
}
