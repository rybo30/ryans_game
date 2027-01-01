/**
 * What creature owners buy at the creature store each day (the user,
 * 2026-12-31: "have owners buy items based on their NPC ratings", and those
 * with more creatures buy more). Every creature is looked at on its own:
 *
 * - **Knocked out:** a revive, which the ruthless put off; a Full Revive for
 *   a strong creature.
 * - **Hurt:** the least that heals it fully (a bandage, a patch or medicine),
 *   or the best they can spare. The bold put it off. Vets see a town's hurt
 *   creatures first each day, so it's mostly for towns without.
 * - **Food:** one for each creature on its feet, more often from the
 *   ambitious, who want winners. The rest get scraps that day.
 * - **A Training Treat:** the ambitious with plenty now and then buy one for
 *   their strongest creature a treat still works on.
 *
 * All as far as their money goes, in that order; healing and treats only if
 * they're a small enough share of their savings (ITEM_SHOPPING_RULES).
 *
 * And what fighters take before a bout at the pit (`pitHelpFor`).
 */

import type { Creature } from '../creatures/creature';
import { effectivenessOn, movesOf } from '../creatures/creature';
import { gainExperience } from '../creatures/experience';
import { getMove } from '../creatures/moves';
import { healthAfter, healthRevived, ITEM_RULES, ITEMS, type HealId, type HelpId, type ItemId, type ReviveId } from '../creatures/items';
import { CREATURE_OWNER_RULES, ITEM_SHOPPING_RULES } from '../config/economy';
import type { Traits } from './people';
import { isHurt } from './vetSimulation';

const within = (rating: number) => Math.min(1, Math.max(0, rating));

/** How likely an owner is to buy each thing for a creature that could do with it, on a given day (0 to 1). */
export function shoppingChances(traits: Traits): { food: number; healing: number; revive: number } {
  const least = CREATURE_OWNER_RULES.leastCarePercent / 100;
  const by = (rating: number) => least + (1 - least) * within(rating);
  return { food: by(traits.ambition), healing: by(1 - traits.nerve), revive: by(1 - traits.ruthlessness) };
}

/** Whether a price is at most this share of someone's savings. */
const spares = (item: ItemId, savings: number, sharePercent: number) => ITEMS[item].price * 100 <= savings * sharePercent;

/** The cheapest of these that heals a creature fully, or failing that the best (they're given weakest first). */
function healingFor(creature: Creature, affordable: readonly HealId[]): HealId | undefined {
  return affordable.find((item) => healthAfter(item, creature) >= creature.level) ?? affordable[affordable.length - 1];
}

/**
 * An owner's shopping for the day: their creatures as it leaves them (in the order given), and what it came to. `money` is
 * what's in their pocket, which is all they can spend; `savings` is everything they have.
 */
export function shopForCreatures(creatures: readonly Creature[], traits: Traits, money: number, roll: () => number, savings = money): { creatures: Creature[]; paid: number } {
  const chances = shoppingChances(traits);
  let left = Math.max(0, money);
  const canBuy = (item: ItemId, sharePercent: number) => left >= ITEMS[item].price && spares(item, savings, sharePercent);
  const pay = (item: ItemId) => {
    left -= ITEMS[item].price;
  };
  const result = creatures.map((c) => {
    if (c.health <= 0) {
      const wanted: readonly ReviveId[] = c.level >= ITEM_SHOPPING_RULES.fullReviveFromLevel ? ['full-revive', 'revive'] : ['revive'];
      const item = wanted.find((r) => canBuy(r, ITEM_SHOPPING_RULES.healingSharePercent));
      if (!item || roll() >= chances.revive) return c;
      pay(item);
      return { ...c, health: healthRevived(item, c.level) };
    }
    if (!isHurt(c)) return c;
    const item = healingFor(c, (['bandage', 'patch', 'medicine'] as const).filter((h) => canBuy(h, ITEM_SHOPPING_RULES.healingSharePercent)));
    if (!item || roll() >= chances.healing) return c;
    pay(item);
    return { ...c, health: healthAfter(item, c) };
  });
  for (const c of result) if (c.health > 0 && roll() < chances.food && left >= ITEMS['fire-food'].price) pay('fire-food');
  // A treat, for the strongest it still works on.
  let star = -1;
  result.forEach((c, i) => {
    if (c.health > 0 && c.level < ITEM_RULES.treatTopLevel && (star < 0 || c.level > result[star].level)) star = i;
  });
  if (star >= 0 && canBuy('training-treat', ITEM_SHOPPING_RULES.extrasSharePercent) && roll() * 100 < ITEM_SHOPPING_RULES.treatChancePercent * within(traits.ambition)) {
    pay('training-treat');
    result[star] = gainExperience(result[star], ITEM_RULES.treatExperience).creature;
  }
  return { creatures: result, paid: Math.max(0, money) - left };
}

/**
 * What a fighter takes from the pit before a bout, or null (the more ambitious, the likelier, if they have plenty): the
 * sauce if the creature they face has a move that's super effective on theirs, and otherwise the truffle or the cold cuts.
 */
export function pitHelpFor(mine: Creature, theirs: Creature, traits: Traits, savings: number, roll: () => number): HelpId | null {
  const affords = (item: HelpId) => spares(item, savings, ITEM_SHOPPING_RULES.extrasSharePercent);
  const weak = movesOf(theirs).some((m) => effectivenessOn(getMove(m), mine) > 100);
  const options = (weak ? (['special-sauce'] as const) : (['shuffle-truffle', 'cold-cuts'] as const)).filter(affords);
  if (options.length === 0 || roll() * 100 >= ITEM_SHOPPING_RULES.pitChancePercent * within(traits.ambition)) return null;
  return options[Math.min(options.length - 1, Math.floor(roll() * options.length))];
}
