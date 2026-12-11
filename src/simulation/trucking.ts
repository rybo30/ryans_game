/**
 * Roads between towns (2026-12-10: the trucks that ran on them went when the chain engine replaced stock and hauling).
 * A run is a round trip along the roads from gate to gate; the numbers are ROAD_RULES in config/economy.ts.
 */

import { buildingById, gateOf } from '../world/worldMap';
import type { FoodMarketState } from './foodMarketSimulation';
import { ROAD_RULES } from '../config/economy';

const runLengths = new Map<string, number>();

/** A run between two towns and back, in tiles of road: along the roads from gate to gate, or a short run inside one town. */
export function runLength(fromTown: string, toTown: string): number {
  if (fromTown === toTown) return ROAD_RULES.localRunTiles;
  const key = fromTown < toTown ? `${fromTown}|${toTown}` : `${toTown}|${fromTown}`;
  let length = runLengths.get(key);
  if (length === undefined) {
    const a = gateOf(fromTown);
    const b = gateOf(toTown);
    // The roads run along the board's grid, so the way between two gates is about their distance across plus down.
    length = ROAD_RULES.routeTripFactor * (Math.abs(a.x - b.x) + Math.abs(a.y - b.y));
    runLengths.set(key, length);
  }
  return length;
}

/** The town a business is in. */
export const townOf = (business: FoodMarketState) => buildingById(business.buildingId).townId;
