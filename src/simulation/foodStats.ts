/**
 * Food supply chain statistics for the world report (2026-12-09).
 *
 * Two kinds of numbers:
 * - FLOWS: what happened in a day, added up over a year. Recorded inside endDay
 *   (world.ts), per link: farm, distributor (warehouse), depot and shop.
 * - SNAPSHOTS: where each link stood at the end of a year: how many there are,
 *   how many workers they have against their target, the stock they hold, and
 *   how many have empty shelves or are wrecked.
 */
import type { WorldState } from './world';
import { foodStaffTarget, staffCount } from './foodStaffing';

export const FOOD_LINKS = ['farm', 'distributor', 'depot', 'shop'] as const;
export type FoodLink = (typeof FOOD_LINKS)[number];

/** One link's flows over some days. Units are items of food; coins are whole coins. */
export interface LinkFlow {
  /** Units sold on: a farm's to warehouses, a warehouse's to depots and shops, a depot's to shops, a shop's to customers. */
  unitsOut: number;
  /** Units bought in from the link above (a shop: restocked). */
  unitsIn: number;
  /** Coins received for food (a shop: takings from customers). */
  coinsIn: number;
  /** Coins paid to suppliers for food (a shop: restock cost; a warehouse or depot: paid up the chain). */
  coinsOut: number;
  /** Wages paid to the link's workers. */
  wages: number;
  /** Rent paid. */
  rent: number;
  /** Profit for the days added (the owner's share, after wages, rent and what was paid for food). */
  profit: number;
  /** Customers turned away because the shelves were empty (shops only). */
  turnedAway: number;
  /** Of the units a shop sold, how many went to outside customers (passing trade), not the town's people (shops only). */
  unitsToOutsiders: number;
}

export type FoodFlows = Record<FoodLink, LinkFlow>;

const emptyFlow = (): LinkFlow => ({ unitsOut: 0, unitsIn: 0, coinsIn: 0, coinsOut: 0, wages: 0, rent: 0, profit: 0, turnedAway: 0, unitsToOutsiders: 0 });

export function emptyFoodFlows(): FoodFlows {
  return { farm: emptyFlow(), distributor: emptyFlow(), depot: emptyFlow(), shop: emptyFlow() };
}

/** Adds the given amounts to one link's flows, in place. */
export function addFoodFlow(flows: FoodFlows, link: FoodLink, part: Partial<LinkFlow>): void {
  for (const key of Object.keys(part) as (keyof LinkFlow)[]) flows[link][key] += part[key] ?? 0;
}

/** Adds one day's (or year's) flows into a running total, in place. */
export function mergeFoodFlows(total: FoodFlows, day: FoodFlows): void {
  for (const link of FOOD_LINKS) addFoodFlow(total, link, day[link]);
}

/** Where one link stood at a moment. */
export interface LinkSnapshot {
  /** Businesses of this link that are open (not gone for good). */
  businesses: number;
  /** Workers employed (a farm's hands, a warehouse's and depot's workers, a shop's staff). */
  staff: number;
  /** The workers the formula wants (farms, warehouses and depots only; shops have no formula). */
  target: number;
  /** Items held in stock, across the link. */
  stock: number;
  /** Businesses with no stock on their shelves or in their store. */
  empty: number;
  /** Businesses wrecked and waiting for repair. */
  wrecked: number;
  /** Cash held in the tills, across the link. */
  cash: number;
  /** Profit of the last day, across the link. */
  profit: number;
}

export type FoodSnapshot = Record<FoodLink, LinkSnapshot>;

export function foodSnapshot(world: WorldState): FoodSnapshot {
  const out = Object.fromEntries(FOOD_LINKS.map((link) => [link, { businesses: 0, staff: 0, target: 0, stock: 0, empty: 0, wrecked: 0, cash: 0, profit: 0 }])) as FoodSnapshot;
  for (const m of Object.values(world.markets)) {
    if (!(FOOD_LINKS as readonly string[]).includes(m.kind)) continue;
    const row = out[m.kind as FoodLink];
    row.businesses += 1;
    row.staff += staffCount(m);
    row.target += foodStaffTarget(m, world.markets, world.people) ?? 0;
    row.stock += m.stock;
    if (m.stock === 0) row.empty += 1;
    if (m.wrecked) row.wrecked += 1;
    row.cash += m.cash;
    row.profit += m.profitHistory[m.profitHistory.length - 1] ?? 0;
  }
  return out;
}
