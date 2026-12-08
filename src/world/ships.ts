/**
 * Ship traffic (the user's decision, 2026-12-08): one ship every two to three minutes of real time, at a random port. A ship
 * sails in from off the map, docks for a few seconds, and sails back off the map. Ships are only drawn while the player is
 * near their port (see ShipTraffic in src/entities/ShipTraffic.ts). This module is only the timeline: where a ship is at
 * each moment, and how long to wait for the next one. It has no graphics, so it can be tested on its own.
 */

import type { Dock } from './ports';

export const SHIP_RULES = {
  /** The shortest wait between two ships, in real milliseconds (two minutes). */
  gapMinMs: 120_000,
  /** The longest wait between two ships (three minutes). */
  gapMaxMs: 180_000,
  /** How fast a ship sails, in tiles a second. */
  tilesPerSecond: 2,
  /** How long a ship stays docked, in milliseconds. */
  dockMs: 8_000,
  /** The ship is drawn only when the player is within this many tiles of its dock. */
  nearTiles: 24,
  /** A ship's length, in tiles. */
  lengthTiles: 9,
  /** A ship's width, in tiles. */
  widthTiles: 3,
} as const;

export type ShipPhase = 'arriving' | 'docked' | 'leaving';

/** Where a ship is, in tiles (its centre), and what it's doing. */
export interface ShipPosition {
  x: number;
  y: number;
  phase: ShipPhase;
}

/** How long a ship takes to sail from off the map to its dock (or back), in milliseconds. */
export function sailMs(dock: Dock): number {
  const distance = Math.abs(dock.at.x - dock.from.x) + Math.abs(dock.at.y - dock.from.y);
  return (distance / SHIP_RULES.tilesPerSecond) * 1000;
}

/** How long a whole visit takes: sail in, dock, and sail back out. */
export function visitMs(dock: Dock): number {
  return 2 * sailMs(dock) + SHIP_RULES.dockMs;
}

/**
 * Where a ship is `elapsedMs` into its visit to `dock`, or null once it has sailed away (the visit is over). Ships sail in
 * straight along their heading, dock at the pier, and sail back the way they came.
 */
export function shipAt(dock: Dock, elapsedMs: number): ShipPosition | null {
  if (elapsedMs < 0) return null;
  const sail = sailMs(dock);
  if (elapsedMs < sail) {
    const t = elapsedMs / sail;
    return { x: dock.from.x + (dock.at.x - dock.from.x) * t, y: dock.from.y + (dock.at.y - dock.from.y) * t, phase: 'arriving' };
  }
  if (elapsedMs < sail + SHIP_RULES.dockMs) return { x: dock.at.x, y: dock.at.y, phase: 'docked' };
  const back = elapsedMs - sail - SHIP_RULES.dockMs;
  if (back < sail) {
    const t = back / sail;
    return { x: dock.at.x + (dock.from.x - dock.at.x) * t, y: dock.at.y + (dock.from.y - dock.at.y) * t, phase: 'leaving' };
  }
  return null;
}

/** The wait before the next ship, in real milliseconds: between `gapMinMs` and `gapMaxMs`, for a roll in [0, 1). */
export function nextGapMs(roll: number): number {
  const r = Math.min(Math.max(roll, 0), 0.999999);
  return SHIP_RULES.gapMinMs + r * (SHIP_RULES.gapMaxMs - SHIP_RULES.gapMinMs);
}
