/**
 * The items panel (2026-12-08), opened with U: everything the player is carrying, both regular items and black-market
 * goods. Healing, revives and Training Treats can be used here; foods and battle helps are used in battle; black-market
 * goods can't be used outside a fight yet. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { getSpecies } from '../creatures/creatures';
import { experienceToLevel } from '../creatures/experience';
import { countOf, HEAL_IDS, isHelpId, isItemId, ITEM_IDS, ITEM_RULES, ITEMS, REVIVE_IDS, type ItemId } from '../creatures/items';
import { goodsHeld, type CareId, type TreatOutcome } from '../simulation/playerStore';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';

/** What's used from this panel, on whichever creature needs it most. */
export const CARE_IDS: readonly CareId[] = [...HEAL_IDS, ...REVIVE_IDS];

export type ItemChoice =
  | { kind: 'use'; item: CareId }
  /** Which creature gets a Training Treat (no index: show the list). */
  | { kind: 'treat'; index?: number }
  | { kind: 'info'; item: ItemId }
  | { kind: 'good'; goodId: string }
  | { kind: 'panel' }
  | { kind: 'back' };

export function itemChoiceId(choice: ItemChoice): string {
  switch (choice.kind) {
    case 'use': return `item:use:${choice.item}`;
    case 'treat': return choice.index === undefined ? 'item:treat' : `item:treat:${choice.index}`;
    case 'info': return `item:info:${choice.item}`;
    case 'good': return `item:good:${choice.goodId}`;
    case 'panel': return 'item:panel';
    case 'back': return 'item:back';
  }
}

export function readItemChoice(id: string): ItemChoice | null {
  const [kind, what, ...rest] = id.split(':');
  if (kind !== 'item') return null;
  if (what === 'back' || what === 'panel') return { kind: what };
  if (what === 'use' && rest.length === 1 && (CARE_IDS as readonly string[]).includes(rest[0])) return { kind: 'use', item: rest[0] as CareId };
  if (what === 'treat' && rest.length === 0) return { kind: 'treat' };
  if (what === 'treat' && rest.length === 1 && /^\d+$/.test(rest[0])) return { kind: 'treat', index: Number(rest[0]) };
  if (what === 'info' && rest.length === 1 && isItemId(rest[0])) return { kind: 'info', item: rest[0] };
  if (what === 'good' && rest.length >= 1) return { kind: 'good', goodId: rest.join(':') };
  return null;
}

const choiceFor = (item: ItemId): ItemChoice =>
  item === 'training-treat' ? { kind: 'treat' } : (CARE_IDS as readonly ItemId[]).includes(item) ? { kind: 'use', item: item as CareId } : { kind: 'info', item };

/** Everything the player carries, as a menu. */
export function itemsPanelMenu(world: WorldState, note?: string): { line: string; choices: ChoiceOption[] } {
  const player = world.people[PLAYER_ID];
  const choices: ChoiceOption[] = [];
  for (const item of ITEM_IDS) {
    const count = countOf(player?.items, item);
    if (count === 0) continue;
    const choice = choiceFor(item);
    choices.push({ id: itemChoiceId(choice), label: `${ITEMS[item].name} ×${count} (${choice.kind === 'info' ? 'for a fight' : ITEMS[item].does})` });
  }
  for (const good of goodsHeld(player)) {
    choices.push({ id: itemChoiceId({ kind: 'good', goodId: good.id }), label: `${good.name} ×${good.count} (black market)` });
  }
  if (choices.length === 0) choices.push({ id: 'item:back', label: 'Nothing. Back' });
  else choices.push({ id: 'item:back', label: 'Back' });
  const line = `${note ? `${note} ` : ''}${choices.length === 1 ? 'You are not carrying anything.' : 'What would you like to use?'}`;
  return { line, choices };
}

/** Which creature gets a Training Treat. */
export function treatMenu(world: WorldState): { line: string; choices: ChoiceOption[] } {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const choices = party.map((c, index) => ({
    id: itemChoiceId({ kind: 'treat', index }),
    label: `${getSpecies(c.speciesId).name} Lv ${c.level} · ${c.level >= ITEM_RULES.treatTopLevel ? 'too strong for treats' : `${c.exp ?? 0}/${experienceToLevel(c.level)} experience`}`,
  }));
  return { line: `A treat gives ${ITEM_RULES.treatExperience} experience, up to level ${ITEM_RULES.treatTopLevel}. Who gets it?`, choices: [...choices, { id: itemChoiceId({ kind: 'panel' }), label: 'Back' }] };
}

/** What happened giving a Training Treat. */
export function treatReply(outcome: TreatOutcome): string {
  if (outcome.done) {
    const { creature, levelsGained } = outcome;
    const name = getSpecies(creature.speciesId).name;
    return levelsGained > 0 ? `${name} gobbled it up and grew to level ${creature.level}!` : `${name} gobbled it up (${creature.exp ?? 0}/${experienceToLevel(creature.level)} to level ${creature.level + 1}).`;
  }
  if (outcome.reason === 'too-strong') return `Treats do nothing from level ${ITEM_RULES.treatTopLevel} up. It has to earn the rest.`;
  return outcome.reason === 'none-left' ? 'You have no Training Treats.' : "There's no creature there.";
}

/** What using or looking at a choice says, when it can't be done here. */
export function itemInfoLine(choice: ItemChoice): string {
  if (choice.kind === 'info') return isHelpId(choice.item) ? `${ITEMS[choice.item].name} is given in battle, and lasts for that fight.` : `${ITEMS[choice.item].name} is put out for a wild creature in battle.`;
  if (choice.kind === 'good') return 'Black-market goods are not for use outside a fight yet.';
  return '';
}
