/**
 * Investing: the rich buy going businesses (the user's design, 2026-12-02).
 * "Rich people should really be trying to buy existing businesses ... they
 * should be willing to pay a premium as long as it's still a profitable
 * transaction."
 *
 * - **What a business is worth** to someone is its average daily profit
 *   over the last week, divided by the daily return they require of a
 *   business (`businessReturnPercent`): the till comes with it, debts and
 *   all. A business is far riskier than a loan (many fail), so buyers want
 *   `businessRiskMultiple` times what they'd want of lending: a few weeks'
 *   profit pays it back (the user, 2026-12-03: one making 30 coins a day
 *   should go for 800 to 1,000, not 7,000).
 * - **The required return** is the market's interest rate plus a risk
 *   premium. The interest rate is what the banks charge, spread over a
 *   loan's days (`BANK_RULES.interestPercent` over
 *   `MARKET_RULES.valueDaysOfRent`). The premium moves with the market:
 *   it's the share of businesses losing money on average this week
 *   (`marketRisk`), times `riskPremiumPercent`, and each person weighs it
 *   by their nerve (the bold half as much, the timid half as much again).
 * - **Asking price:** an owner won't sell for less than their own value
 *   of it plus `attachmentPercent` (their livelihood), and more again if
 *   they live above it.
 * - **Buying:** each day someone with spare savings
 *   (`minInvestorSavings`) looks around their county with a chance that
 *   grows with ambition, and buys the business that's the best bargain to
 *   them: one they value above its owner's asking price and can pay for
 *   with `keepAfterBuying` left over. They pay the asking price: a premium
 *   to the owner, but still worth it to them.
 */

import { firstBusinessLoan } from './bankSimulation';
import { BANK_RULES } from './bankSimulation';
import { FOOD_MARKET_RULES, repairBill, type FoodMarketState } from './foodMarketSimulation';
import type { PersonState, Traits } from './people';
import { salePrice, type Relationships } from './relationships';
import { MARKET_RULES } from './propertySimulation';
import { averageProfit, WORK_RULES } from './workSimulation';

// (The investment settings are in config/economy.ts, as INVEST_RULES.)
import { INVEST_RULES } from '../config/economy';
export { INVEST_RULES };

/** The market's interest rate, in percent a day: the banks' charge on a loan, spread over its days. */
export function interestPercentPerDay(): number {
  return INVEST_RULES.buildingReturnPercent ?? BANK_RULES.interestPercent / MARKET_RULES.valueDaysOfRent;
}

/** Whether a business has a full week of profits to judge it by (banks aren't for sale). */
export function hasTrackRecord(market: FoodMarketState): boolean {
  return market.kind !== 'bank' && market.profitHistory.length >= WORK_RULES.profitDaysRemembered;
}

/** How risky business looks right now: the share of businesses with a track record losing money on average (0 to 1). */
export function marketRisk(markets: readonly FoodMarketState[]): number {
  const judged = markets.filter(hasTrackRecord);
  if (judged.length === 0) return 0;
  return judged.filter((m) => averageProfit(m) < 0).length / judged.length;
}

/** The daily return, in percent, someone with this nerve requires of a business, given the market's risk. */
export function requiredReturnPercent(traits: Traits, risk: number): number {
  return interestPercentPerDay() + risk * INVEST_RULES.riskPremiumPercent * (1.5 - traits.nerve);
}

/** The daily return, in percent, someone requires of a business (rather than a loan or a building): `businessRiskMultiple` times their usual. */
export function businessReturnPercent(traits: Traits, risk: number): number {
  return requiredReturnPercent(traits, risk) * INVEST_RULES.businessRiskMultiple;
}

/** What a business is worth to someone who requires this return: its average daily profit over that return, plus its till. Nothing if it isn't making money. */
export function businessWorth(market: FoodMarketState, returnPercent: number): number {
  const profit = averageProfit(market);
  if (profit <= 0 || returnPercent <= 0) return 0;
  return Math.round((profit * 100) / returnPercent + market.cash);
}

/** What its owner would sell it for: their own value of it, plus their attachment to it (more if they live above it). */
export function askingPrice(market: FoodMarketState, owner: PersonState, risk: number, buyerId?: string, relationships: Relationships = {}): number {
  const attachment = INVEST_RULES.attachmentPercent + (owner.homeId === market.buildingId ? INVEST_RULES.homeAttachmentPercent : 0);
  const own = businessWorth(market, businessReturnPercent(owner.traits, risk));
  const base = own <= 0 ? 0 : Math.round((own * (100 + attachment)) / 100);
  // Asked of a particular buyer, the owner's feelings for them move the price (see relationships.ts).
  return buyerId === undefined ? base : salePrice(base, relationships, market.ownerId, buyerId);
}

/** The chance today that someone with these savings looks around for a business to buy. */
export function lookChance(person: PersonState, savings: number): number {
  if (savings < INVEST_RULES.minInvestorSavings || person.jailedUntil !== null || person.role === 'officer') return 0;
  return (INVEST_RULES.lookChancePercent / 100) * (0.5 + person.traits.ambition);
}

/**
 * The best buy for someone among `markets`: the business they value most
 * above its asking price, that they can pay for and keep
 * `keepAfterBuying`. Their own businesses, wrecked ones, ones without a
 * track record and ones not making money are passed over. Null if nothing
 * is worth it.
 */
export function bestBuy(
  buyerId: string,
  buyer: PersonState,
  savings: number,
  markets: readonly FoodMarketState[],
  ownerOf: (market: FoodMarketState) => PersonState | undefined,
  risk: number,
  relationships: Relationships = {},
): { marketId: string; price: number } | null {
  const mine = businessReturnPercent(buyer.traits, risk);
  let best: { marketId: string; price: number; gain: number } | null = null;
  for (const market of markets) {
    if (market.ownerId === buyerId || market.wrecked || !hasTrackRecord(market)) continue;
    const owner = ownerOf(market);
    if (!owner) continue;
    const price = askingPrice(market, owner, risk, buyerId, relationships);
    if (price <= 0) continue;
    const gain = businessWorth(market, mine) - price;
    if (gain <= 0 || savings - price < INVEST_RULES.keepAfterBuying) continue;
    if (!best || gain > best.gain || (gain === best.gain && market.id < best.marketId)) best = { marketId: market.id, price, gain };
  }
  return best ? { marketId: best.marketId, price: best.price } : null;
}

/**
 * The first business somebody would borrow for (the user, 2027-01-01; see firstBusinessLoan): not an investor's bargain, but a
 * living. At its owner's asking price, the one that leaves them the most over its loan payment, as long as that's more than
 * the `pay` they'd give up. Null if none is, or no bank would lend for it.
 */
export function bestFirstBusiness(
  buyerId: string,
  savings: number,
  pay: number,
  markets: readonly FoodMarketState[],
  ownerOf: (market: FoodMarketState) => PersonState | undefined,
  risk: number,
  relationships: Relationships = {},
): { marketId: string; price: number; loan: NonNullable<ReturnType<typeof firstBusinessLoan>> } | null {
  let best: { marketId: string; price: number; loan: NonNullable<ReturnType<typeof firstBusinessLoan>>; left: number } | null = null;
  for (const market of markets) {
    const owner = ownerOf(market);
    if (!owner || market.ownerId === buyerId || market.wrecked || !hasTrackRecord(market)) continue;
    const price = askingPrice(market, owner, risk, buyerId, relationships);
    const loan = price > 0 ? firstBusinessLoan(savings, price, averageProfit(market)) : null;
    if (!loan) continue;
    const left = averageProfit(market) - loan.terms.payment - pay;
    if (left > 0 && (!best || left > best.left || (left === best.left && market.id < best.marketId))) best = { marketId: market.id, price, loan, left };
  }
  return best ? { marketId: best.marketId, price: best.price, loan: best.loan } : null;
}

/**
 * What someone would bid for a business (or `sharePercent` of its profit)
 * that's up for sale: what it's worth to them, less a little to make it a
 * bargain; for a wrecked one, less the repairs still to pay for and the
 * takings lost while it's shut. No more than they can pay and keep
 * `keepAfterBuying`. 0 if they wouldn't bid: it has no track record, isn't
 * making money, or they haven't the savings to invest (see lookChance).
 */
export function bidFor(
  market: FoodMarketState,
  buyer: PersonState,
  savings: number,
  risk: number,
  sharePercent = 100,
  /** For a wrecked one: what's still to pay for repairs, and the days until it opens (see damageOf in playerActions.ts). */
  damage: { repairs: number; daysShut: number } = { repairs: repairBill(market), daysShut: FOOD_MARKET_RULES.repairTakesDays },
  /** Who is bidding (their owner's feelings for them move the bid). Without it, the bid is the posted one. */
  buyerId?: string,
  relationships: Relationships = {},
): number {
  if (!hasTrackRecord(market) || savings < INVEST_RULES.minInvestorSavings || buyer.jailedUntil !== null || buyer.role === 'officer') return 0;
  let worth = businessWorth(market, businessReturnPercent(buyer.traits, risk));
  if (worth <= 0) return 0;
  if (market.wrecked) worth -= damage.repairs + Math.max(0, averageProfit(market)) * damage.daysShut;
  const bid = Math.floor((worth * (100 - INVEST_RULES.bidMarginPercent) * sharePercent) / 10000);
  const moved = buyerId === undefined ? bid : salePrice(bid, relationships, market.ownerId, buyerId);
  return Math.max(0, Math.min(moved, savings - INVEST_RULES.keepAfterBuying));
}
