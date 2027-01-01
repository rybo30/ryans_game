/**
 * What a creature is worth (the user, 2026-12-04; see docs/CREATURES.md).
 * Set by level alone for now: every type is worth the same, and moves don't
 * change the price yet. The user set 1-4, 5-9, 10-19, 20-29 and the cap at
 * 90+; the bands between rise about 2.7 times each and can be tuned.
 */

import { tenTimes } from '../config/realAmerica';
import type { Creature } from './creature';

/** [lowest level of the band, list price], highest band first. */
const PRICE_BANDS: readonly (readonly [number, number])[] = [
  [90, 1_000_000],
  [80, 370_000],
  [70, 140_000],
  [60, 52_000],
  [50, 19_000],
  [40, 7_200],
  [30, 2_700],
  [20, 1_000],
  [10, 250],
  [5, 50],
  [1, 20],
];

// (Ten times as much in Real America.)
for (const band of PRICE_BANDS) tenTimes(band as [number, number], 1);

/** A creature's list price: what a creature store sells one of its level for. */
export function listPrice(level: number): number {
  return PRICE_BANDS.find(([from]) => level >= from)?.[1] ?? PRICE_BANDS[PRICE_BANDS.length - 1][1];
}

/** What a creature is worth on the market. */
export function creatureValue(creature: Creature): number {
  return listPrice(creature.level);
}
