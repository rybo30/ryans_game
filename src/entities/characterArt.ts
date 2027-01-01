/**
 * What a character looks like, as coloured rectangles in drawing order. No
 * Phaser code, so it can be tested; character.ts turns it into textures.
 *
 * The head is x 3 to 8, y 2 to 7. Hair shows gender at a glance (the user,
 * 2026-12-27): short for men, long for women, a mohawk for non-binary people.
 */

import type { CharacterAppearance, HatStyle } from '../world/appearance';
import type { Direction } from '../world/direction';

/** Size of a character sprite in pixels. */
export const CHARACTER_WIDTH = 12;
export const CHARACTER_HEIGHT = 16;

export interface CharacterRect {
  x: number;
  y: number;
  width: number;
  height: number;
  colour: number;
}

type Shape = readonly [x: number, y: number, width: number, height: number];
const paint = (colour: number, ...shapes: Shape[]): CharacterRect[] => shapes.map(([x, y, width, height]) => ({ x, y, width, height, colour }));

const EYES: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[4, 5, 1, 1], [7, 5, 1, 1]],
  up: [],
  left: [[3, 5, 1, 1]],
  right: [[8, 5, 1, 1]],
};

const SHORT: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[3, 1, 6, 2]],
  up: [[3, 1, 6, 6]],
  left: [[3, 1, 6, 2]],
  right: [[3, 1, 6, 2]],
};
/** Down past the shoulders: either side of the face, or down the back. */
const LONG: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[3, 1, 6, 2], [2, 2, 1, 9], [9, 2, 1, 9]],
  up: [[3, 1, 6, 1], [2, 2, 8, 9]],
  left: [[3, 1, 6, 2], [6, 3, 3, 3], [7, 6, 3, 5]],
  right: [[3, 1, 6, 2], [3, 3, 3, 3], [2, 6, 3, 5]],
};
/** Shaved at the sides, with a strip over the top: a crest from the front, spikes from the side. */
const MOHAWK: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[5, 0, 2, 4]],
  up: [[5, 0, 2, 8]],
  left: [[3, 0, 1, 2], [5, 0, 1, 2], [7, 0, 1, 2], [4, 1, 5, 1], [8, 2, 1, 5]],
  right: [[8, 0, 1, 2], [6, 0, 1, 2], [4, 0, 1, 2], [3, 1, 5, 1], [3, 2, 1, 5]],
};

/** A mask covers the whole face: nothing shows but two dark holes. */
const MASK: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[4, 3, 4, 5]],
  up: [],
  left: [[3, 3, 3, 5]],
  right: [[6, 3, 3, 5]],
};
const MASK_EYES: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[4, 4, 1, 2], [7, 4, 1, 2]],
  up: [],
  left: [[4, 4, 1, 2]],
  right: [[7, 4, 1, 2]],
};
/** Hooded, cloaked to the floor and masked: nobody could say who it is. */
const cloakedArt = (cloak: number, mask: number, dir: Direction): CharacterRect[] => [
  ...paint(cloak, [3, 0, 6, 1], [2, 1, 8, 7], [1, 8, 10, 8]),
  ...paint(0x0d0d12, [1, 15, 10, 1]),
  ...paint(mask, ...MASK[dir]),
  ...paint(0x0d0d12, ...MASK_EYES[dir]),
];

const GRAY_EYES: Readonly<Record<Direction, readonly Shape[]>> = {
  down: [[2, 6, 3, 2], [3, 8, 2, 1], [7, 6, 3, 2], [7, 8, 2, 1]],
  up: [],
  left: [[1, 6, 3, 2], [2, 8, 2, 1]],
  right: [[8, 6, 3, 2], [8, 8, 2, 1]],
};
/** Little, with a very big head and very big eyes. */
const grayArt = ({ skin, shirt, legs }: CharacterAppearance, dir: Direction): CharacterRect[] => [
  ...paint(legs, [4, 14, 1, 2], [7, 14, 1, 2]),
  ...paint(shirt, [4, 11, 4, 3]),
  ...paint(skin, [3, 11, 1, 3], [8, 11, 1, 3], [2, 2, 8, 1], [1, 3, 10, 5], [2, 8, 8, 1], [3, 9, 6, 1], [4, 10, 4, 1]),
  ...paint(0x101418, ...GRAY_EYES[dir]),
];
/** Enormous, and fur from top to toe. */
const bigfootArt = ({ skin, hair, legs }: CharacterAppearance, dir: Direction): CharacterRect[] => [
  ...paint(legs, [1, 13, 4, 3], [7, 13, 4, 3]),
  ...paint(hair, [3, 0, 6, 1], [2, 1, 8, 6], [0, 6, 12, 7], [0, 13, 1, 1], [11, 13, 1, 1]),
  ...(dir === 'up' ? [] : paint(skin, dir === 'down' ? [4, 2, 4, 4] : dir === 'left' ? [2, 2, 3, 4] : [7, 2, 3, 4])),
  ...paint(0x1a1a1a, ...({ down: [[4, 3, 1, 1], [7, 3, 1, 1]], up: [], left: [[3, 3, 1, 1]], right: [[8, 3, 1, 1]] } as Record<Direction, Shape[]>)[dir]),
];

/** Everything to draw for a character facing this way, back to front. */
export function characterArt(look: CharacterAppearance, dir: Direction): CharacterRect[] {
  if (look.mask !== undefined) return cloakedArt(look.shirt, look.mask, dir);
  if (look.kind === 'gray') return grayArt(look, dir);
  if (look.kind === 'bigfoot') return bigfootArt(look, dir);
  const mohawk = look.hairStyle === 'mohawk';
  const hair = paint(look.hair, ...(mohawk ? MOHAWK : look.hairStyle === 'long' ? LONG : SHORT)[dir]);
  return [
    ...paint(look.legs, [3, 13, 2, 3], [7, 13, 2, 3]),
    ...paint(look.shirt, [2, 8, 8, 6]),
    ...paint(look.skin, [3, 2, 6, 6]),
    ...(mohawk ? [] : hair),
    ...paint(0x1a1a1a, ...EYES[dir]),
    ...(look.hat ? hatArt(look.hat, dir) : []),
    // (No hat can keep a mohawk down.)
    ...(mohawk ? hair : []),
  ];
}

/** A hat over the top of the head. Each style has its own colours. A cap's peak points the way the character faces. */
function hatArt(hat: HatStyle, dir: Direction): CharacterRect[] {
  switch (hat) {
    case 'cap': {
      const peak: Partial<Record<Direction, Shape>> = { down: [3, 2, 6, 1], left: [1, 1, 3, 1], right: [8, 1, 3, 1] };
      return [...paint(0x2f5fa8, [3, 0, 6, 2]), ...(peak[dir] ? paint(0x24497f, peak[dir]) : [])];
    }
    case 'beanie':
      return [...paint(0x3a7d44, [3, 0, 6, 2]), ...paint(0x2c6034, [3, 2, 6, 1]), ...paint(0xf2f2f2, [5, 0, 2, 1])];
    case 'top-hat':
      return [...paint(0x1e1e1e, [4, 0, 4, 2], [2, 2, 8, 1]), ...paint(0x9e2a2a, [4, 1, 4, 1])];
    case 'straw-hat':
      return [...paint(0xe3c878, [4, 0, 4, 2], [1, 2, 10, 1]), ...paint(0x8a5a2b, [4, 1, 4, 1])];
  }
}
