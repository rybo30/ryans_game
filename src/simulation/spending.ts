/**
 * What people spend each day, in the new economy (the user, 2026-12-10: "spending grows with income... everyone spends
 * money and the rich spend the most"). The rule comes from the economy calculator (src/economy, docs/ECONOMY_ENGINE.md):
 *
 * - **Needs:** a meal, at the food industry's price today (see chainEngine.ts; the roof is paid as rent, as before).
 * - **Wants:** `wantsPercentOfSavings` of everything a person has (wallet and bank accounts together) above a
 *   `cushion`. So someone with nothing to spare spends only on needs, and the rich spend the most.
 *
 * Until the businesses people want things from are built (taverns, clothing stores, barbers), the wants go into their
 * town's food money, so they still reach the shops and the farms, warehouses and depots behind them, and the jobs there.
 *
 * The player spends by choice: only their needs are spent for them. No Phaser code.
 */

import { SPENDING_RULES } from '../config/economy';
import { townOfBuilding, type PersonState } from './people';
import type { FoodMarketState } from './foodMarketSimulation';
import { nearestTowns } from './migrationSimulation';
import { WORK_RULES } from './workSimulation';

export { SPENDING_RULES };

/** What a person spends on wants today: their share of everything they have above the cushion, in whole coins. */
export function wantsToday(savings: number): number {
  return Math.floor((Math.max(0, savings - SPENDING_RULES.cushion) * SPENDING_RULES.wantsPercentOfSavings) / 100);
}

/**
 * What a person spends at their town's shops today: their needs (a meal at `mealPrice`), and (unless they're the player)
 * their wants. `savings` is everything they have, wallet and bank accounts together. Never more than that.
 */
export function spendToday(_person: PersonState, savings: number, isPlayer = false, mealPrice: number = WORK_RULES.foodCost): number {
  const needs = mealPrice;
  const wants = isPlayer ? 0 : wantsToday(savings);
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
  const withShop = new Set(Object.values(markets).filter((m) => m.kind === 'shop' && !m.wrecked).map((m) => townOfBuilding(m.buildingId)));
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
