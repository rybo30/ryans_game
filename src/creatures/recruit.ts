import type { Creature } from './creature';

/** A wild creature with less health than this always eats food it's offered. */
export const ALWAYS_EATS_BELOW_HEALTH = 3;

/** Chance, as a percentage, that a wild creature at full health eats. */
export const FULL_HEALTH_EAT_PERCENT = 10;

/** Chance, as a percentage, that a creature with almost no health left eats. */
export const NEARLY_BEATEN_EAT_PERCENT = 90;

/**
 * How likely a wild creature is to eat the food scraps the player puts out,
 * as a whole-number percentage. Hungry, hurt creatures are easier to win
 * over: the chance rises from 10% at full health toward 90% as health drops,
 * and is 100% below 3 health.
 */
export function eatChancePercent(creature: Creature): number {
  if (creature.health < ALWAYS_EATS_BELOW_HEALTH) return 100;
  const missing = Math.max(0, creature.level - creature.health) / creature.level;
  return Math.round(FULL_HEALTH_EAT_PERCENT + (NEARLY_BEATEN_EAT_PERCENT - FULL_HEALTH_EAT_PERCENT) * missing);
}

/** Rolls whether the creature eats. `random` works like Math.random. */
export function willEat(creature: Creature, random: () => number = Math.random): boolean {
  return random() * 100 < eatChancePercent(creature);
}
