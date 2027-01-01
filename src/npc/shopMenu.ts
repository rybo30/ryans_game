/**
 * The counter at a creature store, or at a fighting pit (the user,
 * 2026-12-31): everything it sells, with the price, what it does and how many
 * the player has. Buying is in simulation/playerStore.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { countOf, isItemId, ITEM_IDS, ITEMS, type ItemId, type ItemInfo } from '../creatures/items';
import { savingsOf } from '../simulation/bankSimulation';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';

export type Counter = ItemInfo['soldAt'];

const PREFIX = 'shop-buy:';

/** What the player picked at a counter: an item, or null to leave. */
export const readShopChoice = (id: string): ItemId | null => {
  const item = id.startsWith(PREFIX) ? id.slice(PREFIX.length) : '';
  return isItemId(item) ? item : null;
};

/** Everything sold at this counter. The item just bought (`last`) comes first, so it's easy to buy another. */
export function shopMenu(world: WorldState, counter: Counter, note?: string, last?: ItemId): { speaker: string; line: string; choices: ChoiceOption[] } {
  const items = world.people[PLAYER_ID]?.items;
  const sold = ITEM_IDS.filter((item) => ITEMS[item].soldAt === counter);
  const listed = last && sold.includes(last) ? [last, ...sold.filter((item) => item !== last)] : sold;
  const choices = listed.map((item) => {
    const { name, price, does } = ITEMS[item];
    const have = countOf(items, item);
    return { id: `${PREFIX}${item}`, label: `${name} · ${price} ${price === 1 ? 'coin' : 'coins'} · ${does}${have > 0 ? ` (you have ${have})` : ''}` };
  });
  const greeting = counter === 'pit' ? '"One bite before the bell. Good for one fight. Don\'t ask what\'s in it."' : '"Something for the creatures?"';
  return {
    speaker: counter === 'pit' ? "The pit's counter" : 'Creature store',
    line: `${note ?? greeting} You have ${savingsOf(world, PLAYER_ID)} coins.`,
    choices: [...choices, { id: 'shop-leave', label: 'Leave' }],
  };
}
