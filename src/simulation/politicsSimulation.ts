/**
 * The politics simulation: a local politician who buys up struggling
 * businesses.
 *
 * The politician watches for bad news (a shop robbed or wrecked, an owner
 * betrayed by the police they paid, a till in debt) and turns up soon after
 * with an offer to buy the business. He lowballs: he offers a share of what
 * the business is worth, less any repairs it needs, and raises the share a
 * little each time he's turned down.
 *
 * The owner weighs the offer against how bad things are. An owner who is
 * doing fine never sells; the more desperate they are, and the bigger the
 * offer is next to the money they have, the more tempting it becomes.
 * Selling the shop also means losing the home above it.
 *
 * After a sale the politician owns the business and runs it for profit,
 * under the same rules as any other owner. His personal money is kept in
 * the world's `people`, like any market owner's.
 */
import { tenTimes } from '../config/realAmerica';

export const POLITICS_RULES = {
  /** The politician's savings at the start. */
  startingBank: 6000,
  /** What a working business is worth to him, in days of its rent. */
  valueDaysOfRent: 50,
  /** His first offer for a business: this share of its value. */
  openingOfferPercent: 40,
  /** Each time an owner turns him down, his next offer is this much higher (as a share of value). */
  raisePerRefusalPercent: 15,
  /** He never offers more than this share of its value. */
  maxOfferPercent: 100,
  /** Days he waits after an offer before making another to the same owner. */
  daysBetweenOffers: 7,
  /** Owners turn down an offer by this weight; it's their livelihood and their home. */
  attachment: 6,
  /** How strongly desperation pushes an owner towards selling. */
  sellWeight: 1,
} as const;

// (Ten times as much in Real America.)
tenTimes(POLITICS_RULES, 'startingBank');

/**
 * A politician's dealings. The politician is a person (same id in the
 * world's `people`), whose name and money are kept there.
 */
export interface PoliticianState {
  id: string;
  /** His dealings with each business he has made an offer for, by market id. */
  offers: Record<string, OfferHistory>;
}

export interface OfferHistory {
  /** The world day of his latest offer. */
  lastOfferDay: number;
  /** How many times the owner has turned him down. */
  refusals: number;
}

export function createCouncillorVoss(): PoliticianState {
  return { id: 'councillor-voss', offers: {} };
}

/** The kinds of bad news that bring the politician round with an offer. */
export type BadNews = 'wrecked' | 'robbed' | 'betrayed' | 'in-debt';

// --- the offer ---

/** What the business would be worth to him if it were in working order. */
export function businessValue(rent: number): number {
  return rent * POLITICS_RULES.valueDaysOfRent;
}

/**
 * What he offers: a share of the business's value (bigger after each
 * refusal), less whatever it would cost to repair. Never below 0.
 */
export function offerPrice(history: OfferHistory | undefined, rent: number, repairsNeeded: number): number {
  const { openingOfferPercent, raisePerRefusalPercent, maxOfferPercent } = POLITICS_RULES;
  const percent = Math.min(maxOfferPercent, openingOfferPercent + raisePerRefusalPercent * (history?.refusals ?? 0));
  return Math.max(0, Math.round((businessValue(rent) * percent) / 100) - repairsNeeded);
}

/** Whether he is ready to make another offer for this business: not too soon after the last one. */
export function readyToOffer(history: OfferHistory | undefined, day: number): boolean {
  return !history || day - history.lastOfferDay >= POLITICS_RULES.daysBetweenOffers;
}

// --- the owner's decision ---

/** What an owner weighs when an offer arrives. Plain numbers, so any business can supply them. */
export interface OwnerSituation {
  /** Savings plus whatever is in the till. */
  money: number;
  /** The building is wrecked and they can't afford to repair it. */
  stuckWrecked: boolean;
  /** The till is in debt. */
  inDebt: boolean;
  /** How many times a gang has punished them. */
  timesPunished: number;
  /** How much they trust the police officer protecting them, from 0 to 1 (1 if there's no officer). */
  trustInPolice: number;
}

export type SellResponse = 'sell' | 'keep';

/**
 * How desperate the owner is: 0 when nothing is wrong. Being stuck with a
 * wrecked building or a till in debt counts most; fear of the gang and
 * losing faith in the police add to it.
 */
export function desperation(situation: OwnerSituation): number {
  return (
    (situation.stuckWrecked ? 3 : 0) +
    (situation.inDebt ? 2 : 0) +
    0.5 * Math.min(situation.timesPunished, 3) +
    (1 - situation.trustInPolice)
  );
}

/**
 * How appealing selling and keeping the business are. Selling appeals in
 * proportion to how desperate the owner is, and how much the offer means
 * next to the money they already have: a small offer to an owner with
 * plenty saved hardly tempts them, however bad things are.
 */
export function scoreSellOffer(price: number, situation: OwnerSituation): Record<SellResponse, number> {
  const meaning = price / Math.max(1, price + Math.max(0, situation.money));
  return {
    sell: POLITICS_RULES.sellWeight * desperation(situation) * meaning,
    keep: POLITICS_RULES.attachment,
  };
}

/** The politician's record after making an offer. */
export function recordOffer(politician: PoliticianState, marketId: string, day: number, accepted: boolean): PoliticianState {
  const previous = politician.offers[marketId];
  const history: OfferHistory = {
    lastOfferDay: day,
    refusals: (previous?.refusals ?? 0) + (accepted ? 0 : 1),
  };
  return { ...politician, offers: { ...politician.offers, [marketId]: history } };
}
