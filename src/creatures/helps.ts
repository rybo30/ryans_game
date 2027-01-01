/**
 * What a creature has taken for one battle (the user, 2026-12-31; the items
 * are in items.ts): how it changes the attacks it makes and the ones it
 * faces. Used by the player's battles (battle/battle.ts) and NPC bouts
 * (fight.ts). The Tourniquet counts turns, so battle.ts keeps track of it.
 */

import type { MoveOptions } from './creature';
import { ITEM_RULES, type HelpId } from './items';

/** The options for an attack by a creature with `attacker`'s helps on one with `defender`'s. */
export function helpOptions(attacker: readonly HelpId[] = [], defender: readonly HelpId[] = []): MoveOptions {
  return {
    ...(attacker.includes('cold-cuts') ? { strongerPercent: ITEM_RULES.strongerPercent } : {}),
    ...(defender.includes('shuffle-truffle') ? { dodgePercent: ITEM_RULES.dodgePercent } : {}),
    ...(defender.includes('special-sauce') ? { maxEffectivenessPercent: 100 } : {}),
  };
}
