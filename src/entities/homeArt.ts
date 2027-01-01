/**
 * How a home looks from above (the user, 2026-12-31: "nicer than just
 * stacked bricks"): a pitched roof with a chimney over painted walls, with
 * framed windows, shutters and a front door. Tenements get a flat roof and
 * rows of windows over brick. Neighbours differ, and a home always looks the
 * same. Like buildingArt.ts, the geometry is pure: pixel rectangles, which
 * the scene draws over the home's wall tiles (WorldScene.refreshBuildingArt).
 */
import { TILE_SIZE } from '../world/tiles';
import { darken, storeysShown, STOREY_PX, WRECK_COLOURS, type ArtRect, type TileBox } from './buildingArt';

const S = TILE_SIZE;

interface HomeColours {
  roof: number;
  wall: number;
  /** Shutters and the front door. */
  trim: number;
}

/** What houses are painted. Muted roofs, so none is mistaken for a business's colour. */
export const HOME_COLOURS: readonly HomeColours[] = [
  { roof: 0xa8563f, wall: 0xf0e4c8, trim: 0x3f6b5c },
  { roof: 0x56636f, wall: 0xdfe6e8, trim: 0x8c3b3b },
  { roof: 0x7b5a41, wall: 0xe9d3a4, trim: 0x3b5578 },
  { roof: 0x4d6650, wall: 0xf3efe2, trim: 0x7a4a2c },
  { roof: 0x6e4a5b, wall: 0xe8cfc4, trim: 0x46506b },
  { roof: 0x8d6b4b, wall: 0xc9d8c4, trim: 0x8a4f2d },
];

/** Tenements: brick walls under flat tar roofs. */
export const TENEMENT_COLOURS: readonly HomeColours[] = [
  { roof: 0x6a6762, wall: 0x9c5b4b, trim: 0x2f4a3f },
  { roof: 0x5d6166, wall: 0xa9825f, trim: 0x553a2c },
  { roof: 0x716a5f, wall: 0x85504a, trim: 0x34465e },
];

const FRAME = 0xf7f3e8;
const GLASS = 0x9fd0e6;
const LAMPLIT = 0xf6d98a;
const STONE = 0xa9a294;
const CHIMNEY = 0x8f4f42;
const FLOWERS = [0xd9576b, 0xf2c14e, 0xf7f3e8] as const;

/** A home this tall or taller (in tiles) is a tenement (see buildingTemplates.ts). */
const TENEMENT_HEIGHT = 6;

/** A home: its box and its door, in tiles. */
export interface HomeBox extends TileBox {
  door: { x: number; y: number };
  /** How many floors it has (1 if not said). One with floors on top is a block of flats, a storey of windows for each floor. */
  floors?: number;
}

export function isTenement(home: TileBox): boolean {
  return home.height >= TENEMENT_HEIGHT;
}

/** Which of its colours a home is painted, from where it stands. */
export function homeVariant(home: TileBox): number {
  const h = Math.imul(home.x + 7, 374761393) ^ Math.imul(home.y + 3, 668265263);
  return ((h ^ (h >>> 13)) >>> 0) % (isTenement(home) ? TENEMENT_COLOURS : HOME_COLOURS).length;
}

/** What a home's picture depends on: two homes with the same key look exactly alike, so they can share one. */
export function homeArtKey(home: HomeBox): string {
  return `home-${home.width}x${home.height}-${home.door.x - home.x}-${home.door.y - home.y}-${homeVariant(home)}${(home.floors ?? 1) > 1 ? `-${storeysShown(home.height, home.floors!)}up` : ''}`;
}

/** A home's picture, in pixels from its own top-left corner, back to front. */
export function homeArt(home: HomeBox): ArtRect[] {
  if ((home.floors ?? 1) > 1) return flatsArt(home);
  const tenement = isTenement(home);
  const variant = homeVariant(home);
  const { roof, wall, trim } = (tenement ? TENEMENT_COLOURS : HOME_COLOURS)[variant];
  const width = home.width * S;
  const height = home.height * S;
  const wallRows = tenement ? 3 : home.height >= 5 ? 2 : 1;
  const roofHeight = height - wallRows * S;
  const rects: ArtRect[] = [];
  const draw = (x: number, y: number, w: number, h: number, colour: number) => rects.push({ x, y, width: w, height: h, colour });
  const door = { x: home.door.x - home.x, y: home.door.y - home.y };
  const doorInFront = door.y === home.height - 1;

  // The roof.
  const edge = darken(roof, 0.4);
  draw(0, 0, width, roofHeight, roof);
  if (tenement) {
    // Flat, with a low wall round it, a stair hut and a water tank.
    draw(0, 0, width, 3, darken(wall, 0.15));
    draw(0, 0, 3, roofHeight, darken(wall, 0.15));
    draw(width - 3, 0, 3, roofHeight, darken(wall, 0.15));
    draw(3, 3, width - 6, 2, edge);
    draw(14, 14, 20, 16, darken(wall, 0.3));
    draw(14, 14, 20, 4, darken(wall, 0.05));
    draw(width - 34, 20, 14, 14, edge);
    draw(width - 36, 14, 14, 14, 0x8a6a42);
    draw(width - 36, 14, 14, 3, 0xa98556);
    draw(width - 36, 21, 14, 1, 0x5f472b);
  } else {
    // Two slopes meeting at a ridge: the far one catches the light, and courses of tiles run along both.
    const ridge = Math.round(roofHeight * 0.45);
    draw(0, ridge, width, roofHeight - ridge, darken(roof, 0.14));
    for (let y = 5; y < roofHeight - 2; y += 5) {
      if (Math.abs(y - ridge) < 3) continue;
      draw(0, y, width, 1, darken(roof, y < ridge ? 0.14 : 0.28));
      for (let x = (y % 2) * 5 + 4; x < width; x += 10) draw(x, y - 3, 1, 3, darken(roof, y < ridge ? 0.14 : 0.28));
    }
    draw(0, ridge - 1, width, 2, edge);
    draw(0, 0, width, 1, edge);
    draw(0, 0, 2, roofHeight, FRAME);
    draw(width - 2, 0, 2, roofHeight, FRAME);
    // A chimney near one end, clear of a door at the back.
    const chimneyX = variant % 2 === 0 ? width - 22 : 12;
    draw(chimneyX, ridge - 9, 9, 12, CHIMNEY);
    draw(chimneyX - 1, ridge - 10, 11, 3, darken(CHIMNEY, 0.3));
    draw(chimneyX + 3, ridge - 9, 3, 1, WRECK_COLOURS.hole);
    // A villa has two windows in its roof.
    if (home.width >= 9) {
      for (const x of [Math.round(width * 0.3), Math.round(width * 0.7)]) {
        draw(x - 7, roofHeight - 17, 14, 13, FRAME);
        draw(x - 8, roofHeight - 19, 16, 4, edge);
        draw(x - 4, roofHeight - 13, 8, 7, GLASS);
        draw(x, roofHeight - 13, 1, 7, FRAME);
      }
    }
  }

  // The walls, in the shade of the eaves, on a stone footing.
  draw(0, roofHeight, width, height - roofHeight, wall);
  if (tenement) {
    for (let y = roofHeight + 4; y < height - 3; y += 4) draw(0, y, width, 1, darken(wall, 0.12));
  }
  draw(0, roofHeight, 1, height - roofHeight, darken(wall, 0.25));
  draw(width - 1, roofHeight, 1, height - roofHeight, darken(wall, 0.25));
  draw(0, roofHeight, width, 2, darken(wall, 0.35));
  draw(0, height - 3, width, 3, STONE);

  // Windows, every other tile out from the middle, on each storey.
  const middle = doorInFront ? door.x : Math.floor(home.width / 2);
  for (let row = 0; row < wallRows; row++) {
    const ground = row === wallRows - 1;
    for (let tx = 0; tx < home.width; tx++) {
      if ((tx - middle) % 2 !== 0 || (ground && doorInFront && tx === middle)) continue;
      const x = tx * S;
      const y = roofHeight + row * S;
      const lit = tenement && (tx * 3 + row * 5 + variant) % 4 === 0;
      draw(x + 4, y + 3, 8, 9, FRAME);
      draw(x + 5, y + 4, 6, 7, lit ? LAMPLIT : GLASS);
      draw(x + 8, y + 4, 1, 7, FRAME);
      if (tenement) {
        draw(x + 3, y + 12, 10, 1, darken(wall, 0.35));
        continue;
      }
      draw(x + 2, y + 3, 2, 9, trim);
      draw(x + 12, y + 3, 2, 9, trim);
      if (!ground) continue;
      // A flower box under each window on the ground floor.
      draw(x + 3, y + 12, 10, 2, 0x7a5533);
      for (let f = 0; f < 4; f++) draw(x + 4 + f * 2, y + 11, 1, 1, FLOWERS[(f + variant) % FLOWERS.length]);
    }
  }

  // The door: a front door facing the player, or from behind, just its step and mat.
  const dx = door.x * S;
  const dy = door.y * S;
  if (doorInFront) {
    draw(dx + 2, dy + 1, 12, 15, FRAME);
    draw(dx + 3, dy + 2, 10, 13, trim);
    draw(dx + 5, dy + 4, 6, 4, darken(trim, 0.3));
    draw(dx + 11, dy + 9, 1, 2, 0xe2c15a);
    draw(dx + 2, dy + 14, 12, 2, STONE);
  } else {
    draw(dx, dy, S, S, STONE);
    draw(dx, dy, 2, S, edge);
    draw(dx + S - 2, dy, 2, S, edge);
    draw(dx + 4, dy + 5, 8, 6, trim);
  }
  return rects;
}

/** A home with floors on top: a block of flats in the house's own paint, as many storeys as there's room to show, under a flat roof. */
function flatsArt(home: HomeBox): ArtRect[] {
  const variant = homeVariant(home);
  const { roof, wall, trim } = (isTenement(home) ? TENEMENT_COLOURS : HOME_COLOURS)[variant];
  const width = home.width * S;
  const height = home.height * S;
  const ground = height - S;
  const storeys = storeysShown(home.height, home.floors ?? 1);
  const top = ground - storeys * STOREY_PX;
  const rects: ArtRect[] = [];
  const draw = (x: number, y: number, w: number, h: number, colour: number) => rects.push({ x, y, width: w, height: h, colour });
  const door = { x: home.door.x - home.x, y: home.door.y - home.y };
  const doorInFront = door.y === home.height - 1;

  // The roof: flat, with a low wall round it and a water tank.
  draw(0, 0, width, top, darken(roof, 0.15));
  draw(0, 0, width, 3, darken(wall, 0.2));
  draw(0, 0, 3, top, darken(wall, 0.2));
  draw(width - 3, 0, 3, top, darken(wall, 0.2));
  draw(width - 18, 5, 11, 8, 0x8a6a42);
  draw(width - 18, 5, 11, 2, 0xa98556);

  // The storeys, each under a ledge, a light on here and there.
  draw(0, top, width, height - top, wall);
  for (let storey = 0; storey < storeys; storey++) {
    const y = top + storey * STOREY_PX;
    draw(0, y, width, 1, darken(wall, 0.3));
    for (let x = 3; x + 5 <= width - 2; x += 8) draw(x, y + 2, 5, 4, (x + storey * 5 + variant) % 4 === 0 ? LAMPLIT : GLASS);
  }
  draw(0, ground, width, 2, trim);
  draw(0, top, 1, height - top, darken(wall, 0.25));
  draw(width - 1, top, 1, height - top, darken(wall, 0.25));
  draw(0, height - 3, width, 3, STONE);
  for (let tx = 0; tx < home.width; tx++) {
    if ((doorInFront && tx === door.x) || (tx - door.x) % 2 === 0) continue;
    draw(tx * S + 3, ground + 4, 10, 8, FRAME);
    draw(tx * S + 4, ground + 5, 8, 6, GLASS);
  }

  const dx = door.x * S;
  if (doorInFront) {
    draw(dx + 1, ground + 1, 14, 15, FRAME);
    draw(dx + 2, ground + 3, 6, 12, trim);
    draw(dx + 9, ground + 3, 5, 12, trim);
    draw(dx + 1, ground + 14, 14, 2, STONE);
  } else {
    draw(dx, 0, S, S, STONE);
    draw(dx + 4, 5, 8, 6, trim);
  }
  return rects;
}

/** A home that's been wrecked: the same picture under soot, its windows broken. */
export function ruinedHomeArt(home: HomeBox): ArtRect[] {
  return homeArt(home).map((r) => ({ ...r, colour: r.colour === GLASS || r.colour === LAMPLIT ? WRECK_COLOURS.brokenWindow : darken(r.colour, 0.5) }));
}

/** Only the parts of a home's picture that lie on tiles still standing (`stands`, in tiles from its own top-left corner). */
export function onlyStanding(home: TileBox, rects: readonly ArtRect[], stands: (x: number, y: number) => boolean): ArtRect[] {
  const kept: ArtRect[] = [];
  for (const r of rects) {
    for (let ty = Math.floor(r.y / S); ty * S < r.y + r.height; ty++) {
      for (let tx = Math.floor(r.x / S); tx * S < r.x + r.width; tx++) {
        if (tx < 0 || ty < 0 || tx >= home.width || ty >= home.height || !stands(tx, ty)) continue;
        const x = Math.max(r.x, tx * S);
        const y = Math.max(r.y, ty * S);
        kept.push({ x, y, width: Math.min(r.x + r.width, (tx + 1) * S) - x, height: Math.min(r.y + r.height, (ty + 1) * S) - y, colour: r.colour });
      }
    }
  }
  return kept;
}
