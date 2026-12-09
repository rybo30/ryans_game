/**
 * Bankruptcy (2026-12-09): the way out of a business that can't pay its debts.
 *
 * - **Insolvent.** A business is insolvent when its till is in debt and its
 *   owner's savings (cash to hand plus what's in the banks) can't cover it.
 *   Only an insolvent business can be declared bankrupt. Banks can't be:
 *   a failing bank is taken on by someone else (see world.ts).
 * - **Declaring.** The player declares from the business's menu. Nothing
 *   changes until the end of the day: the shop closes then, the same as a
 *   shop that fails on its own (see runBusinesses in world.ts).
 * - **What happens.** The owner's savings go to the creditors first, as far
 *   as they go. The rest of the debt is written off, not passed to the owner,
 *   so nobody works it off afterwards. Money is still exact: the written-off
 *   part is counted in `debtsForgiven`.
 * - **The ban.** For `banDays` after, the owner can't open or take on a
 *   business (`bankruptUntil` on the person).
 * - **Failure is bankruptcy.** A shop that fails on its own (see hasFailed)
 *   goes bankrupt too, so NPCs and the player get the same outcome.
 *   `failureIsBankruptcy` switches that off, and the old way comes back:
 *   the debt passes to the owner and is worked off for the council.
 *
 * No Phaser code. The menu wording is in npc/manageMenu.ts.
 */

import type { FoodMarketState } from './foodMarketSimulation';
import type { PersonState } from './people';

export const BANKRUPTCY_RULES = {
  /** Days after a bankruptcy before the owner can open or take on another business. */
  banDays: 60,
  /** Whether a business that fails on its own goes bankrupt (true), or its debt passes to its owner to work off (false). */
  failureIsBankruptcy: true,
} as const;

/** Why a business can't be declared bankrupt. */
export type BankruptcyRefusal = 'bank' | 'not-in-debt' | 'can-cover' | 'already-declared';

/** Whether a business is insolvent: its till is in debt, and its owner's savings can't cover the debt. */
export function isInsolvent(market: FoodMarketState, savings: number): boolean {
  return market.cash < 0 && savings < -market.cash;
}

/** Why the owner can't declare this business bankrupt now, or null if they can. */
export function bankruptcyRefusal(market: FoodMarketState, savings: number): BankruptcyRefusal | null {
  if (market.kind === 'bank') return 'bank';
  if (market.bankruptcyDeclared) return 'already-declared';
  if (market.cash >= 0) return 'not-in-debt';
  if (!isInsolvent(market, savings)) return 'can-cover';
  return null;
}

/** Whether someone is banned from opening or taking on a business on this day, after a bankruptcy. */
export function isBanned(person: Pick<PersonState, 'bankruptUntil'> | undefined, day: number): boolean {
  return person?.bankruptUntil !== undefined && day <= person.bankruptUntil;
}
