/**
 * What creature owners buy at the creature store each day (the user,
 * 2026-12-31: "have owners buy items based on their NPC ratings", and those
 * with more creatures buy more). Every creature is looked at on its own:
 *
 * - **Knocked out:** a revive, which the ruthless put off (half health back).
 * - **Hurt:** a medicine, which the bold put off (healed fully). Vets see a
 *   town's hurt creatures first each day, so it's mostly for towns without.
 * - **Food:** one for each creature on its feet, more often from the
 *   ambitious, who want winners. The rest get scraps that day.
 *
 * All as far as their money goes, in that order. Pure, no Phaser code.
 */

import type { Creature } from '../creatures/creature';
import { ITEMS, REVIVE_HEALTH_PERCENT } from '../creatures/items';
import { CREATURE_OWNER_RULES } from '../config/economy';
import type { Traits } from './people';
import { isHurt } from './vetSimulation';

/** How likely an owner is to buy each thing for a creature that could do with it, on a given day (0 to 1). */
export function shoppingChances(traits: Traits): { food: number; medicine: number; revive: number } {
  const least = CREATURE_OWNER_RULES.leastCarePercent / 100;
  const by = (rating: number) => least + (1 - least) * Math.min(1, Math.max(0, rating));
  return { food: by(traits.ambition), medicine: by(1 - traits.nerve), revive: by(1 - traits.ruthlessness) };
}

/** An owner's shopping for the day: their creatures as it leaves them (in the order given), and what it came to. */
export function shopForCreatures(creatures: readonly Creature[], traits: Traits, money: number, roll: () => number): { creatures: Creature[]; paid: number } {
  const chances = shoppingChances(traits);
  let left = Math.max(0, money);
  const buys = (chance: number, price: number): boolean => {
    if (roll() >= chance || left < price) return false;
    left -= price;
    return true;
  };
  const treated = creatures.map((c) => {
    if (c.health <= 0) return buys(chances.revive, ITEMS.revive.price) ? { ...c, health: Math.max(1, Math.floor((c.level * REVIVE_HEALTH_PERCENT) / 100)) } : c;
    return isHurt(c) && buys(chances.medicine, ITEMS.medicine.price) ? { ...c, health: c.level } : c;
  });
  for (const c of treated) if (c.health > 0) buys(chances.food, ITEMS['fire-food'].price);
  return { creatures: treated, paid: Math.max(0, money) - left };
}
