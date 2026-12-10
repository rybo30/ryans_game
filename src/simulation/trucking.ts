/**
 * Trucks and drivers (moved here 2026-12-10 from the old warehouse code, which the chain engine replaced): the mines and
 * factories still truck their goods along the roads. Every driver covers `roadPerDriverPerDay` tiles of road a day, and
 * every run is a round trip, so far-off places use up more of a driver's day than near ones. A truck carries
 * `truckLoad` items, and a run to a town can carry several orders at once. The numbers are DISTRIBUTOR_RULES in
 * config/economy.ts.
 */

import { buildingById, gateOf } from '../world/worldMap';
import type { FoodMarketState } from './foodMarketSimulation';
import type { Worker, Workload } from './workSimulation';
import { DISTRIBUTOR_RULES } from '../config/economy';

/** A business's truck drivers: a mine's or factory's drivers, or everyone working for any other business. */
export function driversOf(business: FoodMarketState): Worker[] {
  const someDrive = business.kind === 'farm' || business.kind === 'mine' || business.kind === 'factory';
  return someDrive ? business.workers.filter((w) => w.duty === 'driver') : business.workers;
}

/** How much road a business's trucks can cover in a day: every driver's. A wrecked one sends none out. */
export function roadPerDay(business: FoodMarketState): number {
  return business.wrecked ? 0 : driversOf(business).length * DISTRIBUTOR_RULES.roadPerDriverPerDay;
}

const runLengths = new Map<string, number>();

/** A run between two towns and back, in tiles of road: along the roads from gate to gate, or a short run inside one town. */
export function runLength(fromTown: string, toTown: string): number {
  if (fromTown === toTown) return DISTRIBUTOR_RULES.localRunTiles;
  const key = fromTown < toTown ? `${fromTown}|${toTown}` : `${toTown}|${fromTown}`;
  let length = runLengths.get(key);
  if (length === undefined) {
    const a = gateOf(fromTown);
    const b = gateOf(toTown);
    // The roads run along the board's grid, so the way between two gates is about their distance across plus down.
    length = DISTRIBUTOR_RULES.routeTripFactor * (Math.abs(a.x - b.x) + Math.abs(a.y - b.y));
    runLengths.set(key, length);
  }
  return length;
}

/** The town a business is in. */
export const townOf = (business: FoodMarketState) => buildingById(business.buildingId).townId;

/** A business's trucks over one day: road left to cover, and room left on the runs already setting out. */
export interface TruckDay {
  roadLeft: number;
  /** Room left on today's runs, by where they go ("to:<town>"). */
  roomOnRuns: Record<string, number>;
  /** Whether it had goods or work it couldn't get to today for want of drivers. */
  shortOfDrivers: boolean;
}

/** A business's trucks at the start of the day. */
export function startTruckDay(business: FoodMarketState): TruckDay {
  return { roadLeft: roadPerDay(business), roomOnRuns: {}, shortOfDrivers: false };
}

/**
 * Loads up to `units` items onto runs to (or from) `town`: first onto runs
 * already going there, then onto new runs, as far as the road left allows.
 * Returns how many items it carries, and the trucks' day after.
 */
export function haul(trucks: TruckDay, run: string, length: number, units: number): { carried: number; trucks: TruckDay } {
  let roadLeft = trucks.roadLeft;
  let room = trucks.roomOnRuns[run] ?? 0;
  let carried = Math.min(room, units);
  room -= carried;
  while (carried < units && roadLeft >= length) {
    roadLeft -= length;
    const take = Math.min(DISTRIBUTOR_RULES.truckLoad, units - carried);
    carried += take;
    room = DISTRIBUTOR_RULES.truckLoad - take;
  }
  return {
    carried,
    trucks: {
      roadLeft,
      roomOnRuns: { ...trucks.roomOnRuns, [run]: room },
      shortOfDrivers: trucks.shortOfDrivers || carried < units,
    },
  };
}

/**
 * Pays sellers out of one total, as the running total comes to: after each
 * seller, what's been paid is the whole coins owed for everything bought so
 * far, so the shares add up exactly to what it all cost.
 */
export function payer(pricePerItem: number) {
  let bought = 0;
  let paidSoFar = 0;
  return (items: number): number => {
    bought += items;
    const owed = Math.ceil(bought * pricePerItem) - paidSoFar;
    paidSoFar += owed;
    return owed;
  };
}

/** How a business's trucks got on today, for taking on or letting go a driver: drivers' days of road left unused. */
export function truckWorkload(trucks: TruckDay): Workload {
  return { short: trucks.shortOfDrivers, idle: Math.floor(trucks.roadLeft / DISTRIBUTOR_RULES.roadPerDriverPerDay) };
}
