/**
 * Running the player's own businesses by hand (the user's design,
 * 2026-12-03: from the businesses panel, "everything can be done
 * remotely"). Whatever the player doesn't set, the manager (the
 * simulation) carries on deciding, so the money keeps coming in:
 *
 * - **Price** (shops and luxury stores): a price the business keeps to,
 *   in steps around its usual price. Customers weigh it as always: cheaper
 *   draws more of them, dearer fewer.
 * - **Wages**: what everyone on the staff is paid, and what new hands are
 *   offered, from the minimum wage up. Workers on low pay weigh the gang
 *   life against their wage, so pay keeps people.
 * - **Staff**: hiring someone looking for work in town, or letting the
 *   newest hand go. Doing either takes staffing off the manager (who
 *   would otherwise undo it at closing) until the player hands it back.
 *
 * Settings live on the business (`setPrice`, `setWage`, `staffByHand`)
 * and are cleared when it changes hands. No Phaser code. Money only
 * changes hands at closing, as wages, so none of this makes or loses any.
 */

import { mediaPrice } from './mediaSimulation';
import { bankruptcyRefusal, closingRefusal, type BankruptcyRefusal } from './bankruptcy';
import { AD_RULES, campaignCost } from './advertisingSimulation';
import { buildingById, countyOf } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { intoPocket } from './playerActions';
import { PIT_RULES } from './pitSimulation';
import { KENNEL_RULES } from './kennelSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import { luxuryPrice } from './luxurySimulation';
import { wholesalePrice } from './industrySimulation';
import { isHireable } from './justiceSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { hiringRules } from './playerActions';
import { hire, letGo, wageToOffer, WORK_RULES } from './workSimulation';
import { MAX_EVENTS, type JobEvent, type WorldEvent, type WorldState } from './world';
import { applyInteractions } from './relationships';

export const MANAGE_RULES = {
  /** The prices the player can choose, in percent of the usual price (a shop's base price, a luxury store's list price). */
  pricePercents: [70, 85, 100, 125, 150],
  /** The wages the player can choose (the first is the minimum wage; the rest must stay above it). */
  wages: WORK_RULES.playerWageChoices,
} as const;

/** A pit's admission, and its cut of the betting pools in percent, that its owner can choose (the user, 2026-12-04). */
export const PIT_ADMISSION_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10] as const;
export const PIT_CUT_CHOICES = [5] as const;

/** Whether the player can set this business's price: shops, luxury stores, media companies, kennels and pits sell at their own; the rest follow the market. */
export function canSetPrice(market: FoodMarketState): boolean {
  return market.kind === 'shop' || market.kind === 'luxury' || market.kind === 'media' || market.kind === 'kennel' || market.kind === 'pit';
}

/** Whether the owner can set a pit's cut of its betting pools. Not any more: every pit takes 5% (the user's call, 2026-12-05). */
export function canSetCut(_market: FoodMarketState): boolean {
  return false;
}

/** A business's usual price: a shop's base price, a luxury store's or media company's list price. */
export function usualPrice(market: FoodMarketState): number {
  if (market.kind === 'media') return mediaPrice(market.basePrice);
  if (market.kind === 'kennel') return KENNEL_RULES.usualFee;
  if (market.kind === 'pit') return PIT_RULES.admission;
  return market.kind === 'luxury' ? luxuryPrice(market.basePrice) : market.basePrice;
}

/** What one of what it sells costs it (luxury pieces from the factory; a shop's food varies with where it comes from, so none is given). */
export function costPerPiece(market: FoodMarketState): number | null {
  return market.kind === 'luxury' ? wholesalePrice(market) : null;
}

/** The prices the player can choose for a business, in order, never below a coin. */
export function priceOptions(market: FoodMarketState): number[] {
  // A kennel's fee is a coin or a few, a creature a day.
  if (market.kind === 'kennel') return [1, 2, 3, 4, 5];
  if (market.kind === 'pit') return [...PIT_ADMISSION_CHOICES];
  const usual = usualPrice(market);
  return [...new Set(MANAGE_RULES.pricePercents.map((p) => Math.max(1, Math.round((usual * p) / 100))))];
}

/** Why the player can't do something to a business: it isn't theirs (outright), its price follows the market, or nobody can be hired or let go. */
export type ManageRefusal =
  | 'not-yours'
  | 'price-fixed-by-market'
  | 'not-a-pit'
  | 'no-room'
  | 'nobody-looking'
  | 'nobody-to-let-go'
  | 'not-a-shop'
  | 'wrecked'
  | 'already-running'
  | 'no-media'
  | 'cannot-afford'
  | BankruptcyRefusal;

export type ManageOutcome = { done: true; personId?: string; wage?: number; until?: number; cost?: number } | { done: false; reason: ManageRefusal };

/** Whether a shop can buy an advertising campaign by the player's choice: shops only for now (crowds don't yet compete between pits, so a pit's campaign would do nothing). */
export function canAdvertise(market: FoodMarketState): boolean {
  return market.kind === 'shop';
}

/**
 * The player buys a week's campaign for their shop (the user's call, 2026-12-05,
 * the same terms as an NPC's: the cheapest open media company in the county,
 * paid from savings, lifting the shop's share of its town while it runs).
 * It starts today.
 */
export function advertise(world: WorldState, marketId: string): { world: WorldState; outcome: ManageOutcome } {
  const shop = ownBusiness(world, marketId);
  if (!shop) return { world, outcome: { done: false, reason: 'not-yours' } };
  if (!canAdvertise(shop)) return { world, outcome: { done: false, reason: 'not-a-shop' } };
  if (shop.wrecked) return { world, outcome: { done: false, reason: 'wrecked' } };
  const today = world.day;
  if ((world.campaigns?.[marketId]?.until ?? -1) >= today) return { world, outcome: { done: false, reason: 'already-running' } };
  const county = countyOf(townOfBuilding(shop.buildingId));
  const company = Object.values(world.markets)
    .filter((m) => m.kind === 'media' && !m.wrecked && countyOf(townOfBuilding(m.buildingId)) === county)
    .sort((a, b) => a.price - b.price || a.id.localeCompare(b.id))[0];
  if (!company) return { world, outcome: { done: false, reason: 'no-media' } };
  const cost = campaignCost(shop);
  if (savingsOf(world, PLAYER_ID) < cost) return { world, outcome: { done: false, reason: 'cannot-afford' } };
  const paid = intoPocket(world, cost);
  const until = today + AD_RULES.days - 1;
  return {
    world: {
      ...paid,
      people: { ...paid.people, [PLAYER_ID]: { ...paid.people[PLAYER_ID], bank: paid.people[PLAYER_ID].bank - cost } },
      markets: { ...paid.markets, [company.id]: { ...company, cash: company.cash + cost } },
      campaigns: { ...(world.campaigns ?? {}), [marketId]: { marketId, townId: townOfBuilding(shop.buildingId), until } },
    },
    outcome: { done: true, cost, until },
  };
}

/** Adds events to the world's history, keeping only the most recent. */
function record(world: WorldState, events: readonly WorldEvent[]): WorldState {
  if (events.length === 0) return world;
  return { ...world, events: [...world.events, ...events].slice(-MAX_EVENTS), relationships: applyInteractions(world.relationships ?? {}, events) };
}

function ownBusiness(world: WorldState, marketId: string): FoodMarketState | null {
  const market = world.markets[marketId];
  return market && market.ownerId === PLAYER_ID ? market : null;
}

function withMarket(world: WorldState, market: FoodMarketState): WorldState {
  return { ...world, markets: { ...world.markets, [market.id]: market } };
}

/** The player sets the price it keeps to (null: back to the manager, who starts from it). It takes effect at once. */
export function setPrice(world: WorldState, marketId: string, price: number | null): { world: WorldState; outcome: ManageOutcome } {
  const market = ownBusiness(world, marketId);
  if (!market) return { world, outcome: { done: false, reason: 'not-yours' } };
  if (!canSetPrice(market)) return { world, outcome: { done: false, reason: 'price-fixed-by-market' } };
  const { setPrice: _old, ...rest } = market;
  const next = price === null ? rest : { ...rest, price: Math.max(1, Math.round(price)), setPrice: Math.max(1, Math.round(price)) };
  return { world: withMarket(world, next), outcome: { done: true } };
}

/** The player sets a pit's cut of its betting pools, in percent (null: the usual cut). It takes effect at once. */
export function setCut(world: WorldState, marketId: string, cut: number | null): { world: WorldState; outcome: ManageOutcome } {
  const market = ownBusiness(world, marketId);
  if (!market) return { world, outcome: { done: false, reason: 'not-yours' } };
  if (!canSetCut(market)) return { world, outcome: { done: false, reason: 'not-a-pit' } };
  const { cutPercent: _old, ...rest } = market;
  const next = cut === null ? rest : { ...rest, cutPercent: cut };
  return { world: withMarket(world, next), outcome: { done: true } };
}

/**
 * The player sets the wage (null: back to the manager's usual offer). With
 * a wage set, everyone on the staff is paid it from today, and new hands are
 * offered it (and nothing more, even with nobody looking for work).
 */
export function setWage(world: WorldState, marketId: string, wage: number | null): { world: WorldState; outcome: ManageOutcome } {
  const market = ownBusiness(world, marketId);
  if (!market) return { world, outcome: { done: false, reason: 'not-yours' } };
  const { setWage: _old, wageOffer: _bid, ...rest } = market;
  if (wage === null) return { world: withMarket(world, rest), outcome: { done: true } };
  const pay = Math.max(WORK_RULES.minimumWage, Math.round(wage));
  return { world: withMarket(world, { ...rest, setWage: pay, workers: market.workers.map((w) => ({ ...w, wage: pay })) }), outcome: { done: true, wage: pay } };
}

/**
 * The player declares their business bankrupt (see bankruptcy.ts). Nothing else changes today: it closes at the end of the day,
 * when its savings go to the creditors and the rest of the debt is written off.
 */
export function declareBankruptcy(world: WorldState, marketId: string): { world: WorldState; outcome: ManageOutcome } {
  const market = ownBusiness(world, marketId);
  if (!market) return { world, outcome: { done: false, reason: 'not-yours' } };
  const refusal = bankruptcyRefusal(market, savingsOf(world, PLAYER_ID), isLandmark(market));
  if (refusal) return { world, outcome: { done: false, reason: refusal } };
  return { world: withMarket(world, { ...market, bankruptcyDeclared: true }), outcome: { done: true } };
}

/** Whether a business is the Colosseum, which can be sold but never closed. */
export function isLandmark(market: FoodMarketState): boolean {
  return buildingById(market.buildingId).kind === 'arena';
}

/**
 * The player closes a business of theirs by choice (the user, 2026-12-10), whenever they like. It closes at the end of the day:
 * its till comes to them, or its debt is paid from their savings. Only a debt their savings can't cover is written off, as a
 * bankruptcy, with the ban (see runBusinesses in world.ts).
 */
export function closeBusiness(world: WorldState, marketId: string): { world: WorldState; outcome: ManageOutcome } {
  const market = ownBusiness(world, marketId);
  if (!market) return { world, outcome: { done: false, reason: 'not-yours' } };
  const refusal = closingRefusal(market, isLandmark(market));
  if (refusal) return { world, outcome: { done: false, reason: refusal } };
  return { world: withMarket(world, { ...market, closeDeclared: true }), outcome: { done: true } };
}

/** Staffing goes back to the manager, who hires and lets go at closing as usual. */
export function staffByManager(world: WorldState, marketId: string): { world: WorldState; outcome: ManageOutcome } {
  const market = ownBusiness(world, marketId);
  if (!market) return { world, outcome: { done: false, reason: 'not-yours' } };
  const { staffByHand: _byHand, ...rest } = market;
  return { world: withMarket(world, rest), outcome: { done: true } };
}

/** Someone the player could hire at a business: out of work, in its town, not in the cells and without a name for crime (first by id). */
export function hireable(world: WorldState, marketId: string): string | null {
  const townId = townOfBuilding(world.markets[marketId].buildingId);
  return (
    Object.keys(world.people)
      .sort()
      .find((id) => !isPlayer(id) && world.people[id].role === 'unemployed' && world.people[id].townId === townId && isHireable(world.people[id])) ?? null
  );
}

/**
 * The player takes someone on: the first person out of work in town, at
 * the business's wage (what the player set, or the manager's usual offer),
 * as far as it has room. Staffing is the player's from now on.
 */
export function hireByHand(world: WorldState, marketId: string): { world: WorldState; outcome: ManageOutcome; events: WorldEvent[] } {
  const market = ownBusiness(world, marketId);
  const no = (reason: ManageRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (!market) return no('not-yours');
  if (market.workers.length >= hiringRules(market).room) return no('no-room');
  const personId = hireable(world, marketId);
  if (!personId) return no('nobody-looking');
  const wage = wageToOffer(market);
  const hired = { ...hire(market, personId, wage, world.day), staffByHand: true };
  const event: JobEvent = { type: 'job', day: world.day, marketId, ownerId: PLAYER_ID, workerId: personId, change: 'hired', wage };
  const next: WorldState = { ...withMarket(world, hired), people: { ...world.people, [personId]: { ...world.people[personId], role: 'worker' } } };
  return { world: record(next, [event]), outcome: { done: true, personId, wage }, events: [event] };
}

/** The player lets the newest hand go. Staffing is the player's from now on. */
export function letGoByHand(world: WorldState, marketId: string): { world: WorldState; outcome: ManageOutcome; events: WorldEvent[] } {
  const market = ownBusiness(world, marketId);
  const no = (reason: ManageRefusal) => ({ world, outcome: { done: false as const, reason }, events: [] });
  if (!market) return no('not-yours');
  if (market.workers.length === 0) return no('nobody-to-let-go');
  const { market: smaller, worker } = letGo(market);
  const event: JobEvent = { type: 'job', day: world.day, marketId, ownerId: PLAYER_ID, workerId: worker.personId, change: 'fired', wage: worker.wage, ...(worker.duty ? { duty: worker.duty } : {}) };
  const next: WorldState = {
    ...withMarket(world, { ...smaller, staffByHand: true }),
    people: { ...world.people, [worker.personId]: { ...world.people[worker.personId], role: 'unemployed' } },
  };
  return { world: record(next, [event]), outcome: { done: true, personId: worker.personId, wage: worker.wage }, events: [event] };
}
