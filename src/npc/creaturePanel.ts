/**
 * The creatures panel (C; the user, 2026-12-03: "everything creature
 * related goes there"): the player's party, the vet and the creature store
 * when they're standing in a town with them, and what they carry: foods,
 * medicine and revives. Words only; no Phaser code.
 */

import { getSpecies } from '../creatures/creatures';
import { experienceToLevel } from '../creatures/experience';
import { getMove } from '../creatures/moves';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { vetIn, type VetOutcome } from '../simulation/playerVet';
import { storeIn, type BuyOutcome, type UseOutcome } from '../simulation/playerStore';
import { countOf, ITEM_IDS, ITEMS, REVIVE_HEALTH_PERCENT, type ItemId } from '../creatures/items';
import { TOWNS } from '../world/worldMap';
import { VET_RULES } from '../simulation/vetSimulation';
import type { WorldState } from '../simulation/world';

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** The number key that buys each item at a creature store, in order: 1 for fire food up to 6 for a revive. */
export const BUY_KEYS: readonly ItemId[] = ITEM_IDS;

/**
 * The panel's summary lines, sections and the keys along its foot, for the
 * town the player stands in (null: between towns).
 */
export function creaturePanel(world: WorldState, townId: string | null): { summary: string[]; sections: { title: string; lines: string[] }[]; footer: string } {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const items = world.people[PLAYER_ID]?.items;
  const vetId = townId ? vetIn(world, townId) : null;
  const storeId = townId ? storeIn(world, townId) : null;
  const town = townId ? (TOWNS[townId]?.name ?? 'town') : null;
  const vetLine = !townId
    ? 'Out of town: no vet out here. Creatures heal a little each day on their own.'
    : vetId
      ? `${knownAs(world.people[world.markets[vetId].ownerId])}'s vet clinic in ${town} heals every creature you have for ${coins(VET_RULES.fee)} (V).`
      : `${town} has no vet yet. Creatures heal a little each day on their own.`;
  const partyLines = party.map((c) => {
    const species = getSpecies(c.speciesId);
    const state = c.health <= 0 ? '!! knocked out' : `HP ${c.health}/${c.level}`;
    const exp = c.level >= 99 ? 'top level' : `exp ${c.exp ?? 0}/${experienceToLevel(c.level)}`;
    const moves = species.moveIds.map((m) => getMove(m).name).join(', ');
    return `${species.name} (${species.type}) · Lv ${c.level} · ${state} · attack ${c.attack} · ${exp} · ${moves}`;
  });
  const storeLine = !townId
    ? null
    : storeId
      ? `${knownAs(world.people[world.markets[storeId].ownerId])}'s creature store in ${town} sells: ${BUY_KEYS.map((item, i) => `${i + 1} ${ITEMS[item].name} (${ITEMS[item].price})`).join(' · ')}`
      : `${town} has no creature store yet.`;
  const carried = ITEM_IDS.filter((item) => countOf(items, item) > 0).map((item) => `${ITEMS[item].name} ×${countOf(items, item)}`);
  const inventoryLines = [
    carried.length > 0 ? carried.join(' · ') : 'Nothing yet. Creature stores sell foods, medicine and revives.',
    "Foods: put one out in battle. Food of a creature's own element is twice as tempting; free scraps, half.",
    `Medicine (H) heals your most hurt creature fully. A revive (R) wakes a knocked-out one at ${REVIVE_HEALTH_PERCENT}% health.`,
  ];
  const keys = [...(vetId ? ['V vet'] : []), ...(storeId ? ['1-6 buy'] : []), 'H medicine', 'R revive', 'C close'];
  return {
    summary: [`Party ${party.length}/${MAX_PARTY_SIZE}`, vetLine, ...(storeLine ? [storeLine] : [])],
    sections: [
      { title: 'Your party', lines: partyLines.length > 0 ? partyLines : ['No creatures yet. Marta in Tin Street can help with that.'] },
      { title: 'Inventory', lines: inventoryLines },
    ],
    footer: keys.join(' · '),
  };
}

/** What happened at the creature store, as a short notice. */
export function buyReply(world: WorldState, outcome: BuyOutcome): string {
  const name = ITEMS[outcome.item].name;
  if (outcome.done) {
    const have = countOf(world.people[PLAYER_ID]?.items, outcome.item);
    return `You bought ${name.toLowerCase()} for ${coins(outcome.price)}. You have ${have} now.`;
  }
  switch (outcome.reason) {
    case 'out-of-town':
      return 'There are no shops out here. Get back to town.';
    case 'no-store':
      return 'This town has no creature store yet.';
    case 'cannot-afford':
      return `${name} costs ${coins(ITEMS[outcome.item].price)}, and you don't have it.`;
  }
}

/** What happened when the player used medicine or a revive, as a short notice. */
export function useReply(outcome: UseOutcome): string {
  const name = outcome.item === 'medicine' ? 'medicine' : 'revives';
  if (outcome.done) {
    const who = getSpecies(outcome.creature.speciesId).name;
    return outcome.item === 'medicine'
      ? `You gave ${who} some medicine. It's back to full health (${outcome.creature.health}/${outcome.creature.level}).`
      : `${who} shakes itself awake! It's back on its feet with ${outcome.creature.health}/${outcome.creature.level} health.`;
  }
  return outcome.reason === 'none-left'
    ? `You have no ${name}. A creature store sells them.`
    : outcome.item === 'medicine'
      ? 'None of your creatures needs medicine. (A knocked-out one needs a revive.)'
      : "None of your creatures is knocked out.";
}

/** What happened at the vet, as a short notice. */
export function vetReply(world: WorldState, outcome: VetOutcome): string {
  if (outcome.done) {
    const who = knownAs(world.people[world.markets[outcome.vetId].ownerId]);
    return `${who} patches up ${outcome.healed === 1 ? 'your hurt creature' : outcome.healed === 2 ? 'both your hurt creatures' : `all ${outcome.healed} of your hurt creatures`} for ${coins(outcome.fee)}. "Try not to let them get eaten."`;
  }
  switch (outcome.reason) {
    case 'out-of-town':
      return "There's no vet out here. Get back to town.";
    case 'no-vet':
      return 'This town has no vet yet.';
    case 'all-well':
      return 'Your creatures are all in fine shape. "Come back when something\'s bleeding."';
    case 'cannot-afford':
      return `The vet wants ${coins(VET_RULES.fee)}, and you don't have it.`;
  }
}
