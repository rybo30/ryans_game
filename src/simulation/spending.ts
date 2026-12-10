/**
 * What people spend each day, in the new economy (the user, 2026-12-10: "spending grows with income... everyone spends
 * money and the rich spend the most"). The rule comes from the economy calculator (src/economy, docs/ECONOMY_ENGINE.md):
 *
 * - **Needs:** a day's food (WORK_RULES.foodCost; the roof is paid as rent, as before).
 * - **Wants:** `wantsPercentOfSavings` of everything a person has (wallet and bank accounts together) above a
 *   `cushion`. So someone with nothing to spare spends only on needs, and the rich spend the most.
 *
 * Until the businesses people want things from are built (taverns, clothing stores, barbers), the wants go into their
 * town's food money, so they still reach the shops and the farms, warehouses and depots behind them, and the jobs there.
 *
 * Only worlds on the new economy spend this way (WorldState.economy, 2026-12-10); older saves keep foodSpendOf. The
 * player spends by choice: only their needs are spent for them. No Phaser code.
 */

import { SPENDING_RULES } from '../config/economy';
import type { PersonState } from './people';
import { foodCost } from './workSimulation';

export { SPENDING_RULES };

/** What a person spends on wants today: their share of everything they have above the cushion, in whole coins. */
export function wantsToday(savings: number): number {
  return Math.floor((Math.max(0, savings - SPENDING_RULES.cushion) * SPENDING_RULES.wantsPercentOfSavings) / 100);
}

/**
 * What a person spends at their town's shops today: their needs, and (unless they're the player) their wants. `savings`
 * is everything they have, wallet and bank accounts together. Never more than that.
 */
export function spendToday(person: PersonState, savings: number, isPlayer = false): number {
  const needs = foodCost(person);
  const wants = isPlayer ? 0 : wantsToday(savings);
  return Math.min(Math.max(0, savings), needs + wants);
}
