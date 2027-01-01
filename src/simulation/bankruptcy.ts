/**
 * Bankruptcy (2026-12-09): the way out of a business that can't pay its debts.
 *
 * - **Insolvent.** A business is insolvent when its till is in debt and its
 *   owner's savings (cash to hand plus what's in the banks) can't cover it.
 *   An insolvent business can be declared bankrupt, and so can one that
 *   has gone a losing week (2026-12-10, `hasLosingWeek`). Banks can't be:
 *   a failing bank is taken on by someone else (see world.ts).
 * - **Closing by choice** (2026-12-10). The player can close any business
 *   of theirs at any time (`closeDeclared`). Its till goes to them, or its
 *   debt is paid from their savings; only a debt their savings can't cover
 *   is written off, and only then does the ban apply.
 * - **NPCs close a losing week** (2026-12-10, the user: whatever their
 *   personality). At the end of a losing week an NPC's business closes,
 *   on the same terms as closing by choice.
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

// (The bankruptcy settings are in config/economy.ts, as BANKRUPTCY_RULES.)
import { BANKRUPTCY_RULES, BREEDER_RULES } from '../config/economy';
export { BANKRUPTCY_RULES };

/**
 * Why a business can't be declared bankrupt (or closed):
 * - `bank`: banks don't close; a failing bank is taken on by someone else.
 * - `landmark`: the Colosseum stays open; it can be sold, not closed.
 * - `not-in-debt`, `can-cover`: it isn't insolvent, and it hasn't gone a losing week (see hasLosingWeek).
 * - `already-declared`: it closes at the end of today already.
 */
export type BankruptcyRefusal = 'bank' | 'landmark' | 'not-in-debt' | 'can-cover' | 'already-declared';

/** Whether a business is insolvent: its till is in debt, and its owner's savings can't cover the debt. */
export function isInsolvent(market: FoodMarketState, savings: number): boolean {
  return market.cash < 0 && savings < -market.cash;
}

/** How many days without earning it takes to close a business of this kind. */
export function losingDaysFor(kind: string): number {
  return kind === 'breeder' ? BREEDER_RULES.losingDaysToClose : BANKRUPTCY_RULES.losingDaysToClose;
}

/**
 * Whether a business has gone a losing week (the user, 2026-12-10): zero or a loss on each of the last `losingDaysToClose` days.
 * A pit earns on one fight night a week, so it is judged on its total over those days; a breeder sells now and then, so on its
 * total over `BREEDER_RULES.losingDaysToClose` days. A business with fewer days on record
 * than that is too new to judge.
 */
export function hasLosingWeek(market: FoodMarketState): boolean {
  const days = losingDaysFor(market.kind);
  if (market.profitHistory.length < Math.max(days, BANKRUPTCY_RULES.graceDays)) return false;
  const recent = market.profitHistory.slice(-days);
  if (market.kind === 'pit' || market.kind === 'breeder') return recent.reduce((sum, p) => sum + p, 0) <= 0;
  return recent.every((p) => p <= 0);
}

/** Why the owner can't close this business at all (by choice, or by bankruptcy), or null if they can. */
export function closingRefusal(market: FoodMarketState, isLandmark: boolean): 'bank' | 'landmark' | 'already-declared' | null {
  if (market.kind === 'bank') return 'bank';
  if (isLandmark) return 'landmark';
  if (market.bankruptcyDeclared || market.closeDeclared) return 'already-declared';
  return null;
}

/** Why the owner can't declare this business bankrupt now, or null if they can: it must be insolvent, or have gone a losing week. */
export function bankruptcyRefusal(market: FoodMarketState, savings: number, isLandmark = false): BankruptcyRefusal | null {
  const closing = closingRefusal(market, isLandmark);
  if (closing) return closing;
  if (hasLosingWeek(market)) return null;
  if (market.cash >= 0) return 'not-in-debt';
  if (!isInsolvent(market, savings)) return 'can-cover';
  return null;
}

/** Whether someone is banned from opening or taking on a business on this day, after a bankruptcy. */
export function isBanned(person: Pick<PersonState, 'bankruptUntil'> | undefined, day: number): boolean {
  return person?.bankruptUntil !== undefined && day <= person.bankruptUntil;
}
