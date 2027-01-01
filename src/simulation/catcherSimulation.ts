/**
 * Catchers (the user, 2026-12-04; see docs/CREATURES.md): a self-employed
 * career, like joining a gang.
 *
 * - **Or leaving a job for it:** now and then a worker weighs their wage
 *   against what catching earns (`catcherEarnings`), the same way gangs
 *   tempt them; if catching pays better and a creature store within reach has
 *   room, they walk out and go catching.
 * - **Taking it up:** someone out of work and nearly out of money weighs it
 *   alongside looking for work, crime and moving away, if a creature store within
 *   reach (their town or the nearest few) has room in its pens, and their
 *   town isn't already full of catchers. The bold like it best: it means
 *   going out into the grass.
 * - **Each day** a catcher goes out up to twice. Each time they buy a creature
 *   food at their town's creature store (1 coin) if there is one and they can
 *   afford it, or make do with scraps, and may catch a wild creature.
 * - **Selling:** they sell what they caught to the nearest creature store with room
 *   in its pens and the money to pay (their own town's first, then the
 *   nearest few towns'), at the store's price (see creatureStoreSimulation.ts).
 *   What they can't sell they keep, up to a few; with their hands full they
 *   don't go out.
 * - **Giving up:** a catcher who can't afford even one food, or whose hands
 *   are full with nowhere to sell, may give it up and go back to looking for
 *   work, keeping whatever they hadn't sold.
 *
 * The player catches by hand, in battle, and sells at the store the same way.
 */

import { createCreature, type Creature } from '../creatures/creature';
import { CREATURES } from '../creatures/creatures';
import { ELEMENT_FOOD_IDS, ITEMS, type FoodId } from '../creatures/items';
import { storeOffer } from './creatureStoreSimulation';

// (The CATCHER_RULES settings are in config/economy.ts.)
import { CATCHER_RULES } from '../config/economy';
export { CATCHER_RULES };

/** What a catcher can expect to make a day when everything sells: the catches at the store's price, less the food. */
export function catcherEarnings(): number {
  const catches = (CATCHER_RULES.tripsPerDay * CATCHER_RULES.catchPercentWithFood) / 100;
  const level = CATCHER_RULES.catchLevel;
  const each = storeOffer({ speciesId: 'rhino', level, attack: level, health: level });
  return catches * each - CATCHER_RULES.tripsPerDay * ITEMS['fire-food'].price;
}

/** How appealing catching is to someone struggling, beside the other career choices (see careerSimulation.ts). */
export function catchingScore(nerve: number): number {
  return 0.3 + 1.5 * nerve;
}

/** The food a catcher buys for a trip: any of the four, since they don't know what they'll meet. */
export function foodForTrip(roll: () => number): FoodId {
  return ELEMENT_FOOD_IDS[Math.min(ELEMENT_FOOD_IDS.length - 1, Math.floor(roll() * ELEMENT_FOOD_IDS.length))];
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
