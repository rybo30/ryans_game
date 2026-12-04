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
import { breederIn, creatureLabel, type BuyCreatureOutcome, type SellOutcome } from '../simulation/playerBreeder';
import { breederOffer, saleList } from '../simulation/breederSimulation';

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** The number key that buys each item at a creature store, in order: 1 for fire food up to 6 for a revive. */
export const BUY_KEYS: readonly ItemId[] = ITEM_IDS;

/**
 * Which page of the panel shows: the party and inventory, selling to the
 * town's breeder, or buying from it.
 */
export type CreaturePanelView = 'main' | 'sell' | 'buy';

/** The panel's summary lines, sections and keys along its foot. */
export interface CreaturePanelPage {
  summary: string[];
  sections: { title: string; lines: string[] }[];
  footer: string;
}

/**
 * The panel, for the town the player stands in (null: between towns). On
 * the breeder's pages the number keys sell a party creature, or buy one
 * from the pens (in the order `saleList` gives).
 */
export function creaturePanel(world: WorldState, townId: string | null, view: CreaturePanelView = 'main'): CreaturePanelPage {
  const breederId = townId ? breederIn(world, townId) : null;
  if (view !== 'main' && breederId) return breederPage(world, breederId, view);
  return mainPage(world, townId);
}

function mainPage(world: WorldState, townId: string | null): CreaturePanelPage {
  const breederId = townId ? breederIn(world, townId) : null;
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
  const forSaleCount = breederId ? saleList(world.markets[breederId]).length : 0;
  const breederLine = !townId
    ? null
    : breederId
      ? `${knownAs(world.people[world.markets[breederId].ownerId])}'s breeder in ${town} buys creatures at ¾ of list price (S) and has ${forSaleCount === 1 ? '1 creature' : `${forSaleCount} creatures`} for sale (P).`
      : `${town} has no breeder yet.`;
  const keys = [...(vetId ? ['V vet'] : []), ...(storeId ? ['1-6 buy'] : []), ...(breederId ? ['S sell', 'P buy creatures'] : []), 'H medicine', 'R revive', 'C close'];
  return {
    summary: [`Party ${party.length}/${MAX_PARTY_SIZE}`, vetLine, ...(storeLine ? [storeLine] : []), ...(breederLine ? [breederLine] : [])],
    sections: [
      { title: 'Your party', lines: partyLines.length > 0 ? partyLines : ['No creatures yet. Marta in Tin Street can help with that.'] },
      { title: 'Inventory', lines: inventoryLines },
    ],
    footer: keys.join(' · '),
  };
}

/** Selling to, or buying from, the town's breeder. */
function breederPage(world: WorldState, breederId: string, view: 'sell' | 'buy'): CreaturePanelPage {
  const breeder = world.markets[breederId];
  const who = knownAs(world.people[breeder.ownerId]);
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  if (view === 'sell') {
    return {
      summary: [`${who}'s breeder pays ¾ of a creature's list price. Party ${party.length}/${MAX_PARTY_SIZE}.`, "You can't sell your last creature."],
      sections: [{ title: 'Sell a creature', lines: party.map((c, i) => `${i + 1} ${creatureLabel(c)}, HP ${c.health}/${c.level}: ${coins(breederOffer(c))}`) }],
      footer: `1-${Math.max(1, party.length)} sell · S back · C close`,
    };
  }
  const sale = saleList(breeder).slice(0, 9);
  return {
    summary: [`${who}'s breeder sells creatures up to level 10 at their list price. Party ${party.length}/${MAX_PARTY_SIZE}.`],
    sections: [
      {
        title: 'For sale',
        lines: sale.length > 0 ? sale.map((s, i) => `${i + 1} ${creatureLabel(s.creature)}, HP ${s.creature.health}/${s.creature.level}: ${coins(s.price)}`) : ['The pens are empty. Catchers will bring creatures in.'],
      },
    ],
    footer: `${sale.length > 0 ? `1-${sale.length} buy · ` : ''}P back · C close`,
  };
}

/** What happened selling a creature to the breeder, as a short notice. */
export function sellReply(outcome: SellOutcome): string {
  if (outcome.done) return `You sold your ${creatureLabel(outcome.creature)} for ${coins(outcome.price)}. "I'll find it a good home. Probably."`;
  switch (outcome.reason) {
    case 'out-of-town':
    case 'no-breeder':
      return 'There is no breeder here.';
    case 'no-such-creature':
      return "You don't have a creature there.";
    case 'last-creature':
      return "You can't sell your last creature. Who would protect you?";
    case 'pens-full':
      return `The pens are full. "Come back when I've shifted a few."`;
    case 'breeder-broke':
      return `The breeder can't scrape together ${coins(outcome.price ?? 0)} right now.`;
  }
}

/** What happened buying a creature from the breeder, as a short notice. */
export function buyCreatureReply(outcome: BuyCreatureOutcome): string {
  if (outcome.done) return `You bought a ${creatureLabel(outcome.creature)} for ${coins(outcome.price)}. It joins your party.`;
  switch (outcome.reason) {
    case 'out-of-town':
    case 'no-breeder':
      return 'There is no breeder here.';
    case 'not-for-sale':
      return "There's nothing there for sale.";
    case 'party-full':
      return `Your party is full (${MAX_PARTY_SIZE}). Sell one first.`;
    case 'cannot-afford':
      return `That one costs ${coins(outcome.price ?? 0)}, and you don't have it.`;
  }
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
