/**
 * Catchers (the user, 2026-12-04; see docs/CREATURES.md): a self-employed
 * career, like joining a gang.
 *
 * - **Or leaving a job for it:** now and then a worker weighs their wage
 *   against what catching earns (`catcherEarnings`), the same way gangs
 *   tempt them; if catching pays better and a breeder within reach has
 *   room, they walk out and go catching.
 * - **Taking it up:** someone out of work and nearly out of money weighs it
 *   alongside looking for work, crime and moving away, if a breeder within
 *   reach (their town or the nearest few) has room in its pens, and their
 *   town isn't already full of catchers. The bold like it best: it means
 *   going out into the grass.
 * - **Each day** a catcher goes out up to twice. Each time they buy a creature
 *   food at their town's creature store (1 coin) if there is one and they can
 *   afford it, or make do with scraps, and may catch a wild creature.
 * - **Selling:** they sell what they caught to the nearest breeder with room
 *   in its pens and the money to pay (their own town's first, then the
 *   nearest few towns'), at the breeder's price (see breederSimulation.ts).
 *   What they can't sell they keep, up to a few; with their hands full they
 *   don't go out.
 * - **Giving up:** a catcher who can't afford even one food, or whose hands
 *   are full with nowhere to sell, may give it up and go back to looking for
 *   work, keeping whatever they hadn't sold.
 *
 * The player catches by hand, in battle, and sells at the breeder the same way.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { CREATURES } from '../creatures/creatures';
import { FOOD_IDS, ITEMS, type FoodId } from '../creatures/items';
import { breederOffer } from './breederSimulation';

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
  /** Besides their own, how many of the nearest towns' breeders a catcher will sell to. */
  nearbyTowns: 3,
  /** A catcher with less than this (the price of a food) may give it up... */
  giveUpBelowCoins: 1,
  /** ...with this chance, in percent, on a given day. */
  giveUpChancePercent: 20,
  /** A catcher whose hands are full with nowhere to sell waits for the pens to empty, giving up with this chance a day. */
  stuckGiveUpChancePercent: 5,
  /** A worker only leaves a job for catching when a breeder within reach has at most this many creatures in its pens (it's short of stock). */
  shortOfStockAtMost: 3,
} as const;

/** What a catcher can expect to make a day when everything sells: the catches at the breeder's price, less the food. */
export function catcherEarnings(): number {
  const catches = (CATCHER_RULES.tripsPerDay * CATCHER_RULES.catchPercentWithFood) / 100;
  const level = CATCHER_RULES.catchLevel;
  const each = breederOffer({ speciesId: 'rhino', level, attack: level, health: level });
  return catches * each - CATCHER_RULES.tripsPerDay * ITEMS['fire-food'].price;
}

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
