import type { Creature } from './creature';
import { getSpecies, isLegendary } from './creatures';
import { ITEMS, type FoodId } from './items';

/** A wild creature with less health than this always eats food it's offered, even scraps. */
export const ALWAYS_EATS_BELOW_HEALTH = 3;

/** Chance, as a percentage, that a wild creature at full health eats store food. */
export const FULL_HEALTH_EAT_PERCENT = 10;

/** Chance, as a percentage, that a creature with almost no health left eats store food. */
export const NEARLY_BEATEN_EAT_PERCENT = 90;

/** Food of a creature's own element doubles the chance it eats, up to this (the user, 2026-12-04). */
export const MATCHING_FOOD_CAP_PERCENT = 95;

/** How many times as tempting as plain store food Mega Food is, to any creature: twice as good as the food made for it. */
export const MEGA_FOOD_TIMES = 4;

/** Chance, as a percentage, that a Legendary that has been worn down eats the researcher's special food (the user, 2026-12-22: super easy). */
export const SPECIAL_EAT_PERCENT = 75;

/** A Legendary won't eat until it has lost at least this share of its health, in percent (the user, 2026-12-27: never caught at full strength). */
export const WEAR_DOWN_PERCENT = 25;

/** The most health a Legendary can have left and still take the special food. */
export const eatsAtHealth = (creature: Creature) => Math.floor((creature.level * (100 - WEAR_DOWN_PERCENT)) / 100);

/**
 * A wild creature facing one of at least this many times its level is too
 * scared to refuse food (the user, 2026-12-31: a strong creature knocks a weak
 * one out in one hit, so it could never be worn down and caught).
 */
export const FULLY_INTIMIDATED_AT_TIMES_LEVEL = 3;

/** What the player puts out: free scraps, a food from a creature store, or the researcher's special food (only for a Legendary, story/firstLegendary.ts). */
export type Food = 'scraps' | 'special' | FoodId;

/**
 * How intimidated a wild creature is by the one facing it, from 0 (the same
 * level or lower) to 1 (FULLY_INTIMIDATED_AT_TIMES_LEVEL times its level or
 * more), rising evenly between. Legendaries, and creatures with a fixed
 * `catchPercent`, aren't scared of anyone.
 */
export function intimidation(creature: Creature, facingLevel: number): number {
  if (creature.catchPercent !== undefined || isLegendary(creature.speciesId)) return 0;
  const over = (facingLevel / creature.level - 1) / (FULLY_INTIMIDATED_AT_TIMES_LEVEL - 1);
  return Math.min(1, Math.max(0, over));
}

/**
 * How likely a wild creature is to eat what the player puts out, as a
 * whole-number percentage. Hungry, hurt creatures are easier to win over:
 * for store food the chance rises from 10% at full health toward 90% as
 * health drops. Food of the creature's own element doubles that (at most
 * 95%); Mega Food doubles it again, for any element; free scraps halve it. Below 3 health it eats anything. A creature
 * with a fixed `catchPercent` (the Lagoon's guardian) eats at that chance.
 *
 * `facingLevel` is the level of the player's creature in the fight.
 * Intimidation closes that share of the gap between the chance above and 100%.
 */
export function eatChancePercent(creature: Creature, food: Food, facingLevel: number): number {
  if (creature.catchPercent !== undefined) return creature.catchPercent;
  if (creature.health < ALWAYS_EATS_BELOW_HEALTH) return 100;
  if (food === 'special') return creature.health <= eatsAtHealth(creature) ? SPECIAL_EAT_PERCENT : 0;
  const calm = calmEatPercent(creature, food);
  return Math.round(calm + (100 - calm) * intimidation(creature, facingLevel));
}

/** The chance it eats, from its health and the food alone. */
function calmEatPercent(creature: Creature, food: Exclude<Food, 'special'>): number {
  const missing = Math.max(0, creature.level - creature.health) / creature.level;
  const base = FULL_HEALTH_EAT_PERCENT + (NEARLY_BEATEN_EAT_PERCENT - FULL_HEALTH_EAT_PERCENT) * missing;
  if (food === 'scraps') return Math.round(base / 2);
  if (food === 'mega-food') return Math.min(MATCHING_FOOD_CAP_PERCENT, Math.round(base * MEGA_FOOD_TIMES));
  if (ITEMS[food].element === getSpecies(creature.speciesId).type) return Math.min(MATCHING_FOOD_CAP_PERCENT, Math.round(base * 2));
  return Math.round(base);
}

/** Rolls whether the creature eats. `random` works like Math.random. */
export function willEat(creature: Creature, food: Food, facingLevel: number, random: () => number = Math.random): boolean {
  return random() * 100 < eatChancePercent(creature, food, facingLevel);
}
