/**
 * The world map: one continuous map made by placing towns and roads on a
 * big grid, so the player walks from one town to the next.
 *
 * Each town is a block of text in `src/world/towns/`, and `WORLD_LAYOUT`
 * says where each town and road piece goes, in world tiles (x to the
 * right, y down, from the world's top-left corner). Anything no piece
 * covers is forest. To add a town: draw it in a new file, add it to
 * `TOWNS`, place it in `WORLD_LAYOUT`, and join it up with a road piece.
 */

import { findBuildings, type Building } from './buildings';
import { CRESTVIEW } from './towns/crestview';
import { TIN_STREET } from './towns/tinStreet';

export interface Town {
  /** Stable unique id, e.g. "tin-street". */
  id: string;
  /** Shown to the player, e.g. "Tin Street". */
  name: string;
  /** The town's tiles as text, one character per tile. */
  rows: readonly string[];
  /** Where the road out of town leaves it (inside the town): newcomers walk in here, and leavers walk out. */
  gate: { x: number; y: number };
  /** How the town's people and businesses start out (see worldGenerator.ts). */
  profile: TownProfile;
}

/** How a town's people and businesses start out. Ranges are inclusive. */
export interface TownProfile {
  /** People living in each ordinary home. */
  residentsPerHome: readonly [number, number];
  /** An ordinary resident's savings, in coins. */
  savings: readonly [number, number];
  /** A shop owner's savings, in coins. */
  ownerSavings: readonly [number, number];
  /** The usual price of a shop's average product (its rent and costs follow from it). New shops use this too. */
  basePrice: readonly [number, number];
  /** The chance, in percent, that a shop starts with a worker. */
  startsWithWorkerPercent: number;
  /** Storefronts left empty at the start (the last ones along the street), waiting for someone to open a business. */
  emptyStorefronts: number;
  /** Gangs already working the town at the start. */
  startingGangs: number;
  /** Members in each starting gang. */
  membersPerStartingGang: number;
}

/** A block of map text placed somewhere in the world. */
export interface MapPiece {
  /** A town's id, or a road's name. */
  id: string;
  rows: readonly string[];
  /** Where the piece's top-left corner goes, in world tiles. */
  at: { x: number; y: number };
}

/** Every town in the world, by id. */
export const TOWNS: Readonly<Record<string, Town>> = {
  [TIN_STREET.id]: TIN_STREET,
  [CRESTVIEW.id]: CRESTVIEW,
};

/** Fills every tile that no piece covers. */
const FOREST = 'T';

/** The road north from Tin Street to Crestview: a path with grass verges. */
const NORTH_ROAD: readonly string[] = Array.from({ length: 24 }, (_, i) => (i % 7 === 3 ? '.,==..' : '..==..'));

/**
 * Where everything goes. Crestview's main avenue (its columns 28 and 29)
 * lines up with the road and with Tin Street's main road (its columns 18
 * and 19).
 */
export const WORLD_LAYOUT: readonly MapPiece[] = [
  { id: CRESTVIEW.id, rows: CRESTVIEW.rows, at: { x: 0, y: 0 } },
  { id: 'north-road', rows: NORTH_ROAD, at: { x: 26, y: 32 } },
  { id: TIN_STREET.id, rows: TIN_STREET.rows, at: { x: 10, y: 56 } },
];

/** Identifies this map in save files. */
export const WORLD_MAP_ID = 'world';

/**
 * Puts the pieces together into one map. Throws if a piece has uneven
 * rows or overlaps another, so layout mistakes fail loudly.
 */
export function composeWorld(pieces: readonly MapPiece[]): string[] {
  const width = Math.max(...pieces.map((p) => p.at.x + (p.rows[0]?.length ?? 0)));
  const height = Math.max(...pieces.map((p) => p.at.y + p.rows.length));
  const grid = Array.from({ length: height }, () => Array<string>(width).fill(FOREST));
  const owner = Array.from({ length: height }, () => Array<string | null>(width).fill(null));
  for (const piece of pieces) {
    const pieceWidth = piece.rows[0]?.length ?? 0;
    piece.rows.forEach((row, y) => {
      if (row.length !== pieceWidth) {
        throw new Error(`Row ${y} of ${piece.id} has length ${row.length}, expected ${pieceWidth}`);
      }
      [...row].forEach((ch, x) => {
        const wx = piece.at.x + x;
        const wy = piece.at.y + y;
        const other = owner[wy][wx];
        if (other) throw new Error(`${piece.id} overlaps ${other} at world tile (${wx}, ${wy})`);
        owner[wy][wx] = piece.id;
        grid[wy][wx] = ch;
      });
    });
  }
  return grid.map((row) => row.join(''));
}

/** The whole world as text. */
export const WORLD_MAP: readonly string[] = composeWorld(WORLD_LAYOUT);

/** Turns a position inside a town into a world position (both in tiles). */
export function inTown(townId: string, x: number, y: number): { x: number; y: number } {
  const piece = WORLD_LAYOUT.find((p) => p.id === townId);
  if (!piece || !TOWNS[townId]) throw new Error(`Unknown town: ${townId}`);
  return { x: piece.at.x + x, y: piece.at.y + y };
}

/** A building somewhere in the world, with its position in world tiles. */
export interface WorldBuilding extends Building {
  /** The town it's in. */
  townId: string;
}

/**
 * Every building in every town, in world tiles. Ids are the town's id plus
 * the building's id within the town (e.g. "tin-street/building-26-8"), so
 * they stay the same when a town is moved.
 */
export const WORLD_BUILDINGS: readonly WorldBuilding[] = Object.values(TOWNS).flatMap((town) => {
  const origin = inTown(town.id, 0, 0);
  return findBuildings(town.rows).map((b) => ({
    ...b,
    id: `${town.id}/${b.id}`,
    townId: town.id,
    x: b.x + origin.x,
    y: b.y + origin.y,
    door: { x: b.door.x + origin.x, y: b.door.y + origin.y },
  }));
});

/** A building by id. Throws on an unknown id. */
export function buildingById(id: string): WorldBuilding {
  const building = WORLD_BUILDINGS.find((b) => b.id === id);
  if (!building) throw new Error(`Unknown building: ${id}`);
  return building;
}

/** A town's gate in world tiles. */
export function gateOf(townId: string): { x: number; y: number } {
  const town = TOWNS[townId];
  if (!town) throw new Error(`Unknown town: ${townId}`);
  return inTown(townId, town.gate.x, town.gate.y);
}

/** Where the player appears in a new game: Tin Street's main crossroads. */
export const PLAYER_SPAWN = inTown('tin-street', 19, 13);
