/**
 * Luxury stores (the user's design, 2026-12-02): somewhere for people with
 * money to spend it on something other than food, so savings flow back
 * down as wages.
 *
 * - A luxury store is a business like any other (a FoodMarketState of kind
 *   'luxury', in a storefront): one in every suburb and two in every city.
 *   Farm folk shop at the nearest.
 * - **It sells one line** (gold, silver or gems: a jeweller, silversmith or
 *   gem dealer), filling its shelves, up to `maxStock`, from its line's
 *   factories (see industrySimulation.ts). Until 2026-12-02 stores made
 *   their own goods in the back.
 * - **Prices** start at `priceMultiple` times the town's usual food price
 *   (the list price), and then compete (the user's design, 2026-12-02):
 *   buyers lean towards the cheaper stores in reach (`luxuryAppeal`), and
 *   each day an owner who sold out raises the price, one who sold nothing
 *   cuts it, and one outsold by a cheaper luxury store in town (of any
 *   line: buyers take any) comes down to its price (`nextLuxuryPrice`), never below what a piece
 *   costs from the factory plus `minMarginPercent`, nor above
 *   `maxPricePercent` of the list price.
 * - **Who buys:** anyone with savings (cash and bank) above
 *   `comfortableSavings` spends some of what's above it each day: each day
 *   they buy an item with the chance that spends that share. How big a
 *   share depends on the person (the user, 2026-12-02): from
 *   `minSpendPercent` for the timid and content to `maxSpendPercent` for
 *   the ambitious and bold (the average of their ambition and nerve). So
 *   it's mostly the rich, the richer the more often, and the showy most.
 * - Each item sold pays the council its sales tax, as a food shop's does.
 * - **Competition** (rather than higher wages, the user's rule for curbing
 *   wealth): while a town's luxury stores all do very well
 *   (`competitorAtProfitMultiple` times the hiring line), someone opens
 *   another in an empty storefront there, and buyers split between them.
 */

import type { Traits } from './people';
import type { TownType } from '../world/townTypes';

export const LUXURY_RULES = {
  /** A luxury item costs this many times the town's usual food price. */
  priceMultiple: 10,
  /** The most a store keeps on its shelves. */
  maxStock: 20,
  /** People spend only from savings above this. */
  comfortableSavings: 200,
  /** Of their savings above that, the share someone spends on luxuries a day: from this, for the least ambitious and bold... */
  minSpendPercent: 1,
  /** ...to this, for the most. */
  maxSpendPercent: 25,
  /** A town's luxury stores all making this many times the hiring line a day on average draw a competitor into an empty storefront. */
  competitorAtProfitMultiple: 3,
  /** How many luxury stores each kind of town starts with (and keeps: an empty storefront opens as one while it has fewer). */
  storesPerTown: { rural: 0, suburban: 1, urban: 2 } as Readonly<Record<TownType, number>>,
  /** How far an owner moves the price in a day, in percent. */
  priceStepPercent: 5,
  /** An owner never sells below what a piece costs from the factory plus this much, in percent. */
  minMarginPercent: 20,
  /** Nor above this share of the list price, in percent: a store that sells out can win back a cut, but not charge more than list (with so few rivals yet, more would only be a local monopoly's windfall). */
  maxPricePercent: 100,
} as const;

/** What a luxury item costs in a town whose usual food price is this. */
export function luxuryPrice(foodPrice: number): number {
  return foodPrice * LUXURY_RULES.priceMultiple;
}

/** How much a store's price draws buyers, against the other stores in reach: the cheaper, the more (as one over the price squared). */
export function luxuryAppeal(price: number): number {
  return price <= 0 ? 0 : 1 / (price * price);
}

/** How a luxury store's day went, as its owner sees it when setting tomorrow's price. */
export interface LuxuryDay {
  /** Pieces sold today. */
  sold: number;
  /** Pieces left on the shelves at the end of the day. */
  unsold: number;
  /** The cheapest other luxury store in town, if there is one: its price and what it sold today. */
  rival: { price: number; sold: number } | null;
}

/**
 * Tomorrow's price for a luxury store at `price`, whose list price is
 * `list` and whose pieces cost `cost` each from the factory. Sold out: up
 * a step. Outsold by a cheaper rival in town: down to the rival's price. Sold nothing with goods on the shelves: down a step (empty
 * shelves are the factory's doing, not the price's). Otherwise as it is. Always between
 * cost plus the minimum margin and the most over list.
 */
export function nextLuxuryPrice(price: number, list: number, cost: number, day: LuxuryDay): number {
  const step = LUXURY_RULES.priceStepPercent / 100;
  let next = price;
  if (day.sold > 0 && day.unsold === 0) next = price * (1 + step);
  else if (day.rival && day.rival.price < price && day.rival.sold > day.sold) next = day.rival.price;
  else if (day.sold === 0 && day.unsold > 0) next = price * (1 - step);
  const floor = Math.ceil((cost * (100 + LUXURY_RULES.minMarginPercent)) / 100);
  const ceiling = Math.floor((list * LUXURY_RULES.maxPricePercent) / 100);
  return Math.max(floor, Math.min(ceiling, Math.round(next)));
}

/** The share of their spare savings someone spends on luxuries a day, in percent: the more ambitious and bold, the more. */
export function luxurySpendPercent(traits: Traits): number {
  const showiness = (traits.ambition + traits.nerve) / 2;
  return LUXURY_RULES.minSpendPercent + (LUXURY_RULES.maxSpendPercent - LUXURY_RULES.minSpendPercent) * showiness;
}

/** The chance today that someone with these savings and ways buys an item at this price: what they'd spend, over the price (at most certain). */
export function buyLuxuryChance(savings: number, price: number, traits: Traits): number {
  const excess = savings - LUXURY_RULES.comfortableSavings;
  if (excess <= 0 || price <= 0) return 0;
  return Math.min(1, (excess * luxurySpendPercent(traits)) / 100 / price);
}
