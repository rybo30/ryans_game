/**
 * The items panel (2026-12-08), opened with U: everything the player is carrying, both regular items and black-market
 * goods. Medicine and revives can be used here; foods are put out in battle; black-market goods can't be used outside
 * a fight yet. Replaces the old fixed H and R keys. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { countOf, ITEM_IDS, ITEMS, type ItemId } from '../creatures/items';
import { goodsHeld } from '../simulation/playerStore';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';

/** The items the player can use from this panel, out of battle. */
export const USABLE_OUTSIDE: readonly ItemId[] = ['medicine', 'revive'];

export type ItemChoice = { kind: 'use'; item: ItemId } | { kind: 'info'; item: ItemId } | { kind: 'good'; goodId: string } | { kind: 'back' };

export function itemChoiceId(choice: ItemChoice): string {
  switch (choice.kind) {
    case 'use': return `item:use:${choice.item}`;
    case 'info': return `item:info:${choice.item}`;
    case 'good': return `item:good:${choice.goodId}`;
    case 'back': return 'item:back';
  }
}

export function readItemChoice(id: string): ItemChoice | null {
  const [kind, what, ...rest] = id.split(':');
  if (kind !== 'item') return null;
  if (what === 'back') return { kind: 'back' };
  if (what === 'use' && rest.length === 1 && (USABLE_OUTSIDE as readonly string[]).includes(rest[0])) return { kind: 'use', item: rest[0] as ItemId };
  if (what === 'info' && rest.length === 1 && (ITEM_IDS as readonly string[]).includes(rest[0])) return { kind: 'info', item: rest[0] as ItemId };
  if (what === 'good' && rest.length >= 1) return { kind: 'good', goodId: rest.join(':') };
  return null;
}

/** Everything the player carries, as a menu. */
export function itemsPanelMenu(world: WorldState, note?: string): { line: string; choices: ChoiceOption[] } {
  const player = world.people[PLAYER_ID];
  const choices: ChoiceOption[] = [];
  for (const item of ITEM_IDS) {
    const count = countOf(player?.items, item);
    if (count === 0) continue;
    const usable = (USABLE_OUTSIDE as readonly ItemId[]).includes(item);
    choices.push({
      id: itemChoiceId(usable ? { kind: 'use', item } : { kind: 'info', item }),
      label: `${ITEMS[item].name} ×${count}${usable ? '' : ' (for a fight)'}`,
    });
  }
  for (const good of goodsHeld(player)) {
    choices.push({ id: itemChoiceId({ kind: 'good', goodId: good.id }), label: `${good.name} ×${good.count} (black market)` });
  }
  if (choices.length === 0) choices.push({ id: 'item:back', label: 'Nothing. Back' });
  else choices.push({ id: 'item:back', label: 'Back' });
  const line = `${note ? `${note} ` : ''}${choices.length === 1 ? 'You are not carrying anything.' : 'What would you like to use?'}`;
  return { line, choices };
}

/** What using or looking at a choice says, when it can't be done here. */
export function itemInfoLine(choice: ItemChoice): string {
  if (choice.kind === 'info') return `${ITEMS[choice.item].name} is put out for a wild creature in battle.`;
  if (choice.kind === 'good') return 'Black-market goods are not for use outside a fight yet.';
  return '';
}
