/**
 * Catchers (the user, 2026-12-04; see docs/CREATURES.md): a self-employed
 * career, like joining a gang.
 *
 * - **Taking it up:** someone out of work and nearly out of money weighs it
 *   alongside looking for work, crime and moving away, if their town has a
 *   breeder to sell to and isn't already full of catchers. The bold like it
 *   best: it means going out into the grass.
 * - **Each day** a catcher goes out up to twice. Each time they buy a creature
 *   food at their town's creature store (1 coin) if there is one and they can
 *   afford it, or make do with scraps, and may catch a wild creature.
 * - **Selling:** they sell what they caught to their town's breeder, at half
 *   its list price, while the pens have room and the breeder can pay. What
 *   they can't sell they keep, up to a few; with their hands full they don't
 *   go out.
 * - **Giving up:** a catcher who can't afford even one food may give it up
 *   and go back to looking for work, keeping whatever they hadn't sold.
 *
 * The player catches by hand, in battle, and sells at the breeder the same way.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { CREATURES } from '../creatures/creatures';
import { FOOD_IDS, type FoodId } from '../creatures/items';

export const CATCHER_RULES = {
  /** Trips into the grass a day. */
  tripsPerDay: 2,
  /** The chance, in percent, of catching something on a trip with store food. */
  catchPercentWithFood: 40,
  /** ...and with only scraps. */
  catchPercentWithScraps: 20,
  /** The level of what they catch: wild creatures near town (see wildCreatures.ts). */
  catchLevel: 4,
  /** The most unsold creatures a catcher keeps; with this many they stay home. */
  maxKept: 3,
  /** The most catchers a town supports. */
  maxPerTown: 4,
  /** A catcher with less than this (the price of a food) may give it up... */
  giveUpBelowCoins: 1,
  /** ...with this chance, in percent, on a given day. */
  giveUpChancePercent: 20,
} as const;

/** How appealing catching is to someone struggling, beside the other career choices (see careerSimulation.ts). */
export function catchingScore(nerve: number): number {
  return 0.3 + 1.5 * nerve;
}

/** The food a catcher buys for a trip: any of the four, since they don't know what they'll meet. */
export function foodForTrip(roll: () => number): FoodId {
  return FOOD_IDS[Math.min(FOOD_IDS.length - 1, Math.floor(roll() * FOOD_IDS.length))];
}

/** Whether a trip into the grass brings back a creature. */
export function catchesSomething(withFood: boolean, roll: () => number): boolean {
  return roll() * 100 < (withFood ? CATCHER_RULES.catchPercentWithFood : CATCHER_RULES.catchPercentWithScraps);
}

/** A freshly caught wild creature: any species, at the level found near town, at full health. */
export function caughtCreature(roll: () => number): Creature {
  const species = CREATURES[Math.min(CREATURES.length - 1, Math.floor(roll() * CREATURES.length))];
  const creature = createCreature(species);
  const level = CATCHER_RULES.catchLevel;
  return { ...creature, level, attack: level, health: level, exp: 0 };
}
