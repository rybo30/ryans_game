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
 *   `comfortableSavings` spends about `spendPercent` of what's above it
 *   each day: each day they buy an item with that chance (the share of the
 *   excess they'd spend, over the price). So it's mostly the rich, and the
 *   richer they are, the more often.
 * - Each item sold pays the council its sales tax, as a food shop's does.
 * - **Competition** (rather than higher wages, the user's rule for curbing
 *   wealth): while a town's luxury stores all do very well
 *   (`competitorAtProfitMultiple` times the hiring line), someone opens
 *   another in an empty storefront there, and buyers split between them.
 */

import type { FoodMarketState } from './foodMarketSimulation';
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
  /** Of their savings above that, the share people spend on luxuries a day, on average. */
  spendPercent: 1,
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

/** The chance today that someone with these savings buys an item at this price: what they'd spend, over the price (at most certain). */
export function buyLuxuryChance(savings: number, price: number): number {
  const excess = savings - LUXURY_RULES.comfortableSavings;
  if (excess <= 0 || price <= 0) return 0;
  return Math.min(1, (excess * LUXURY_RULES.spendPercent) / 100 / price);
}
