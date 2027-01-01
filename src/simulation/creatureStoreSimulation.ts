/**
 * Creature stores (the user, 2026-12-04; see docs/CREATURES.md):
 *
 * - **One in every town**, each a private business (kind 'creatureStore', in
 *   a storefront) that anyone can open: an empty storefront in a town with
 *   none opens as one, after a vet.
 * - It sells the 4 creature foods, medicine and revives (see
 *   creatures/items.ts) at fixed prices, as many as anyone wants.
 * - **Competition** (the user, 2026-12-31): while a town's stores all earn
 *   very well, another may open there, and the town's stores share its
 *   customers out evenly (`storeFor`).
 * - **Creatures** (the user, 2026-12-31; breeders sold them before). A store buys any creature and sells creatures of any
 *   level, at list price (see creatures/pricing.ts). The seller gets three quarters of it: at once for a cheap creature,
 *   which goes in the store's pens (`FoodMarketState.pens`). A dear one goes on display for its owner (`consigned`), who is
 *   paid when it sells; the store keeps the rest as its cut. Catchers, owners short of money and the player sell here.
 * - **No supplier** for the rest: like a vet, its only costs are rent and staff. It takes
 *   someone on when more come in than its hands see to, and lets them go
 *   when it's quiet.
 */

import type { Creature } from '../creatures/creature';
import { creatureValue } from '../creatures/pricing';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import type { MovingStaff } from './workSimulation';

// (The CREATURE_STORE_RULES settings are in config/economy.ts.)
import { CREATURE_STORE_RULES } from '../config/economy';
export { CREATURE_STORE_RULES };

/** How a creature store staffs up and down. */
export const CREATURE_STORE_STAFF: MovingStaff = {
  maxStaff: CREATURE_STORE_RULES.maxStaff,
  daysBetweenChanges: CREATURE_STORE_RULES.daysBetweenChanges,
  idleToLetGo: CREATURE_STORE_RULES.idleToLetGo,
};

/** A new creature store, with empty pens. Food, medicine and revives are always on the shelf. */
export function createCreatureStore(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'creatureStore'), stock: 0, pens: [] };
}

/** The store someone shops at, of those open in their town (always the same one, until one opens or closes); null if there are none. */
export function storeFor(personId: string, storeIds: readonly string[]): string | null {
  if (storeIds.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < personId.length; i++) hash = (hash * 31 + personId.charCodeAt(i)) >>> 0;
  return storeIds[hash % storeIds.length];
}

/** Customers a store's people see to in a day before it wants help. */
export function storeHands(store: FoodMarketState): number {
  return (store.workers.length + 1) * CREATURE_STORE_RULES.customersPerHand;
}

/** A creature on display at a store, for the person who owns it. */
export interface Consigned {
  creature: Creature;
  sellerId: string;
  /** The day it went on display. */
  since: number;
}

/** The creatures in a store: its own, and the ones on display for other people. */
export type CreatureStock = Pick<FoodMarketState, 'pens' | 'consigned'>;

/** A creature for sale. Its `index` counts through the pens, then the display. */
export interface ForSale {
  index: number;
  creature: Creature;
  price: number;
  /** Whose it is, if it's on display for somebody. */
  sellerId?: string;
}

/** What someone gets for a creature: three quarters of its list price, at once or when it sells. */
export function storeOffer(creature: Creature): number {
  return Math.floor((creatureValue(creature) * CREATURE_STORE_RULES.buysAtPercent) / 100);
}

/** Whether a store buys a creature outright; a dearer one goes on display. */
export const boughtOutright = (creature: Creature): boolean => creatureValue(creature) <= CREATURE_STORE_RULES.cashUpToPrice;

/** What a store asks for a creature of its own: its list price, higher the more of its pens are empty. */
export function storePrice(creature: Creature, penCount = 0): number {
  const emptyPens = Math.max(0, CREATURE_STORE_RULES.pens - penCount);
  return Math.floor((creatureValue(creature) * (100 + emptyPens * CREATURE_STORE_RULES.emptyPenPercent)) / 100);
}

export const penRoom = (stock: CreatureStock): boolean => (stock.pens?.length ?? 0) < CREATURE_STORE_RULES.pens;
export const displayRoom = (stock: CreatureStock): boolean => (stock.consigned?.length ?? 0) < CREATURE_STORE_RULES.displaySpaces;

/** Every creature for sale in a store. */
export function saleList(stock: CreatureStock): ForSale[] {
  const pens = stock.pens ?? [];
  return [
    ...pens.map((creature, index) => ({ index, creature, price: storePrice(creature, pens.length) })),
    ...(stock.consigned ?? []).map(({ creature, sellerId }, i) => ({ index: pens.length + i, creature, price: creatureValue(creature), sellerId })),
  ];
}

/** The store's creatures with one more in the pens, or on display for `consigned.sellerId`. */
export const withPenned = (stock: CreatureStock, creature: Creature): CreatureStock => ({ ...stock, pens: [...(stock.pens ?? []), creature] });
export const withConsigned = (stock: CreatureStock, consigned: Consigned): CreatureStock => ({ ...stock, consigned: [...(stock.consigned ?? []), consigned] });

/** The store's creatures without the one at `index` in its sale list. */
export function withoutCreature(stock: CreatureStock, index: number): CreatureStock {
  const pens = stock.pens ?? [];
  if (index < pens.length) return { ...stock, pens: pens.filter((_, i) => i !== index) };
  const consigned = (stock.consigned ?? []).filter((_, i) => i !== index - pens.length);
  return { pens, consigned: consigned.length > 0 ? consigned : undefined };
}

/** How a sale's price is split: the seller's part (nothing for the store's own creature), and the store's. */
export function splitSale(sale: ForSale): { seller: number; store: number } {
  const seller = sale.sellerId === undefined ? 0 : storeOffer(sale.creature);
  return { seller, store: sale.price - seller };
}
