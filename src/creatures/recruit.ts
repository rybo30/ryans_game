import type { Creature } from './creature';
import { getSpecies } from './creatures';
import { ITEMS, type FoodId } from './items';

/** A wild creature with less health than this always eats food it's offered, even scraps. */
export const ALWAYS_EATS_BELOW_HEALTH = 3;

/** Chance, as a percentage, that a wild creature at full health eats store food. */
export const FULL_HEALTH_EAT_PERCENT = 10;

/** Chance, as a percentage, that a creature with almost no health left eats store food. */
export const NEARLY_BEATEN_EAT_PERCENT = 90;

/** Food of a creature's own element doubles the chance it eats, up to this (the user, 2026-12-04). */
export const MATCHING_FOOD_CAP_PERCENT = 95;

/** Chance, as a percentage, that a Legendary that has been worn down eats the researcher's special food (the user, 2026-12-22: super easy). */
export const SPECIAL_EAT_PERCENT = 75;

/** A Legendary won't eat until it has lost at least this share of its health, in percent (the user, 2026-12-27: never caught at full strength). */
export const WEAR_DOWN_PERCENT = 25;

/** The most health a Legendary can have left and still take the special food. */
export const eatsAtHealth = (creature: Creature) => Math.floor((creature.level * (100 - WEAR_DOWN_PERCENT)) / 100);

/** What the player puts out: free scraps, a food from a creature store, or the researcher's special food (only for a Legendary, story/firstLegendary.ts). */
export type Food = 'scraps' | 'special' | FoodId;

/**
 * How likely a wild creature is to eat what the player puts out, as a
 * whole-number percentage. Hungry, hurt creatures are easier to win over:
 * for store food the chance rises from 10% at full health toward 90% as
 * health drops. Food of the creature's own element doubles that (at most
 * 95%); free scraps halve it. Below 3 health it eats anything. A creature
 * with a fixed `catchPercent` (the Lagoon's guardian) eats at that chance.
 */
export function eatChancePercent(creature: Creature, food: Food = 'scraps'): number {
  if (creature.catchPercent !== undefined) return creature.catchPercent;
  if (creature.health < ALWAYS_EATS_BELOW_HEALTH) return 100;
  if (food === 'special') return creature.health <= eatsAtHealth(creature) ? SPECIAL_EAT_PERCENT : 0;
  const missing = Math.max(0, creature.level - creature.health) / creature.level;
  const base = FULL_HEALTH_EAT_PERCENT + (NEARLY_BEATEN_EAT_PERCENT - FULL_HEALTH_EAT_PERCENT) * missing;
  if (food === 'scraps') return Math.round(base / 2);
  if (ITEMS[food].element === getSpecies(creature.speciesId).type) return Math.min(MATCHING_FOOD_CAP_PERCENT, Math.round(base * 2));
  return Math.round(base);
}

/** Rolls whether the creature eats. `random` works like Math.random. */
export function willEat(creature: Creature, food: Food = 'scraps', random: () => number = Math.random): boolean {
  return random() * 100 < eatChancePercent(creature, food);
}
