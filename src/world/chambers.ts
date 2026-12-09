/**
 * The chambers that have wild creatures of their own: the Blue Lagoon's cave
 * and the volcano's ledges and the mine's three levels (caves.ts, levels.ts,
 * mine.ts). Each chamber's creatures stay in it: they roam its open floor
 * and never take a stair.
 */

import type { ElementType } from '../creatures/elements';
import { CAVE_LINKS, CAVE_PIECE } from './caves';
import { LEVEL_LINKS, LEVEL_PIECES } from './levels';
import { MINE_LINKS, MINE_PIECES } from './mine';
import type { MapPiece } from './worldMap';

export interface ChamberDef {
  id: string;
  at: { x: number; y: number };
  width: number;
  height: number;
  element: ElementType;
  /** Level range of creatures here: deeper and higher places hold stronger ones. */
  level: { min: number; max: number };
  /** How many wild creatures are out at once. */
  spawnPoints: number;
}

/** What each chamber holds. Keyed by the chamber's map piece id. */
const TUNING: Record<string, Omit<ChamberDef, 'id' | 'at' | 'width' | 'height'>> = {
  'cave-blue-lagoon': { element: 'water', level: { min: 5, max: 10 }, spawnPoints: 3 },
  'volcano-ledge-1': { element: 'fire', level: { min: 8, max: 12 }, spawnPoints: 3 },
  'volcano-ledge-2': { element: 'fire', level: { min: 12, max: 16 }, spawnPoints: 3 },
  'mine-level-1': { element: 'earth', level: { min: 6, max: 10 }, spawnPoints: 4 },
  'mine-level-2': { element: 'earth', level: { min: 10, max: 14 }, spawnPoints: 4 },
  'mine-level-3': { element: 'earth', level: { min: 14, max: 18 }, spawnPoints: 4 },
};

const PIECES: readonly MapPiece[] = [CAVE_PIECE, ...LEVEL_PIECES, ...MINE_PIECES];

export const CHAMBERS: readonly ChamberDef[] = PIECES.map((piece) => {
  const tuning = TUNING[piece.id];
  if (!tuning) throw new Error(`No wild creatures set for chamber ${piece.id}`);
  return { id: piece.id, at: piece.at, width: piece.rows[0].length, height: piece.rows.length, ...tuning };
});

/** Every tile a stair stands on, as "x,y": creatures never stand on one, so the player can always use it. */
export const STAIR_TILES: ReadonlySet<string> = new Set([...CAVE_LINKS, ...LEVEL_LINKS, ...MINE_LINKS].map((l) => `${l.from.x},${l.from.y}`));
