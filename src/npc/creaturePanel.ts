/**
 * The creatures panel (C; the user, 2026-12-03: "everything creature
 * related goes there"): the player's party, the vet and the creature store
 * when they're standing in a town with them, and what they carry: foods,
 * medicine and revives. Words only; no Phaser code.
 */

import { getSpecies } from '../creatures/creatures';
import { experienceToLevel } from '../creatures/experience';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { knownAs, PLAYER_ID, townOfBuilding } from '../simulation/people';
import { savingsOf } from '../simulation/bankSimulation';
import { boardedCreatures, playerKennel, type KennelOutcome } from '../simulation/playerKennel';
import { healerFor, MARTA_ID, type Healer, type VetOutcome } from '../simulation/playerVet';
import { storeIn, type BuyOutcome, type UseOutcome } from '../simulation/playerStore';
import { countOf, ITEM_IDS, ITEMS, REVIVE_HEALTH_PERCENT, type ItemId } from '../creatures/items';
import { businessWord } from '../simulation/farmSimulation';
import { stolenGuards } from '../simulation/stolenGuards';
import { TOWNS } from '../world/worldMap';
import { VET_RULES } from '../simulation/vetSimulation';
import type { WorldState } from '../simulation/world';
import { creatureLabel, type BuyCreatureOutcome, type SellOutcome } from '../simulation/playerCreatureTrade';
import { boughtOutright, saleList, storeOffer } from '../simulation/creatureStoreSimulation';
import { pitIn, nextFightNight, tonightsCard, type BetOutcome, type PitRefusal } from '../simulation/playerPit';
import { BET_RULES, isFightNight, maxStake, PIT_RULES, type CardFighter } from '../simulation/pitSimulation';

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The number key that buys each item at a creature store, in order: 1 for fire food up to 6 for a revive. */
export const BUY_KEYS: readonly ItemId[] = ITEM_IDS;

/**
 * Which page of the panel shows: the party and inventory, selling to the
 * town's creature store, buying from it, sending creatures to the kennel, or
 * fetching them back.
 */
export type CreaturePanelView = 'main' | 'sell' | 'buy' | 'kennel' | 'fetch' | 'fights';

/** Boarded creatures listed on one page of the fetch view (number keys 1-9). */
export const FETCH_PAGE_SIZE = 9;

/** The panel's summary lines, sections and keys along its foot. */
export interface CreaturePanelPage {
  summary: string[];
  sections: { title: string; lines: string[] }[];
  footer: string;
}

/**
 * The panel, for the town the player stands in (null: between towns). On
 * the store's pages the number keys sell a party creature, or buy one
 * (in the order `saleList` gives).
 */
export function creaturePanel(
  world: WorldState,
  townId: string | null,
  view: CreaturePanelView = 'main',
  page = 0,
  stake: number = BET_RULES.minStake,
  /** The town the vet is counted from: the one the player is in, or the nearest (see playerVet.ts). */
  vetFrom: string | null = townId,
): CreaturePanelPage {
  if (view === 'kennel' || view === 'fetch') return kennelPage(world, view, page);
  if (view === 'fights') return fightsPage(world, townId, stake);
  const storeId = townId ? storeIn(world, townId) : null;
  if (view !== 'main' && storeId) return tradePage(world, storeId, view);
  return mainPage(world, townId, vetFrom);
}

/** Where the player's kennel is, and what it costs, as a line. */
function kennelLine(world: WorldState): string {
  const kennelId = playerKennel(world);
  const boarded = boardedCreatures(world).length;
  if (!kennelId) {
    return boarded > 0 ? `No kennel anywhere yet: your ${boarded} other creatures are held for you, free, until one opens (K).` : 'No kennel anywhere yet: you can carry 6 creatures.';
  }
  const kennel = world.markets[kennelId];
  const where = `${knownAs(world.people[kennel.ownerId])}'s kennel in ${TOWNS[townOfBuilding(kennel.buildingId)]?.name ?? 'town'}`;
  return boarded > 0
    ? `${capitalise(where)} boards ${boarded === 1 ? '1 of your creatures' : `${boarded} of your creatures`} at ${coins(kennel.price)} a day each: ${coins(kennel.price * boarded)} a day (K).`
    : `${capitalise(where)} boards creatures at ${coins(kennel.price)} a day each, from anywhere (K).`;
}

/** Sending party creatures to the kennel, or fetching boarded ones back (a page of 9 at a time). */
function kennelPage(world: WorldState, view: 'kennel' | 'fetch', page: number): CreaturePanelPage {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const boarded = boardedCreatures(world);
  const summary = [kennelLine(world), `Party ${party.length}/${MAX_PARTY_SIZE} · boarded ${boarded.length}. The board is paid each day; if you can't pay, the kennel turns out your weakest.`];
  if (view === 'kennel') {
    return {
      summary,
      sections: [{ title: 'Send to the kennel', lines: party.map((c, i) => `${i + 1} ${creatureLabel(c)}, HP ${c.health}/${c.level}`) }],
      footer: `${party.length > 1 ? `1-${party.length} send · ` : ''}F fetch · K back · C close`,
    };
  }
  const pages = Math.max(1, Math.ceil(boarded.length / FETCH_PAGE_SIZE));
  const at = Math.min(page, pages - 1) * FETCH_PAGE_SIZE;
  const shown = boarded.slice(at, at + FETCH_PAGE_SIZE);
  return {
    summary,
    sections: [
      {
        title: pages > 1 ? `Fetch back (page ${at / FETCH_PAGE_SIZE + 1} of ${pages})` : 'Fetch back',
        lines: shown.length > 0 ? shown.map((c, i) => `${i + 1} ${creatureLabel(c)}, HP ${c.health}/${c.level}`) : ['Nothing boarded.'],
      },
    ],
    footer: [...(shown.length > 0 ? [`1-${shown.length} fetch`] : []), ...(pages > 1 ? ['N next page'] : []), 'F back', 'C close'].join(' · '),
  };
}

/** What happened moving a creature to or from the kennel, as a short notice. */
export function kennelReply(outcome: KennelOutcome, fetched: boolean): string {
  if (outcome.done) return fetched ? 'Back in your party, wagging whatever it has to wag.' : 'Off to the kennel it goes. It barely looks back.';
  switch (outcome.reason) {
    case 'no-kennel':
      return 'There is no kennel anywhere yet.';
    case 'last-one':
      return "You can't send away your last creature. Who would protect you?";
    case 'party-full':
      return 'Your party is full (6). Send one to the kennel first.';
    case 'none-there':
      return "There's no creature there.";
  }
}

/** A bar of `cells` blocks, filled for `part` of `whole`. */
function bar(part: number, whole: number, cells = 8): string {
  const filled = whole > 0 ? Math.round(cells * Math.max(0, Math.min(1, part / whole))) : 0;
  return '█'.repeat(filled) + '░'.repeat(cells - filled);
}

/**
 * One creature of the party on one line, its health and experience as bars:
 * `1  Dragon         Lv  6  HP ████████ 6/6   XP ██░░░░░░ 2/6`. Knocked out, the
 * health says so, and the line is marked for red.
 */
function partyLine(c: { speciesId: string; level: number; health: number; exp?: number }, i: number): string {
  const name = getSpecies(c.speciesId).name;
  const down = c.health <= 0;
  const hp = down ? 'knocked out' : `HP ${bar(c.health, c.level)} ${c.health}/${c.level}`;
  const need = experienceToLevel(c.level);
  const xp = c.level >= 99 ? 'XP max' : `XP ${bar(c.exp ?? 0, need)} ${c.exp ?? 0}/${need}`;
  const line = `${i + 1}  ${name.padEnd(14)} Lv ${String(c.level).padStart(2)}  ${hp}   ${xp}`;
  return down ? `!! ${line}` : line;
}

function mainPage(world: WorldState, townId: string | null, vetFrom: string | null): CreaturePanelPage {
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  const items = world.people[PLAYER_ID]?.items;
  const vet = vetFrom ? healerFor(world, vetFrom) : null;
  const storeId = townId ? storeIn(world, townId) : null;
  const town = townId ? (TOWNS[townId]?.name ?? 'town') : null;
  const vetLine = !vet ? 'There is no vet anywhere near here. Creatures heal a little each day on their own.' : vetText(world, vet);
  const partyLines = party.map(partyLine);
  const storeLine = !townId
    ? null
    : storeId
      ? `${knownAs(world.people[world.markets[storeId].ownerId])}'s creature store in ${town} sells: ${BUY_KEYS.map((item, i) => `${i + 1} ${ITEMS[item].name} (${ITEMS[item].price})`).join(' · ')}`
      : `${town} has no creature store yet.`;
  const carried = ITEM_IDS.filter((item) => countOf(items, item) > 0).map((item) => `${ITEMS[item].name} ×${countOf(items, item)}`);
  const inventoryLines = [
    carried.length > 0 ? carried.join(' · ') : 'Nothing yet. Creature stores sell foods, medicine and revives.',
    `Use what you carry with U: medicine heals your most hurt creature, and a revive wakes a knocked-out one to ${REVIVE_HEALTH_PERCENT}%. Foods go out in battle.`,
  ];
  const guards = Object.values(world.markets)
    .filter((m) => m.ownerId === PLAYER_ID && m.guard)
    .map((m) => `${creatureLabel(m.guard!)}, HP ${m.guard!.health}/${m.guard!.level}: your ${businessWord(m.id)} in ${TOWNS[townOfBuilding(m.buildingId)]?.name ?? 'town'}`);
  const taken = stolenGuards(world).map((s) => {
    const holder = world.people[s.holderId];
    const where = holder ? (TOWNS[holder.townId]?.name ?? 'parts unknown') : 'parts unknown';
    return `${creatureLabel(s.creature)}: ${holder ? knownAs(holder) : 'somebody'} has it, in ${where}${holder?.jailedUntil != null ? ' (in the cells)' : ''}. Find them and win it back.`;
  });
  const forSaleCount = storeId ? saleList(world.markets[storeId]).length : 0;
  const tradeLine = storeId ? `It also buys creatures at ¾ of list price (S) and has ${forSaleCount === 1 ? '1 creature' : `${forSaleCount} creatures`} for sale (P).` : null;
  const keys = [...(vet ? ['V vet'] : []), ...(storeId ? ['1-6 buy', 'S sell a creature', 'P buy creatures'] : []), ...(pitIn(world, townId) ? ['F fights'] : []), 'L lead the fight (then a number)', 'K kennel', 'U items', 'C close'];
  return {
    summary: [`Party ${party.length}/${MAX_PARTY_SIZE}`, vetLine, ...(storeLine ? [storeLine] : []), ...(tradeLine ? [tradeLine] : []), kennelLine(world)],
    sections: [
      { title: 'Your party', lines: partyLines.length > 0 ? partyLines : ['No creatures yet. Marta in Tin Street can help with that.'] },
      ...(guards.length > 0 ? [{ title: 'On guard (B, then R, to change)', lines: guards }] : []),
      ...(taken.length > 0 ? [{ title: 'Taken by gangs', lines: taken }] : []),
      { title: 'Inventory', lines: inventoryLines },
    ],
    footer: keys.join(' · '),
  };
}

/** Selling a creature to the town's creature store, or buying one from it. */
function tradePage(world: WorldState, storeId: string, view: 'sell' | 'buy'): CreaturePanelPage {
  const store = world.markets[storeId];
  const who = knownAs(world.people[store.ownerId]);
  const party = world.people[PLAYER_ID]?.creatures ?? [];
  if (view === 'sell') {
    return {
      summary: [
        `You get ¾ of a creature's list price at ${who}'s creature store. Party ${party.length}/${MAX_PARTY_SIZE}.`,
        "Cheap ones are paid for on the spot. Dear ones go on display, and you're paid when somebody buys them. You can't sell your last creature.",
      ],
      sections: [{ title: 'Sell a creature', lines: party.map((c, i) => `${i + 1} ${creatureLabel(c)}, HP ${c.health}/${c.level}: ${coins(storeOffer(c))}${boughtOutright(c) ? '' : ' when it sells'}`) }],
      footer: `1-${Math.max(1, party.length)} sell · S back · C close`,
    };
  }
  const sale = saleList(store);
  return {
    summary: [`${who}'s creature store sells creatures of any level. Party ${party.length}/${MAX_PARTY_SIZE}.`],
    sections: [
      {
        title: 'For sale',
        lines:
          sale.length > 0
            ? sale.map((s, i) => `${i + 1} ${creatureLabel(s.creature)}, HP ${s.creature.health}/${s.creature.level}: ${s.sellerId === PLAYER_ID ? `yours, on display for ${coins(s.price)} (pick it to take it back)` : coins(s.price)}`)
            : ['The pens are empty. Catchers will bring creatures in.'],
      },
    ],
    footer: `${sale.length > 0 ? `1-${sale.length} buy · ` : ''}P back · C close`,
  };
}

/** What happened selling a creature to the store, as a short notice. */
export function sellReply(outcome: SellOutcome): string {
  if (outcome.done && outcome.onDisplay) return `Your ${creatureLabel(outcome.creature)} goes on display. You get ${coins(outcome.price)} when somebody buys it. "Smile, sweetheart. No, not with the teeth."`;
  if (outcome.done) return `You sold your ${creatureLabel(outcome.creature)} for ${coins(outcome.price)}. "I'll find it a good home. Probably."`;
  switch (outcome.reason) {
    case 'out-of-town':
    case 'no-store':
      return 'There is no creature store here.';
    case 'no-such-creature':
      return "You don't have a creature there.";
    case 'legendary':
      return `The shopkeeper backs away slowly. "There is only one of those. It isn't for sale, and neither am I."`;
    case 'last-creature':
      return "You can't sell your last creature. Who would protect you?";
    case 'no-room':
      return `The store is full. "Come back when I've shifted a few."`;
  }
}

/** What happened buying a creature from the store, as a short notice. */
export function buyCreatureReply(outcome: BuyCreatureOutcome): string {
  if (outcome.done && outcome.takenBack) return `You took back your ${creatureLabel(outcome.creature)}. It pretends it never doubted you.`;
  if (outcome.done) return `You bought a ${creatureLabel(outcome.creature)} for ${coins(outcome.price)}. It joins your party.`;
  switch (outcome.reason) {
    case 'out-of-town':
    case 'no-store':
      return 'There is no creature store here.';
    case 'not-for-sale':
      return "There's nothing there for sale.";
    case 'party-full':
      return `Your party is full (${MAX_PARTY_SIZE}). Sell one or send one to the kennel first.`;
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

/** Who heals: the vet's owner and town, or Marta. */
function healerName(world: WorldState, healer: Healer): string {
  const where = TOWNS[healer.townId]?.name ?? 'town';
  if (healer.kind === 'marta') return `Marta in ${where}`;
  return `${knownAs(world.people[world.markets[healer.vetId].ownerId])}'s vet in ${where}`;
}

/** The vet line: who heals the party, where, and for how much (more the farther away). Marta when no vet is open anywhere. */
function vetText(world: WorldState, healer: Healer): string {
  const who = healerName(world, healer);
  const distance = healer.away === 0 ? '' : `, ${healer.away === 1 ? '1 town' : `${healer.away} towns`} away`;
  const extra = healer.away > 0 ? `, ${healer.away + 1}× the usual fee for the distance` : '';
  if (healer.kind === 'marta') return `No vet is open anywhere, but ${who}${distance} will heal every creature for ${coins(healer.fee)} (V)${extra}.`;
  if (healer.away === 0) return `${who} heals every creature for ${coins(healer.fee)} (V).`;
  return `Nearest vet: ${who}${distance}. Sending your creatures there heals them all for ${coins(healer.fee)} (V)${extra}.`;
}

/** What happened at the vet, as a short notice. */
export function vetReply(world: WorldState, outcome: VetOutcome): string {
  if (outcome.done) {
    if (outcome.healer.kind === 'marta') {
      const marta = world.people[MARTA_ID] ? 'Marta' : 'A kindly neighbour of Marta\'s';
      return `${outcome.away > 0 ? 'You send your creatures off, and ' : ''}${marta} patches them all up for ${coins(outcome.fee)}. "No vet open? Typical. Good thing I've still got my old bandages."`;
    }
    const who = knownAs(world.people[world.markets[outcome.healer.vetId].ownerId]);
    const sent = outcome.away > 0 ? 'You send your creatures off, and ' : '';
    return `${sent}${who} patches up ${outcome.healed === 1 ? 'your hurt creature' : outcome.healed === 2 ? 'both your hurt creatures' : `all ${outcome.healed} of your hurt creatures`} for ${coins(outcome.fee)}. "Try not to let them get eaten."`;
  }
  switch (outcome.reason) {
    case 'out-of-town':
      return "There's no vet anywhere near here.";
    case 'no-vet':
      return 'There is no vet open anywhere, and Marta is nowhere to be found.';
    case 'all-well':
      return 'Your creatures are all in fine shape. "Come back when something\'s bleeding."';
    case 'cannot-afford':
      return `The vet wants ${coins(outcome.fee ?? VET_RULES.fee)}, and you don't have it.`;
  }
}

/** The number key for each fighter on the card: 1 and 2 are the first bout's two fighters, 3 and 4 the second's, and so on. */
export function fighterForKey(slot: number): { bout: number; side: 'a' | 'b' } | null {
  if (slot < 0 || slot > 7) return null;
  return { bout: Math.floor(slot / 2), side: slot % 2 === 0 ? 'a' : 'b' };
}

/** A fighter on the card, named: its species, level and owner. */
function fighterName(world: WorldState, fighter: CardFighter): string {
  return `${getSpecies(fighter.speciesId).name} Lv ${fighter.level} (${knownAs(world.people[fighter.personId])})`;
}

/** The fight night at this town's pit: tonight's card, the player's bets on it, and how to bet or fight. */
function fightsPage(world: WorldState, townId: string | null, stake: number): CreaturePanelPage {
  const pitId = pitIn(world, townId);
  if (!pitId) {
    return { summary: [townId ? 'This town has no fighting pit.' : 'There is no pit out here.'], sections: [], footer: 'F back · C close' };
  }
  const pit = world.markets[pitId];
  const who = knownAs(world.people[pit.ownerId]);
  const town = TOWNS[townId ?? '']?.name ?? 'town';
  if (!isFightNight(pitId, world.day)) {
    // (The player can fight any day; the card of bouts and the betting wait for fight night.)
    const night = nextFightNight(pitId, world.day);
    return {
      summary: [
        `${who}'s pit in ${town}. E fights with your whole team for ${coins(PIT_RULES.entryFee)}; the winner takes both fees.`,
        `The next card of bouts to bet on is fight night, day ${night} (${night - world.day} day${night - world.day === 1 ? '' : 's'} from now).`,
      ],
      sections: [],
      footer: 'E fight · F back · C close',
    };
  }
  const card = tonightsCard(world, pitId);
  const bouts = card?.bouts ?? [];
  const bets = card?.bets ?? [];
  const summary = [
    `Fight night at ${who}'s pit in ${town}. Admission ${coins(pit.price)}.`,
    `Your stake: ${coins(stake)} (+ and - to change; from ${coins(BET_RULES.minStake)} up to ${coins(maxStake(savingsOf(world, PLAYER_ID)))}). Number keys back a fighter with it.`,
    `E fights with your whole team for ${coins(PIT_RULES.entryFee)}; the winner takes both fees.`,
  ];
  return {
    summary,
    sections: [
      {
        title: "Tonight's card",
        lines:
          bouts.length === 0
            ? ['No bouts are on the card.']
            : bouts.map((bout, i) => `${2 * i + 1} ${fighterName(world, bout.a)}  vs  ${2 * i + 2} ${fighterName(world, bout.b)}`),
      },
      {
        title: 'Your bets',
        lines:
          bets.length === 0
            ? ['None yet.']
            : bets.map((bet) => {
                const bout = bouts[bet.bout];
                const backed = bout ? fighterName(world, bet.side === 'a' ? bout.a : bout.b) : '?';
                return `Bout ${bet.bout + 1}: ${coins(bet.amount)} on ${backed}`;
              }),
      },
    ],
    footer: [...(bouts.length > 0 ? [`1-${bouts.length * 2} back`] : []), 'E fight', 'F back', 'C close'].join(' · '),
  };
}

/** What happened betting on the card, as a short notice. */
export function betReply(outcome: BetOutcome): string {
  if (outcome.done) return `You put ${coins(outcome.amount)} on that fighter. Win, and you share the pool.`;
  return pitReply(outcome.reason);
}

/** Why the player's pit business didn't happen, as a short notice. */
export function pitReply(reason: PitRefusal): string {
  switch (reason) {
    case 'no-pit':
      return 'There is no fighting pit here.';
    case 'not-fight-night':
      return 'Nothing is on tonight. Come back on fight night.';
    case 'no-card':
      return 'The card for tonight is not up yet.';
    case 'no-such-bout':
      return "There's no bout with that number.";
    case 'no-creature':
      return 'You have nothing on its feet to fight with.';
    case 'cannot-afford':
      return `That costs ${coins(PIT_RULES.entryFee)}, and you don't have it.`;
    case 'too-small':
      return `The smallest stake is ${coins(BET_RULES.minStake)}.`;
    case 'too-big':
      return `You can stake at most ${BET_RULES.maxSavingsPercent} percent of your savings.`;
    case 'no-challenger':
      return 'Nobody suitable is willing to fight you tonight.';
  }
}
