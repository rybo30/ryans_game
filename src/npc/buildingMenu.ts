/**
 * Buying buildings from the businesses panel (the user, 2026-12-03: a list
 * in the B panel). P lists the buildings for sale in the town the player
 * is in, cheapest first, a page at a time; picking one shows what it costs
 * and brings in, then how to pay (cash, or a bank loan like a business's),
 * then, on a loan, how long to take. The actions are in
 * simulation/landlord.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { LOAN_RULES } from '../simulation/bankSimulation';
import { interestWords, overWords, termWords } from './loanWords';
import { usualRent } from '../simulation/foodMarketSimulation';
import {
  buildingBids,
  buildingInfo,
  buildingOffersFor,
  buildingsForSale,
  buildingsOwned,
  buildingTerms,
  buildingWord,
  rentOptions,
  tenantOf,
  type BuildingInfo,
  type BuildingOutcome,
  type BuildingSaleOutcome,
  type RentRefusal,
} from '../simulation/landlord';
import { knownAs } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { averageProfit as averageProfitOf } from '../simulation/workSimulation';
import { hasTrackRecord } from '../simulation/investmentSimulation';
import { TOWNS } from '../world/worldMap';

/** What a choice in the building menus means. */
export type BuildingChoice =
  | { kind: 'list'; townId: string; page: number }
  | { kind: 'pick'; buildingId: string }
  | { kind: 'down'; buildingId: string; downPercent: number }
  | { kind: 'buy'; buildingId: string; downPercent: number; termDays: number }
  | { kind: 'mine'; page: number }
  | { kind: 'own'; buildingId: string }
  | { kind: 'rent'; buildingId: string; percent: number }
  | { kind: 'sell-menu'; buildingId: string }
  | { kind: 'sell'; buildingId: string; buyerId: string }
  | { kind: 'take'; offerId: string }
  | { kind: 'done' };

const PREFIX = 'prop|';
/** Buildings shown at a time (the menu has room for about nine rows). */
export const BUILDINGS_PER_PAGE = 6;

function choiceId(c: BuildingChoice): string {
  switch (c.kind) {
    case 'list':
      return `${PREFIX}list|${c.townId}|${c.page}`;
    case 'pick':
      return `${PREFIX}pick|${c.buildingId}`;
    case 'down':
      return `${PREFIX}down|${c.buildingId}|${c.downPercent}`;
    case 'buy':
      return `${PREFIX}buy|${c.buildingId}|${c.downPercent}|${c.termDays}`;
    case 'mine':
      return `${PREFIX}mine|${c.page}`;
    case 'own':
      return `${PREFIX}own|${c.buildingId}`;
    case 'rent':
      return `${PREFIX}rent|${c.buildingId}|${c.percent}`;
    case 'sell-menu':
      return `${PREFIX}sell-menu|${c.buildingId}`;
    case 'sell':
      return `${PREFIX}sell|${c.buildingId}|${c.buyerId}`;
    case 'take':
      return `${PREFIX}take|${c.offerId}`;
    case 'done':
      return `${PREFIX}done`;
  }
}

/** The menu id of a purchase (cash is 100% down with no term), so other menus can offer the same buy. */
/** The id of choosing how long to take over a loan, with this much down. */
export const downChoiceId = (buildingId: string, downPercent: number): string => choiceId({ kind: 'down', buildingId, downPercent });

export function buyChoiceId(buildingId: string, downPercent: number, termDays: number): string {
  return choiceId({ kind: 'buy', buildingId, downPercent, termDays });
}

/** The choice a menu option stands for, or null if it isn't one of these. */
export function readBuildingChoice(id: string): BuildingChoice | null {
  if (!id.startsWith(PREFIX)) return null;
  const [kind, a, b, c] = id.slice(PREFIX.length).split('|');
  const n = (x: string | undefined) => (x !== undefined && /^\d+$/.test(x) ? Number(x) : null);
  if (kind === 'done') return { kind };
  if (kind === 'mine' && n(a) !== null) return { kind, page: n(a)! };
  if (!a) return null;
  if (kind === 'own') return { kind, buildingId: a };
  if (kind === 'rent' && n(b) !== null) return { kind, buildingId: a, percent: n(b)! };
  if (kind === 'sell-menu') return { kind, buildingId: a };
  if (kind === 'sell' && b) return { kind, buildingId: a, buyerId: b };
  if (kind === 'take') return { kind, offerId: a };
  if (kind === 'list' && n(b) !== null) return { kind, townId: a, page: n(b)! };
  if (kind === 'pick') return { kind, buildingId: a };
  if (kind === 'down' && n(b) !== null) return { kind, buildingId: a, downPercent: n(b)! };
  if (kind === 'buy' && n(b) !== null && n(c) !== null) return { kind, buildingId: a, downPercent: n(b)!, termDays: n(c)! };
  return null;
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const capitalise = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Who owns a building, in a word or two. */
function ownerName(world: WorldState, b: BuildingInfo): string {
  if (b.ownerId === null) return 'the council';
  if (world.banks[b.ownerId]) return 'the bank';
  const person = world.people[b.ownerId];
  return person ? knownAs(person) : 'someone';
}

/** One building in the list: "Shop (council): 90 coins, rent 6 a day". */
function listLabel(world: WorldState, b: BuildingInfo): string {
  const who = b.marketId ? '' : b.living > 0 ? `, ${b.living} living there` : ', empty';
  return `${capitalise(buildingWord(world, b.buildingId))} (${ownerName(world, b)}${who}): ${coins(b.price!)}, rent ${b.rent} a day`;
}

/** The buildings for sale in a town, a page at a time. Null if there are none. */
export function buildingList(world: WorldState, townId: string, page = 0): { line: string; choices: ChoiceOption[] } | null {
  const all = buildingsForSale(world, townId);
  if (all.length === 0) return null;
  const pages = Math.ceil(all.length / BUILDINGS_PER_PAGE);
  const at = Math.min(Math.max(0, page), pages - 1);
  const shown = all.slice(at * BUILDINGS_PER_PAGE, (at + 1) * BUILDINGS_PER_PAGE);
  const more = pages > 1 ? [{ id: choiceId({ kind: 'list', townId, page: (at + 1) % pages }), label: at + 1 < pages ? 'More...' : 'Back to the cheapest' }] : [];
  return {
    line: `Buildings for sale in ${TOWNS[townId]?.name ?? townId}, cheapest first (${at + 1} of ${pages}). The council sells at half what they're worth; owners want 10% over. Rent comes to you every day.`,
    choices: [...shown.map((b) => ({ id: choiceId({ kind: 'pick', buildingId: b.buildingId }), label: listLabel(world, b) })), ...more, { id: choiceId({ kind: 'done' }), label: 'Never mind' }],
  };
}

/** One building: what it is, and how to pay for it. */
export function buildingPayMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } | null {
  const b = buildingInfo(world, buildingId);
  if (b.price === null) return null;
  const business = b.marketId ? world.markets[b.marketId] : null;
  const tenant = business
    ? ` ${business.ownerId === 'player' ? 'Your own business' : `${knownAs(world.people[business.ownerId])}'s ${buildingWord(world, buildingId)}`} trades there, paying ${coins(b.rent)} a day.`
    : b.living > 0
      ? ` ${b.living} ${b.living === 1 ? 'person lives' : 'people live'} there, paying ${coins(b.rent)} a day between them.`
      : ' Nobody lives there yet.';
  return {
    line: `A ${buildingWord(world, buildingId)} owned by ${ownerName(world, b)}, worth ${coins(b.value)}. Yours for ${coins(b.price)}.${tenant}`,
    choices: [
      { id: choiceId({ kind: 'buy', buildingId, downPercent: 100, termDays: 0 }), label: `Pay cash (${coins(b.price)})` },
      ...LOAN_RULES.downPaymentPercents.map((down) => ({
        id: choiceId({ kind: 'down', buildingId, downPercent: down }),
        label: `Bank loan, ${down}% down (${coins(Math.ceil((b.price! * down) / 100))})`,
      })),
      { id: choiceId({ kind: 'list', townId: b.townId, page: 0 }), label: 'Back to the list' },
    ],
  };
}

/** How long to take paying the loan off, with each term's daily payment against the rent. */
export function buildingTermMenu(world: WorldState, buildingId: string, downPercent: number): { line: string; choices: ChoiceOption[] } | null {
  const first = buildingTerms(world, buildingId, downPercent);
  if (!first) return null;
  return {
    line: `The bank lends ${coins(first.borrowed)} ${interestWords()}. It brings in ${coins(first.rent)} a day, and the bank wants the rent to cover the payment. How long do you want?`,
    choices: [
      ...LOAN_RULES.termDays.map((days) => {
        const terms = buildingTerms(world, buildingId, downPercent, days)!;
        const short = terms.payment > terms.rent ? ', more than the rent' : '';
        return { id: choiceId({ kind: 'buy', buildingId, downPercent, termDays: days }), label: `${overWords(days)}: ${coins(terms.payment)} a day${short}` };
      }),
      { id: choiceId({ kind: 'pick', buildingId }), label: 'Back' },
    ],
  };
}

/** What happened when the player tried to buy. */
export function buildingReply(world: WorldState, buildingId: string, outcome: BuildingOutcome): string {
  if (outcome.done) {
    const t = outcome.terms;
    const loan = t.borrowed > 0 ? ` You put down ${coins(t.down)} and owe the bank ${coins(t.owed)}: ${coins(t.payment)} a day for ${termWords(t.termDays)}.` : '';
    return `The ${buildingWord(world, buildingId)} is yours, for ${coins(t.price)}. Its rent comes to you from tomorrow.${loan} Landlord life suits you.`;
  }
  switch (outcome.reason) {
    case 'not-for-sale':
      return "That one isn't for sale any more.";
    case 'cannot-afford':
      return "You haven't got the money for that. Maybe lean on someone first.";
    case 'no-bank':
      return "There's no bank near enough to lend you the money.";
    case 'bank-short':
      return "No bank has that much to lend right now.";
    case 'not-covered':
      return "The bank says no: the rent wouldn't cover the payments. Put more down, or take longer.";
  }
}

// --- the player's own buildings ---

/** "the shop in Blackley". */
function placeOf(world: WorldState, buildingId: string): string {
  const b = buildingInfo(world, buildingId);
  return `the ${buildingWord(world, buildingId)} in ${TOWNS[b.townId]?.name ?? b.townId}`;
}

/** The player's buildings, a page at a time. Null if they have none. */
export function myBuildingsMenu(world: WorldState, page = 0): { line: string; choices: ChoiceOption[] } | null {
  const all = buildingsOwned(world);
  if (all.length === 0) return null;
  const pages = Math.ceil(all.length / BUILDINGS_PER_PAGE);
  const at = Math.min(Math.max(0, page), pages - 1);
  const shown = all.slice(at * BUILDINGS_PER_PAGE, (at + 1) * BUILDINGS_PER_PAGE);
  const total = all.reduce((sum, b) => sum + b.rent, 0);
  const more = pages > 1 ? [{ id: choiceId({ kind: 'mine', page: (at + 1) % pages }), label: at + 1 < pages ? 'More...' : 'Back to the first' }] : [];
  return {
    line: `Your buildings bring in ${coins(total)} a day in rent (${at + 1} of ${pages}). Which one?`,
    choices: [
      ...shown.map((b) => ({ id: choiceId({ kind: 'own', buildingId: b.buildingId }), label: `${capitalise(placeOf(world, b.buildingId))}: rent ${b.rent} a day` })),
      ...more,
      { id: choiceId({ kind: 'done' }), label: 'Never mind' },
    ],
  };
}

/** One of the player's buildings: who's in it, and the rents to choose from (for someone else's business). */
export function myBuildingMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } {
  const b = buildingInfo(world, buildingId);
  const tenant = tenantOf(world, buildingId);
  const back = { id: choiceId({ kind: 'mine', page: 0 }), label: 'Back' };
  const offers = buildingOffersFor(world).filter((o) => o.buildingId === buildingId).length;
  const sell = { id: choiceId({ kind: 'sell-menu', buildingId }), label: offers > 0 ? `Sell it (${offers} ${offers === 1 ? 'offer' : 'offers'} waiting)` : 'Sell it' };
  if ('refusal' in tenant) {
    const why: Record<RentRefusal, string> = {
      'not-yours': "It isn't yours any more.",
      'no-business': `${b.living > 0 ? `${b.living} living there pay` : 'Nobody lives there yet. Tenants would pay'} the town's going rent for a roof, ${coins(b.rent)} a day in all. Home rents follow the town.`,
      'own-business': `Your own business trades from it. Raising its rent would only be paying yourself.`,
    };
    return { line: `${capitalise(placeOf(world, buildingId))}. ${why[tenant.refusal]}`, choices: tenant.refusal === 'not-yours' ? [back] : [sell, back] };
  }
  const market = world.markets[tenant.marketId];
  const usual = usualRent(market);
  const name = knownAs(world.people[market.ownerId]);
  const label = (o: { percent: number; rent: number }) => {
    const note = o.percent === 100 ? 'the usual' : o.percent >= 300 ? 'eye-watering' : o.percent >= 200 ? 'a squeeze' : 'a nudge';
    return `${coins(o.rent)} a day (${note})${market.rent === o.rent ? ' ◀' : ''}`;
  };
  return {
    // Until a week's takings are in, nobody can say what it makes (the same rule as buying it).
    line: `${capitalise(placeOf(world, buildingId))}: ${name} pays ${market.rent} a day (usual ${usual}), ${hasTrackRecord(market) ? `makes ~${averageProfitOf(market)} after it` : "hasn't a week's takings yet, so nobody knows what it makes after that"}. Squeeze too hard: staff go, or they close.`,
    choices: [...rentOptions(world, tenant.marketId).map((o) => ({ id: choiceId({ kind: 'rent', buildingId, percent: o.percent }), label: label(o) })), sell, back],
  };
}

/** What happened when the player set the rent. */
export function rentReply(world: WorldState, buildingId: string, outcome: { done: true; rent: number; was: number } | { done: false; reason: RentRefusal }): string {
  if (!outcome.done) return outcome.reason === 'not-yours' ? "That building isn't yours." : outcome.reason === 'no-business' ? 'Home rents follow the town.' : "That'd only be paying yourself.";
  const tenant = tenantOf(world, buildingId);
  const name = 'marketId' in tenant ? knownAs(world.people[world.markets[tenant.marketId].ownerId]) : 'The tenant';
  if (outcome.rent > outcome.was) return `Rent up, ${outcome.was} to ${outcome.rent}. ${name}: "You can't be serious." You are.`;
  if (outcome.rent < outcome.was) return `Rent down from ${outcome.was} to ${outcome.rent} a day. ${name} looks for the catch.`;
  return `The rent stays at ${outcome.rent} a day.`;
}

/** Selling one of the player's buildings: offers made for it first, then the best bids. */
export function sellBuildingMenu(world: WorldState, buildingId: string): { line: string; choices: ChoiceOption[] } {
  const info = buildingInfo(world, buildingId);
  const owed = world.property[buildingId]?.owed ?? 0;
  const offers = buildingOffersFor(world).filter((o) => o.buildingId === buildingId);
  const bids = buildingBids(world, buildingId);
  const who = (id: string) => (world.people[id] ? knownAs(world.people[id]) : 'Someone');
  const loan = owed > 0 ? ` You still owe ${coins(owed)} on it, paid off from the price.` : '';
  const none = offers.length === 0 && bids.length === 0 ? ' Nobody around has the money for it right now.' : '';
  return {
    line: `Selling ${placeOf(world, buildingId)}, worth ${coins(info.value)}.${loan}${none}`,
    choices: [
      ...offers.map((o) => ({ id: choiceId({ kind: 'take', offerId: o.id }), label: `${who(o.buyerId)}'s offer: ${coins(o.price)} (until day ${o.untilDay})` })),
      ...bids.map((b) => ({ id: choiceId({ kind: 'sell', buildingId, buyerId: b.buyerId }), label: `${who(b.buyerId)} bids ${coins(b.price)}` })),
      { id: choiceId({ kind: 'own', buildingId }), label: 'Keep it' },
    ],
  };
}

/** What happened when the player tried to sell. */
export function buildingSaleReply(world: WorldState, outcome: BuildingSaleOutcome): string {
  if (outcome.done) {
    const loan = outcome.loanPaid > 0 ? `, ${coins(outcome.loanPaid)} of it to clear your loan` : '';
    return `Sold to ${knownAs(world.people[outcome.buyerId])} for ${coins(outcome.price)}${loan}. "Pleasure doing business." Their bank will be taking it from here.`;
  }
  switch (outcome.reason) {
    case 'not-yours':
      return "That building isn't yours any more.";
    case 'no-buyer':
      return "They can't raise the money any more. Their bank said no.";
    case 'loan-too-big':
      return "The price wouldn't clear what you owe on it, even with your savings.";
    case 'offer-lapsed':
      return 'That offer has lapsed. They bought something else, or lost interest.';
  }
}
