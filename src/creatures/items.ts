/**
 * What creature stores sell (the user, 2026-12-04; see docs/CREATURES.md):
 *
 * - **4 creature foods**, one per element, for winning over wild creatures.
 *   A food of the creature's own element doubles the chance it eats (see
 *   recruit.ts). 1 coin each.
 * - **Medicine** heals one creature fully, anywhere. 3 coins.
 * - **Revives** bring a knocked-out creature back at half health. 5 coins.
 *
 * Free food scraps stay, but they're half as tempting as before.
 */

import type { ElementType } from './elements';

export type FoodId = 'fire-food' | 'water-food' | 'earth-food' | 'air-food';
export type ItemId = FoodId | 'medicine' | 'revive';

/** How many of each item someone carries. Missing means none. */
export type Inventory = Partial<Record<ItemId, number>>;

export interface ItemInfo {
  name: string;
  /** What a creature store charges for one. */
  price: number;
  /** For a food, the element it's made for. */
  element?: ElementType;
}

/** Every item, in the order stores list them. */
export const ITEM_IDS: readonly ItemId[] = ['fire-food', 'water-food', 'earth-food', 'air-food', 'medicine', 'revive'];

export const FOOD_IDS: readonly FoodId[] = ['fire-food', 'water-food', 'earth-food', 'air-food'];

export const ITEMS: Readonly<Record<ItemId, ItemInfo>> = {
  'fire-food': { name: 'Fire food', price: 1, element: 'fire' },
  'water-food': { name: 'Water food', price: 1, element: 'water' },
  'earth-food': { name: 'Earth food', price: 1, element: 'earth' },
  'air-food': { name: 'Air food', price: 1, element: 'air' },
  medicine: { name: 'Medicine', price: 3 },
  revive: { name: 'Revive', price: 5 },
};

/** A revived creature comes back with this share of its full health, in percent (at least 1). */
export const REVIVE_HEALTH_PERCENT = 50;

export function isItemId(id: unknown): id is ItemId {
  return typeof id === 'string' && (ITEM_IDS as readonly string[]).includes(id);
}

/** How many of an item someone has. */
export function countOf(inventory: Inventory | undefined, item: ItemId): number {
  return inventory?.[item] ?? 0;
}

/** The inventory with `change` more (or fewer) of an item. Never goes below 0; items at 0 drop out. */
export function withItem(inventory: Inventory | undefined, item: ItemId, change: number): Inventory {
  const count = countOf(inventory, item) + change;
  if (count < 0) throw new Error(`Not enough ${item}`);
  const next: Inventory = { ...inventory };
  if (count === 0) delete next[item];
  else next[item] = count;
  return next;
}
