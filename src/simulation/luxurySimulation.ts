/**
 * Luxury stores (the user's design, 2026-12-02): somewhere for people with
 * money to spend it on something other than food, so savings flow back
 * down as wages.
 *
 * - A luxury store is a business like any other (a FoodMarketState of kind
 *   'luxury', in a storefront): one in every suburb and two in every city.
 *   Farm folk shop at the nearest.
 * - **It makes its own goods** for now: the owner and each worker craft
 *   `craftPerPerson` items a day in the back, up to `maxStock`. Its costs
 *   are its rent and wages. (Once mines and factories exist, stores will
 *   buy from them instead.)
 * - **Prices** are `priceMultiple` times the town's usual food price,
 *   fixed for now.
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

import type { FoodMarketState } from './foodMarketSimulation';
import type { Traits } from './people';
import type { TownType } from '../world/townTypes';

export const LUXURY_RULES = {
  /** A luxury item costs this many times the town's usual food price. */
  priceMultiple: 10,
  /** Items the owner and each worker make a day. */
  craftPerPerson: 1,
  /** The most a store keeps on its shelves. */
  maxStock: 10,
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
} as const;

/** What a luxury item costs in a town whose usual food price is this. */
export function luxuryPrice(foodPrice: number): number {
  return foodPrice * LUXURY_RULES.priceMultiple;
}

/** A store's day at the workbench: the owner and each worker make their items, up to a full shelf. */
export function craft(store: FoodMarketState): FoodMarketState {
  const made = LUXURY_RULES.craftPerPerson * (1 + store.workers.length);
  return { ...store, stock: Math.min(LUXURY_RULES.maxStock, store.stock + made) };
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
