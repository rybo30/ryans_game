/** How loans are talked about: 15% added over 30 days in an ordinary game, or a mortgage at so much a year (Real America). */

import { BANK_RULES, LOAN_RULES } from '../config/economy';

/** "30 days", or "30 years". */
export const termWords = (days: number): string => (days % 365 === 0 ? `${days / 365} years` : `${days} days`);

/** "Over 30 days", or "Over 30 years at 7.21%". */
export function overWords(days: number): string {
  const rate = LOAN_RULES.yearlyPercents?.[(LOAN_RULES.termDays as readonly number[]).indexOf(days)];
  return `Over ${termWords(days)}${rate === undefined ? '' : ` at ${rate}%`}`;
}

/** "at 15%, paid back daily", or how a mortgage works. */
export const interestWords = (): string => (LOAN_RULES.yearlyPercents ? 'with interest on what you still owe, paid back daily. Sell up early and you only owe the balance' : `at ${BANK_RULES.interestPercent}%, paid back daily`);
