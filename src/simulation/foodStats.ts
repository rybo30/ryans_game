/**
 * Food chain statistics for the world report (2026-12-09; reworked for the chain engine 2026-12-10).
 *
 * Two kinds of numbers:
 * - FLOWS: what happened in a day, added up over a year. Recorded inside endDay (world.ts), per link: farm,
 *   distributor (warehouse), depot and shop.
 * - SNAPSHOTS: where each link stood at the end of a year: how many there are, and how many workers they have against
 *   the workers the items they handle need (see chainEngine.ts).
 */
import type { WorldState } from './world';
import { FOOD_INDUSTRY, type IndustryRule } from '../config/economy';
import { linkFor, workersNeeded } from './chainEngine';

export const FOOD_LINKS = ['farm', 'distributor', 'depot', 'shop'] as const;
export type FoodLink = (typeof FOOD_LINKS)[number];

/** One link's flows over some days. Items are meals; coins are whole coins. */
export interface LinkFlow {
  /** Meals handled: grown, carried, carted or sold. */
  unitsOut: number;
  /** Coins taken: the link's share of what was spent at the shops. */
  coinsIn: number;
  /** Wages paid to the link's workers. */
  wages: number;
  /** Rent paid. */
  rent: number;
  /** Profit for the days added (the owner's share, after wages, rent and sales tax). */
  profit: number;
}

export type FoodFlows = Record<FoodLink, LinkFlow>;

const emptyFlow = (): LinkFlow => ({ unitsOut: 0, coinsIn: 0, wages: 0, rent: 0, profit: 0 });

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
  /** Workers employed. */
  staff: number;
  /** The workers the meals they handle need. */
  target: number;
  /** Businesses wrecked and waiting for repair. */
  wrecked: number;
  /** Cash held in the tills, across the link. */
  cash: number;
  /** Profit of the last day, across the link. */
  profit: number;
}

export type FoodSnapshot = Record<FoodLink, LinkSnapshot>;

export function foodSnapshot(world: WorldState): FoodSnapshot {
  return industrySnapshot(world, FOOD_INDUSTRY) as FoodSnapshot;
}

/** Each link of an industry at the end of a day, by the link's kind of business (see chainEngine.ts). */
export function industrySnapshot(world: WorldState, industry: IndustryRule): Record<string, LinkSnapshot> {
  const out: Record<string, LinkSnapshot> = Object.fromEntries(industry.links.map((l) => [l.kind, { businesses: 0, staff: 0, target: 0, wrecked: 0, cash: 0, profit: 0 }]));
  for (const m of Object.values(world.markets)) {
    const link = linkFor(industry, m);
    if (!link) continue;
    const row = out[link.kind];
    row.businesses += 1;
    row.staff += m.workers.length;
    row.target += m.wrecked ? 0 : workersNeeded(link, m.handled ?? 0);
    if (m.wrecked) row.wrecked += 1;
    row.cash += m.cash;
    row.profit += m.profitHistory[m.profitHistory.length - 1] ?? 0;
  }
  return out;
}
