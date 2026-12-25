/**
 * Strikes and boycotts (the user's idea, 2026-12-25): the staff walk out over wages, or the townsfolk stop buying over
 * prices. Either way the business takes nothing until it's settled, though its rent still falls due, and strikers aren't
 * paid. Each night the owner may crack, the timid sooner than the bold; one who holds out for five days has won.
 *
 * If the owner gives in, prices come down or wages go up; if they hold out, the other way about. The new terms are for
 * this one business and last a few weeks, and then it goes back to the going rate. Nothing in the simulation starts a
 * dispute by itself: the subplots do (src/story).
 */

import { DISPUTE_RULES, WORK_RULES } from '../config/economy';
import { chainOf } from './chainEngine';
import type { FoodMarketState } from './foodMarketSimulation';
import { politicsRoll } from './gangElections';
import { isPlayer } from './people';
import type { WorldState } from './world';

export type DisputeKind = 'strike' | 'boycott';
export type DisputeOutcome = 'gave-in' | 'held-out';

/** A strike or boycott under way at a business. */
export interface Dispute {
  kind: DisputeKind;
  /** The day the owner has won, if they haven't given in by then. */
  untilDay: number;
}

/** What a dispute settled: the business keeps its new price or wage until `untilDay`. */
export interface DisputeTerms {
  kind: DisputeKind;
  outcome: DisputeOutcome;
  untilDay: number;
}

/** Whether a business takes nothing today: it's wrecked, or there's a strike or boycott on. */
export const isShut = (market: Pick<FoodMarketState, 'wrecked' | 'dispute'>): boolean => market.wrecked || market.dispute !== undefined;

const TILLS: readonly FoodMarketState['kind'][] = ['shop', 'clothing', 'tavern', 'barber', 'furniture', 'newsstand', 'cafe'];

/** Whether there could be a dispute at a business: a boycott needs customers, and a strike needs staff (builders are paid by the job). The player settles their own wages and prices. */
export function canDispute(market: FoodMarketState, kind: DisputeKind): boolean {
  if (isShut(market) || market.terms || isPlayer(market.ownerId)) return false;
  return kind === 'boycott' ? TILLS.includes(market.kind) : market.workers.length > 0 && market.kind !== 'builder' && chainOf(market) !== undefined;
}

const withMarket = (world: WorldState, market: FoodMarketState): WorldState => ({ ...world, markets: { ...world.markets, [market.id]: market } });

export function startDispute(world: WorldState, marketId: string, kind: DisputeKind): WorldState {
  const market = world.markets[marketId];
  if (!market || !canDispute(market, kind)) return world;
  return withMarket(world, { ...market, dispute: { kind, untilDay: world.day + DISPUTE_RULES.holdOutDays } });
}

/** It's over: the owner has given in, or held out, and sets the price or wage to match. */
export function settleDispute(world: WorldState, marketId: string, outcome: DisputeOutcome): WorldState {
  const market = world.markets[marketId];
  if (!market?.dispute) return world;
  const { dispute, ...open } = market;
  const terms: DisputeTerms = { kind: dispute.kind, outcome, untilDay: world.day + DISPUTE_RULES.termsDays };
  const up = (n: number, percent: number) => Math.max(n + 1, Math.round((n * (100 + percent)) / 100));
  const down = (n: number, percent: number, least: number) => Math.max(least, Math.min(n - 1, Math.round((n * (100 - percent)) / 100)));
  if (dispute.kind === 'boycott') {
    const price = outcome === 'gave-in' ? down(market.price, DISPUTE_RULES.gaveInPercent, 1) : up(market.price, DISPUTE_RULES.heldOutPercent);
    return withMarket(world, { ...open, terms, price, setPrice: price });
  }
  const now = Math.max(WORK_RULES.minimumWage, ...market.workers.map((w) => w.wage));
  const wage = outcome === 'gave-in' ? up(now, DISPUTE_RULES.gaveInPercent) : down(now, DISPUTE_RULES.heldOutPercent, WORK_RULES.minimumWage);
  return withMarket(world, { ...open, terms, setWage: wage, workers: market.workers.map((w) => ({ ...w, wage })) });
}

/** The night's disputes: owners crack or win, and old terms run out. The same world if nothing changed. */
export function runDisputes(world: WorldState): WorldState {
  let next = world;
  for (const id of Object.keys(world.markets).sort()) {
    const market = world.markets[id];
    if (market.dispute) {
      const nerve = world.people[market.ownerId]?.traits.nerve ?? 0.5;
      if (world.day >= market.dispute.untilDay) next = settleDispute(next, id, 'held-out');
      else if (politicsRoll(id, world.day, 'dispute')() < ((1 - nerve) * DISPUTE_RULES.crackPercentANight) / 100) next = settleDispute(next, id, 'gave-in');
    } else if (market.terms && world.day >= market.terms.untilDay) {
      const { terms, setPrice, setWage, ...rest } = market;
      // (Anything the player has set since, having got hold of it, is theirs to keep.)
      const keep = isPlayer(market.ownerId) ? { ...(setPrice === undefined ? {} : { setPrice }), ...(setWage === undefined ? {} : { setWage }) } : {};
      next = withMarket(next, { ...rest, ...keep });
    }
  }
  return next;
}
