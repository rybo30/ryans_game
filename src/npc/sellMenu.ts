/**
 * Selling what the player owns (the user's design, 2026-12-03): from the
 * businesses panel, S opens a menu of the player's businesses and shares,
 * and any offers people have made. Picking a business shows who'd buy it
 * and for how much (the best few bids); picking an offer takes it, if it's
 * still good. This file offers the choices and words the replies; the
 * actions are in simulation/playerActions.ts. No Phaser code.
 */

import type { ChoiceOption } from '../dialogue/Conversation';
import { businessWord } from '../simulation/farmSimulation';
import { knownAs, PLAYER_ID } from '../simulation/people';
import { bidsFor, playerStake, type SellOutcome } from '../simulation/playerActions';
import { townNameOf } from '../simulation/portfolio';
import { loanId } from '../simulation/bankSimulation';
import type { WorldState } from '../simulation/world';

/** What a choice in the sell menus means. */
export type SellChoice =
  | { kind: 'holding'; marketId: string }
  | { kind: 'bid'; marketId: string; buyerId: string }
  | { kind: 'offer'; offerId: string }
  | { kind: 'keep' };

const PREFIX = 'sell|';

function choiceId(choice: SellChoice): string {
  switch (choice.kind) {
    case 'holding':
      return `${PREFIX}holding|${choice.marketId}`;
    case 'bid':
      return `${PREFIX}bid|${choice.marketId}|${choice.buyerId}`;
    case 'offer':
      return `${PREFIX}offer|${choice.offerId}`;
    case 'keep':
      return `${PREFIX}keep`;
  }
}

/** The sell choice a menu option stands for, or null if it isn't one. */
export function readSellChoice(id: string): SellChoice | null {
  if (!id.startsWith(PREFIX)) return null;
  const [kind, a, b] = id.slice(PREFIX.length).split('|');
  if (kind === 'holding' && a) return { kind, marketId: a };
  if (kind === 'bid' && a && b) return { kind, marketId: a, buyerId: b };
  if (kind === 'offer' && a) return { kind, offerId: a };
  if (kind === 'keep') return { kind };
  return null;
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** "the shop in Crestview", or "your 25% of Marta's shop in Tin Street". */
export function holdingName(world: WorldState, marketId: string): string {
  const market = world.markets[marketId];
  const where = `${businessWord(marketId)} in ${townNameOf(world, marketId)}`;
  if (!market || market.ownerId === PLAYER_ID) return `the ${where}`;
  const owner = world.people[market.ownerId];
  return `your ${playerStake(world, marketId)}% of ${owner ? knownAs(owner) : 'its owner'}'s ${where}`;
}

/** The first menu: everything the player could sell, and the offers they've had. Null if there's nothing. */
export function sellMenu(world: WorldState): { line: string; choices: ChoiceOption[] } | null {
  const held = Object.keys(world.markets)
    .sort()
    .filter((id) => playerStake(world, id) > 0);
  const offers = Object.entries(world.offers ?? {})
    .filter(([, o]) => o.untilDay >= world.day && world.markets[o.marketId]?.ownerId === PLAYER_ID && world.people[o.buyerId])
    .sort(([, a], [, b]) => b.price - a.price);
  if (held.length === 0) return null;
  const choices: ChoiceOption[] = [
    ...offers.map(([id, o]) => ({
      id: choiceId({ kind: 'offer', offerId: id }),
      label: `Take ${knownAs(world.people[o.buyerId])}'s ${coins(o.price)} for ${holdingName(world, o.marketId)} (until day ${o.untilDay})`,
    })),
    ...held.map((id) => ({ id: choiceId({ kind: 'holding', marketId: id }), label: `Sell ${holdingName(world, id)}` })),
    { id: choiceId({ kind: 'keep' }), label: 'Never mind' },
  ];
  return { line: offers.length > 0 ? 'Take an offer, or put something up for sale?' : 'What do you want to put up for sale?', choices };
}

/** The second menu: who'd buy this, best first. Null if nobody would. */
export function bidMenu(world: WorldState, marketId: string): { line: string; choices: ChoiceOption[] } | null {
  const bids = bidsFor(world, marketId);
  if (bids.length === 0) return null;
  // Two bidders with the same first name go by their full names.
  const short = bids.map((b) => knownAs(world.people[b.buyerId]));
  const nameOf = (i: number) => (short.filter((n) => n === short[i]).length > 1 ? world.people[bids[i].buyerId].name : short[i]);
  const owed = world.loans?.[loanId(PLAYER_ID, marketId)]?.owed ?? 0;
  const loan = owed > 0 ? ` The bank takes the ${coins(owed)} you still owe on it out of the price.` : '';
  return {
    line: `Word gets round that ${holdingName(world, marketId)} is for sale. The best bids:${loan}`,
    choices: [
      ...bids.map((b, i) => ({ id: choiceId({ kind: 'bid', marketId, buyerId: b.buyerId }), label: `Sell to ${nameOf(i)} for ${coins(b.price)}` })),
      { id: choiceId({ kind: 'keep' }), label: 'Keep it' },
    ],
  };
}

/** Why nobody bids for something the player wants to sell. */
export function noBidsLine(world: WorldState, marketId: string): string {
  const market = world.markets[marketId];
  if (market?.wrecked) return `Nobody wants ${holdingName(world, marketId)} in that state. Get it repaired first.`;
  return `Nobody will bid for ${holdingName(world, marketId)} right now: buyers want a full week of takings, and a profit. Or nobody nearby has the money.`;
}

/** A buyer's parting shot, picked by the price so it doesn't change on a whim. */
const PARTING = [
  '"Pleasure doing business. Mostly."',
  '"I\'d count that twice if I were you. I didn\'t."',
  '"Don\'t come back and smash it up. I know your type."',
  '"A fair price. For me."',
];

/** What the player hears once a sale is done, or why it fell through. */
export function sellReplyLine(world: WorldState, before: WorldState, marketId: string, outcome: SellOutcome): string {
  if (!outcome.done) {
    switch (outcome.reason) {
      case 'not-yours':
        return "That isn't yours to sell any more.";
      case 'no-buyer':
        return 'The buyer has gone quiet. Their money seems to have found somewhere else to be.';
      case 'loan-too-big':
        return "The bank wants paying off in full first, and the price plus your savings won't cover what you owe.";
      case 'offer-lapsed':
        return 'Too late: that offer has lapsed. You keep it.';
    }
  }
  const buyer = world.people[outcome.buyerId];
  const loan = outcome.loanPaid > 0 ? ` The bank took ${coins(outcome.loanPaid)} to clear your loan.` : '';
  return `Sold ${holdingName(before, marketId)} to ${buyer ? knownAs(buyer) : 'the buyer'} for ${coins(outcome.price)}.${loan} ${PARTING[outcome.price % PARTING.length]}`;
}
