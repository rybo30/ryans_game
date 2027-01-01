/**
 * What people buy for their creatures (the user, 2026-12-04, and ten more on
 * 2026-12-31; see docs/GOODS.md). Creature stores sell foods, healing and
 * treats; fighting pits sell what fighters take on fight night.
 *
 * - **Foods** win over wild creatures (see recruit.ts). Each of the four is
 *   twice as tempting to its own element; Mega Food is twice as tempting
 *   again, to any. Free scraps are half as tempting.
 * - **Healing:** a Bandage and a Patch give back some health, Medicine all of
 *   it. Big Medicine does too, and in a battle it doesn't cost the turn.
 * - **Revives** wake a knocked-out creature, at half health or full.
 * - **A Training Treat** gives experience, up to a level.
 * - **Battle helps** (`HelpId`) last one battle, and don't cost the turn.
 *   A creature can have one of each in a battle.
 */

import { tenTimes } from '../config/realAmerica';
import type { ElementType } from './elements';
import { ITEM_RULES } from '../config/economy';
export { ITEM_RULES };

export type FoodId = 'fire-food' | 'water-food' | 'earth-food' | 'air-food' | 'mega-food';
export type HealId = 'bandage' | 'patch' | 'medicine' | 'big-medicine';
export type ReviveId = 'revive' | 'full-revive';
/** Taken by one creature, for one battle. */
export type HelpId = 'tourniquet' | 'shuffle-truffle' | 'cold-cuts' | 'special-sauce';
export type ItemId = FoodId | HealId | ReviveId | HelpId | 'training-treat';

/** How many of each item someone carries. Missing means none. */
export type Inventory = Partial<Record<ItemId, number>>;

export interface ItemInfo {
  name: string;
  /** What a shop charges for one. */
  price: number;
  soldAt: 'store' | 'pit';
  /** What it does, in a few words. */
  does: string;
  /** For a food, the element it's made for. */
  element?: ElementType;
}

export const FOOD_IDS: readonly FoodId[] = ['fire-food', 'water-food', 'earth-food', 'air-food', 'mega-food'];
/** The four foods made for one element. */
export const ELEMENT_FOOD_IDS: readonly FoodId[] = FOOD_IDS.filter((f) => f !== 'mega-food');
/** Weakest first. */
export const HEAL_IDS: readonly HealId[] = ['bandage', 'patch', 'medicine', 'big-medicine'];
export const REVIVE_IDS: readonly ReviveId[] = ['revive', 'full-revive'];
export const HELP_IDS: readonly HelpId[] = ['tourniquet', 'shuffle-truffle', 'cold-cuts', 'special-sauce'];

/** Every item, in the order shops list them. */
export const ITEM_IDS: readonly ItemId[] = [...FOOD_IDS, ...HEAL_IDS, ...REVIVE_IDS, 'training-treat', ...HELP_IDS];

export const ITEMS: Readonly<Record<ItemId, ItemInfo>> = {
  'fire-food': { name: 'Fire food', price: 1, soldAt: 'store', does: 'tempts Fire creatures', element: 'fire' },
  'water-food': { name: 'Water food', price: 1, soldAt: 'store', does: 'tempts Water creatures', element: 'water' },
  'earth-food': { name: 'Earth food', price: 1, soldAt: 'store', does: 'tempts Earth creatures', element: 'earth' },
  'air-food': { name: 'Air food', price: 1, soldAt: 'store', does: 'tempts Air creatures', element: 'air' },
  'mega-food': { name: 'Mega Food', price: 50, soldAt: 'store', does: 'tempts anything, twice as well' },
  bandage: { name: 'Bandage', price: 5, soldAt: 'store', does: `heals ${ITEM_RULES.bandageHealth}` },
  patch: { name: 'Patch', price: 12, soldAt: 'store', does: `heals ${ITEM_RULES.patchHealth}` },
  medicine: { name: 'Medicine', price: 20, soldAt: 'store', does: 'heals fully' },
  'big-medicine': { name: 'Big Medicine', price: 25, soldAt: 'store', does: 'heals fully, free turn in battle' },
  revive: { name: 'Revive', price: 25, soldAt: 'store', does: 'wakes one at half health' },
  'full-revive': { name: 'Full Revive', price: 50, soldAt: 'store', does: 'wakes one at full health' },
  'training-treat': { name: 'Training Treat', price: 50, soldAt: 'store', does: `+${ITEM_RULES.treatExperience} experience, to level ${ITEM_RULES.treatTopLevel}` },
  tourniquet: { name: 'Tourniquet', price: 25, soldAt: 'store', does: `can't be hurt for ${ITEM_RULES.tourniquetTurns} turns` },
  'shuffle-truffle': { name: 'Cassius Shuffle Truffle', price: 50, soldAt: 'pit', does: `dodges ${ITEM_RULES.dodgePercent}% of attacks` },
  'cold-cuts': { name: 'Tyson Spicy Cold Cuts', price: 50, soldAt: 'pit', does: `hits ${ITEM_RULES.strongerPercent}% harder` },
  'special-sauce': { name: 'Big Dawg Special Sauce', price: 25, soldAt: 'pit', does: 'nothing is super effective on it' },
};

// (Ten times as much in Real America.)
for (const item of Object.values(ITEMS)) tenTimes(item, 'price');

/** The health a healing item leaves a creature with. */
export function healthAfter(item: HealId, creature: { health: number; level: number }): number {
  const gives = item === 'bandage' ? ITEM_RULES.bandageHealth : item === 'patch' ? ITEM_RULES.patchHealth : creature.level;
  return Math.min(creature.level, creature.health + gives);
}

/** The health a creature wakes with. */
export function healthRevived(item: ReviveId, level: number): number {
  return item === 'full-revive' ? level : Math.max(1, Math.floor((level * REVIVE_HEALTH_PERCENT) / 100));
}

export const isHealId = (id: string): id is HealId => (HEAL_IDS as readonly string[]).includes(id);
export const isHelpId = (id: string): id is HelpId => (HELP_IDS as readonly string[]).includes(id);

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
