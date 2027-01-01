/**
 * What people spend each day, in the new economy (the user, 2026-12-10: "spending grows with income... everyone spends
 * money and the rich spend the most"). The rule comes from the economy calculator (src/economy, docs/ECONOMY_ENGINE.md):
 *
 * - **Needs:** a meal, at the food industry's price today (see chainEngine.ts; the roof is paid as rent, as before).
 * - **Wants:** `wantsPercentOfSavings` of everything a person has (wallet and bank accounts together) above a
 *   `cushion`. So someone with nothing to spare spends only on needs, and the rich spend the most.
 *
 * Wants are shared between the industries (the user, 2026-12-10): food 40%, jewellery (luxury) 20%, clothing 20%,
 * taverns 10%, barbers 10%. Until clothing stores, taverns and barbers are built, their shares go to food, so they still
 * reach the shops and the farms, warehouses and depots behind them, and the jobs there.
 *
 * The player spends by choice: only their needs are spent for them. No Phaser code.
 */

import { SPENDING_RULES, STAFFING_RULES } from '../config/economy';
import { townOfBuilding, type PersonState } from './people';
import type { FoodMarketState } from './foodMarketSimulation';
import { nearestTowns } from './migrationSimulation';
import { paidOf, WORK_RULES, type Worker } from './workSimulation';

export { SPENDING_RULES };

/** What a person spends on wants today: their share of everything they have above the cushion, in whole coins. */
export function wantsToday(savings: number): number {
  return Math.floor((Math.max(0, savings - SPENDING_RULES.cushion) * SPENDING_RULES.wantsPercentOfSavings) / 100);
}

/**
 * What each working person's pay adds to what they spend today (none, ordinarily: see SPENDING_RULES.wantsPercentOfPay), by
 * person. It's given as the savings that would have them spend as much, so adding it to their savings is all it takes.
 */
export function payAsSavings(world: {
  people: Readonly<Record<string, PersonState>>;
  markets: Readonly<Record<string, FoodMarketState>>;
  councils?: Readonly<Record<string, { staff: readonly Worker[] }>>;
}): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  const { wantsPercentOfPay, wantsPercentOfSavings } = SPENDING_RULES;
  if (wantsPercentOfPay === 0) return out;
  const earns = (id: string, pay: number) => out.set(id, (Math.max(0, pay - WORK_RULES.livingCost) * wantsPercentOfPay) / wantsPercentOfSavings);
  for (const m of Object.values(world.markets)) for (const w of m.workers) earns(w.personId, paidOf(w));
  for (const c of Object.values(world.councils ?? {})) for (const w of c.staff) earns(w.personId, w.wage);
  for (const [id, p] of Object.entries(world.people)) if (p.role === 'officer') earns(id, STAFFING_RULES.salary);
  return out;
}

/** An industry's share of everyone's wants, in percent: food takes the shares of industries not in the game yet. */
export function wantsShare(industryId: string): number {
  const split = SPENDING_RULES.wantsSplitPercent;
  if (industryId !== 'food') return SPENDING_RULES.inGame.includes(industryId) ? (split[industryId] ?? 0) : 0;
  return 100 - Object.keys(split).filter((id) => id !== 'food' && SPENDING_RULES.inGame.includes(id)).reduce((sum, id) => sum + split[id], 0);
}

/** What a person spends on wants at an industry today: its share of their wants, in coins (not rounded). */
export function wantsAt(industryId: string, savings: number): number {
  return (wantsToday(savings) * wantsShare(industryId)) / 100;
}

/**
 * What a person spends at their town's food shops today: their needs (a meal at `mealPrice`), and (unless they're the
 * player) food's share of their wants. `savings` is everything they have, wallet and bank accounts together. Never more
 * than that. `fromPay` is what their pay adds (see payAsSavings).
 */
export function spendToday(_person: PersonState, savings: number, isPlayer = false, mealPrice: number = WORK_RULES.foodCost, fromPay = 0): number {
  const needs = mealPrice;
  const wants = isPlayer ? 0 : Math.floor((wantsToday(savings + fromPay) * wantsShare('food')) / 100);
  return Math.min(Math.max(0, savings), needs + wants);
}

/**
 * Sends each town's food money to where it can be spent (2026-12-10): a town with no open shop buys at the nearest town
 * that has one, as people already do for luxuries. Without this, the money of a town whose shops had all closed waited in
 * its pool for good (in test runs, most of the world's money ended up there). Returns the pools after; money only moves.
 */
export function routeToShops(
  spending: Readonly<Record<string, number>>,
  markets: Readonly<Record<string, FoodMarketState>>,
  towns: readonly string[],
): Record<string, number> {
  const withShop = new Set(Object.values(markets).filter((m) => m.kind === 'shop' && !m.wrecked && !m.dispute).map((m) => townOfBuilding(m.buildingId)));
  if (withShop.size === 0) return { ...spending };
  const out: Record<string, number> = { ...spending };
  for (const town of Object.keys(spending).sort()) {
    if (withShop.has(town) || (spending[town] ?? 0) <= 0) continue;
    const to = nearestTowns(town, towns).find((t) => withShop.has(t));
    if (!to) continue;
    out[to] = (out[to] ?? 0) + out[town];
    out[town] = 0;
  }
  return out;
}
