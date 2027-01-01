/**
 * How a business building looks from above (graphics, phase E, started
 * 2026-12-06): a roof over its walls in a colour for what it does, and a
 * front row of windows along its bottom edge. Homes have their own look (homeArt.ts). The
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
  trainer: 0xef6c00,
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
  /** How many floors it has (1 if not said): a taller building shows more of its front, a storey for each floor, and less of its roof. */
  floors?: number;
}

/** How tall each upper storey is drawn, in pixels: two to a tile. */
export const STOREY_PX = TILE_SIZE / 2;

/** How many of a building's upper floors there's room to show on its front, always leaving a row of roof. */
export function storeysShown(heightInTiles: number, floors: number): number {
  return Math.max(0, Math.min(floors - 1, (heightInTiles - 2) * (TILE_SIZE / STOREY_PX)));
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
  const storeys = storeysShown(box.height, look.floors ?? 1);
  /** Where the roof ends and the upper storeys begin. */
  const upper = front - Math.ceil((storeys * STOREY_PX) / S);
  const inBox = (x: number, y: number) => x >= box.x && x < box.x + box.width && y >= box.y && y < upper;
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
      if (cy >= upper) {
        // The upper storeys: wide shop windows under an awning on odd floors, small home windows on even ones.
        rects.push({ x: px, y: py, width: S, height: S, colour: facade });
        for (let half = 1; half >= 0; half--) {
          const floor = (front - cy) * 2 + 1 - half;
          const y = py + half * STOREY_PX;
          if (floor - 1 > storeys) continue;
          rects.push({ x: px, y: y + STOREY_PX - 1, width: S, height: 1, colour: darken(facade, 0.3) });
          if (floor % 2 === 1) {
            rects.push({ x: px, y, width: S, height: 2, colour: roof });
            rects.push({ x: px + 1, y: y + 3, width: 14, height: 3, colour: WINDOW_COLOUR });
          } else {
            for (const wx of [3, 10]) rects.push({ x: px + wx, y: y + 2, width: 3, height: 4, colour: WINDOW_COLOUR });
          }
        }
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

/** The Colosseum's colours: old stone, with the light coming from above. */
const STONE = { plaza: 0xcdbf9f, wall: 0xdcc9a0, cornice: 0xf1e3c2, shade: 0xb39b70, arch: 0x4a3a2a, archEdge: 0x8f7a55, rim: 0xe9d9b4, seats: 0xc9b48a, seatsDark: 0xa8916a, sand: 0xe8d49a, sandDark: 0xd6bf83 } as const;
/** How round its ends are, and how tall each storey of arches is, in pixels. */
const COLOSSEUM_SHAPE = { corner: 104, storey: 24, storeys: 3, archEvery: 16, stripPx: 2, rim: 5 } as const;

/**
 * The Colosseum from above (the user's idea, 2026-12-27: archways all round
 * it, like the one in Rome). It fills the same solid tiles as before: an
 * oval of stone in a paved square, three storeys of arches along its curved
 * front, a row of them round the back, and inside, seats going down to the
 * sand. `door` is the door's tile: the biggest arch stands over it, and the
 * tile itself is left clear.
 */
export function colosseumArt(box: TileBox, door: { x: number; y: number }): ArtRect[] {
  const S = TILE_SIZE;
  const [left, top, width, height] = [box.x * S, box.y * S, box.width * S, box.height * S];
  const { corner, storey, storeys, archEvery, stripPx, rim } = COLOSSEUM_SHAPE;
  const rects: ArtRect[] = [];
  const put = (x: number, y: number, w: number, h: number, colour: number) => {
    if (w > 0 && h > 0) rects.push({ x: left + x, y: top + y, width: w, height: h, colour });
  };
  /** How far down the oval's edge comes at this x: 0 along the middle, half its height at either end. */
  const curve = (x: number, tall: number) => {
    const from = Math.min(x, width - x);
    if (from >= corner) return 0;
    return Math.round((tall / 2) * (1 - Math.sqrt(Math.max(0, 1 - ((corner - from) / corner) ** 2))));
  };
  const front = storey * storeys;
  put(0, 0, width, height, STONE.plaza);

  for (let x = 0; x < width; x += stripPx) {
    const mid = x + stripPx / 2;
    const dip = curve(mid, height - front);
    const roofTop = dip;
    const roofEnd = height - front - dip;
    // The wall's front, following the curve: a storey at a time, with a pale ledge on top of each.
    for (let s = 0; s < storeys; s++) {
      const y = roofEnd + s * storey;
      put(x, y, stripPx, storey, STONE.wall);
      put(x, y, stripPx, 3, STONE.cornice);
      put(x, y + 3, stripPx, 1, STONE.shade);
    }
    put(x, roofEnd + front - 3, stripPx, 3, STONE.shade);
    // The back wall's arches show over the rim, a storey tall.
    put(x, roofTop, stripPx, Math.max(0, roofEnd - roofTop), STONE.rim);
    if (roofEnd - roofTop > storey + 2 * rim) put(x, roofTop, stripPx, storey - 4, STONE.wall);
  }

  // The seats, going down in rings, and the sand in the middle.
  const rings: readonly [number, number][] = [[STONE.seatsDark, 0], [STONE.seats, 7], [STONE.seatsDark, 14], [STONE.seats, 21], [STONE.seatsDark, 28], [STONE.sandDark, 35], [STONE.sand, 39]];
  const bowl = { x: 26, y: storey + rim - 4, width: width - 52, height: height - front - storey - 2 * rim + 4 };
  for (const [colour, inset] of rings) {
    const [w, h] = [bowl.width - 2 * inset, bowl.height - 1.7 * inset];
    if (w <= 0 || h <= 0) continue;
    const r = h / 2;
    for (let y = 0; y < h; y += 2) {
      const cut = r * 1.7 * (1 - Math.sqrt(Math.max(0, 1 - ((y + 1 - r) / r) ** 2)));
      put(Math.round(bowl.x + inset + cut), Math.round(bowl.y + 0.85 * inset + y), Math.round(w - 2 * cut), 2, colour);
    }
  }

  // The arches: dark, round-topped, with a pale edge.
  const arch = (x: number, y: number, w: number, h: number) => {
    put(x - 1, y + 2, w + 2, h - 2, STONE.archEdge);
    put(x + 1, y, w - 2, 2, STONE.archEdge);
    put(x, y + 3, w, h - 3, STONE.arch);
    put(x + 1, y + 2, w - 2, 1, STONE.arch);
    put(x + 2, y + 1, w - 4, 1, STONE.arch);
  };
  const doorX = door.x * S - left;
  for (let x = archEvery / 2; x < width; x += archEvery) {
    const dip = curve(x, height - front);
    const roofEnd = height - front - dip;
    for (let s = 0; s < storeys; s++) arch(x - 4, roofEnd + s * storey + 6, 8, storey - 9);
    if (roofEnd - dip > storey + 2 * rim && Math.abs(x - doorX - S / 2) > S) arch(x - 4, dip + 4, 8, storey - 10);
  }
  // The way in: a gatehouse either side of the door, taller than the wall.
  put(doorX - 12, 0, 12, storey + 6, STONE.cornice);
  put(doorX + S, 0, 12, storey + 6, STONE.cornice);
  put(doorX, S, S, storey + 6 - S, STONE.arch);
  for (const x of [doorX - 9, doorX + S + 3]) put(x, 5, 6, storey - 6, STONE.shade);
  const clear = { x: door.x * S, y: door.y * S };
  // (Nothing over the door's own tile: whoever stands in it can be seen.)
  return rects.flatMap((r) => cutOut(r, clear, S));
}

/** A rectangle with a square taken out of it: up to four pieces. */
function cutOut(r: ArtRect, hole: { x: number; y: number }, size: number): ArtRect[] {
  const [rx2, ry2, hx2, hy2] = [r.x + r.width, r.y + r.height, hole.x + size, hole.y + size];
  if (r.x >= hx2 || rx2 <= hole.x || r.y >= hy2 || ry2 <= hole.y) return [r];
  const [y1, y2] = [Math.max(r.y, hole.y), Math.min(ry2, hy2)];
  return [
    { ...r, height: hole.y - r.y },
    { ...r, y: hy2, height: ry2 - hy2 },
    { ...r, y: y1, height: y2 - y1, width: hole.x - r.x },
    { ...r, y: y1, height: y2 - y1, x: hx2, width: rx2 - hx2 },
  ].filter((p) => p.width > 0 && p.height > 0);
}
