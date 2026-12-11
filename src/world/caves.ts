/**
 * Caves: a chamber of rock in the forest, entered from the edge of a
 * reserve by a mouth tile. Stepping on the mouth moves the player into the
 * cave, and stepping on the cave's exit moves them back out (see
 * WorldScene.update). The cave is part of the one world map, so saves and
 * the rest of the game need nothing special.
 *
 * The first cave is the Blue Lagoon's: its mouth is on the south shore,
 * and the chamber lies in the forest just below it.
 */

import type { MapPiece } from './worldMap';
import { RESERVES } from './reserves';
import { onSquare, pastSquare } from './worldSquares';

interface Cell {
  x: number;
  y: number;
}

/** Stepping onto `from` moves the player to `to` (a walkable tile that isn't itself a link). */
export interface CaveLink {
  from: Cell;
  to: Cell;
  /** What the player is told on taking the link (a default for caves when left out). */
  say?: string;
}

/** The Blue Lagoon's mouth: its south shore, at this tile inside the reserve (reserves.ts paints it as a path). */
const LAGOON = RESERVES.find((r) => r.id === 'reserve-blue-lagoon')!;
const LAGOON_MOUTH_LOCAL = { x: 10, y: 24 };
const MOUTH: Cell = { x: LAGOON.at.x + LAGOON_MOUTH_LOCAL.x, y: LAGOON.at.y + LAGOON_MOUTH_LOCAL.y };
/** The sand just outside the mouth, where the player comes out. */
const OUTSIDE: Cell = { x: MOUTH.x, y: MOUTH.y + 1 };

/** The chamber's top-left corner and size, in world tiles (inside solid forest). */
const CAVE_AT: Cell = { x: pastSquare(0, 4).x - 8, y: onSquare(0, 4).y };
const CAVE_WIDTH = 13;
const CAVE_HEIGHT = 11;
/** The chamber's exit (a path in its north wall) and the floor tile just inside it. */
const EXIT: Cell = { x: CAVE_AT.x + 6, y: CAVE_AT.y + 1 };
const ENTRANCE: Cell = { x: CAVE_AT.x + 6, y: CAVE_AT.y + 2 };

/** Boulders on the chamber floor (local to the chamber). */
const BOULDERS: readonly Cell[] = [
  { x: 3, y: 7 },
  { x: 9, y: 4 },
];

/** The chamber as text: rock walls, quarry-stone floor, a path for the exit, and a few boulders. */
function caveRows(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < CAVE_HEIGHT; y++) {
    let row = '';
    for (let x = 0; x < CAVE_WIDTH; x++) {
      const inside = ((x - 6) / 5.5) ** 2 + ((y - 5.5) / 4.5) ** 2 <= 1;
      if (x === 6 && y === 1) row += '=';
      else if (!inside || BOULDERS.some((b) => b.x === x && b.y === y)) row += 'C';
      else row += 'q';
    }
    rows.push(row);
  }
  return rows;
}

/** The chamber, as a piece of the world map. */
export const CAVE_PIECE: MapPiece = { id: 'cave-blue-lagoon', at: CAVE_AT, rows: caveRows() };

/** Every link between a cave and the outside world. */
export const CAVE_LINKS: readonly CaveLink[] = [
  { from: MOUTH, to: ENTRANCE },
  { from: EXIT, to: OUTSIDE },
];
