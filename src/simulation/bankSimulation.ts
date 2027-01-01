/**
 * Banks (the user's design, 2026-12-02): the council stops being a lender,
 * and private banks lend out the town's savings instead.
 *
 * - A bank is a business like any other (a FoodMarketState of kind 'bank',
 *   in a storefront): an ordinary person owns it, it pays rent on its
 *   building, it hires tellers when it makes money, and its owner takes the
 *   profit. One starts in every suburb and city; farm towns use the
 *   nearest by road.
 * - **Deposits.** Everyone keeps `cashOnHand` coins to hand; whatever they
 *   have beyond that goes into their account at the nearest bank at the
 *   end of each day, and comes back out when they run short. The coins
 *   really move into the bank's vault. Depositors earn nothing (the user:
 *   make it easy on the banks).
 * - **Loans.** Buildings are still sold by the council (or by a bank that
 *   took one back), but the buyer borrows the whole price from the nearest
 *   bank, which pays the seller at once. The buyer owes the price plus
 *   `interestPercent` on top, paid off a little each day. Each payment is
 *   part principal (back into the vault, to lend again) and part interest
 *   (into the bank's till: its income).
 * - **Never short.** A bank can always make a loan (the user, 2027-01-01). If lending would take its vault below a reserve
 *   of `reservePercent` of its deposits, the difference is new money, made for it there and then, as real banks do. It's
 *   counted in `WorldState.bankMoney` and `moneyPrinted`, and lent again as loans are paid back.
 * - **Mortgages.** In Real America (`LOAN_RULES.yearlyPercents`) a loan charges interest on what's still owed, every day,
 *   so selling up early costs only the balance. Its `owed` is that balance, and `ratePercent` is set.
 * - **Falling behind.** Seven missed payments and the bank takes the
 *   building; it collects the rent until someone buys it again.
 *
 * Accounts of people who die stay with the bank (until inheritance comes,
 * Phase B step 5).
 */

import type { PropertyState } from './propertySimulation';
import { BANK_RULES, INVEST_RULES, LOAN_RULES } from '../config/economy';
export { BANK_RULES, LOAN_RULES };

/** A bank's vault and the accounts its depositors hold (the business side is its FoodMarketState). */
export interface BankVault {
  /** Coins in the vault: deposits not lent out, and loans paid back. */
  vault: number;
  /** What each depositor has in their account, by person id. */
  accounts: Record<string, number>;
  /** Interest and rent taken in since the bank last settled up (its income for the day). */
  income: number;
}

export function createVault(): BankVault {
  return { vault: 0, accounts: {}, income: 0 };
}

/** Everything a bank's depositors have in it. */
export function totalDeposits(bank: BankVault): number {
  let total = 0;
  for (const coins of Object.values(bank.accounts)) total += coins;
  return total;
}

/** Takes a loan of `amount` out of a bank's vault, topping it up first with new money (`made`) if it would fall below its reserve. */
export function lendFrom(bank: BankVault, amount: number): { bank: BankVault; made: number } {
  const reserve = Math.ceil((totalDeposits(bank) * BANK_RULES.reservePercent) / 100);
  const made = Math.max(0, amount + reserve - bank.vault);
  return { bank: { ...bank, vault: bank.vault + made - amount }, made };
}

/** `lendFrom` for a whole world, counting any new money. */
export function lendInWorld<W extends { banks: Record<string, BankVault>; moneyPrinted?: number; bankMoney?: number }>(world: W, bankId: string, amount: number): W {
  const { bank, made } = lendFrom(world.banks[bankId], amount);
  return { ...world, banks: { ...world.banks, [bankId]: bank }, ...(made > 0 ? { moneyPrinted: (world.moneyPrinted ?? 0) + made, bankMoney: (world.bankMoney ?? 0) + made } : {}) };
}

/** The interest on a loan of this price. */
export function loanInterest(price: number): number {
  return Math.ceil((price * BANK_RULES.interestPercent) / 100);
}

/** A building bought with a loan from `lenderId`: the price plus interest owed, paid off `payment` a day. */
export function newLoan(ownerId: string, price: number, payment: number, lenderId: string): PropertyState {
  const interest = loanInterest(price);
  return { ownerId, owed: price + interest, payment, missed: 0, lenderId, interest };
}

type Debt = Pick<PropertyState, 'owed' | 'interest' | 'ratePercent'>;

/** A day's interest on a mortgage's balance (none on a loan whose interest was added at the start). */
export const interestToday = (loan: Debt): number => (loan.ratePercent === undefined ? 0 : Math.round((loan.owed * loan.ratePercent) / 36_500));

/** What's due today: the usual payment, or whatever's left. */
export const dueToday = (loan: Debt & { payment: number }): number => Math.min(loan.payment, loan.owed + interestToday(loan));

/** What's owed after paying `paid` today. */
export const owedAfter = (loan: Debt, paid: number): number => loan.owed - (loan.ratePercent === undefined ? paid : splitPayment(loan, paid).principal);

/** Paying a loan off in full: how it splits between the bank's income and its vault. */
export const splitPayoff = (loan: Debt): { interest: number; principal: number } => (loan.ratePercent === undefined ? splitPayment(loan, loan.owed) : { interest: 0, principal: loan.owed });

/**
 * How a payment on a bank loan splits between interest (the bank's income)
 * and principal (back into its vault): in proportion to what's still owed
 * of each, so the last payment clears both.
 */
export function splitPayment(owned: Debt, paid: number): { interest: number; principal: number } {
  if (owned.ratePercent !== undefined) {
    const charged = Math.min(paid, interestToday(owned));
    return { interest: charged, principal: paid - charged };
  }
  const interestLeft = owned.interest ?? 0;
  const interest = owned.owed > 0 ? Math.min(interestLeft, Math.round((paid * interestLeft) / owned.owed)) : 0;
  return { interest, principal: paid - interest };
}

/**
 * A loan to buy a business, or a share of one (the user's design,
 * 2026-12-03: "the SBA program allows loans with 10% down payment as long
 * as the business is cash flowing"). Like a building's loan: the amount
 * borrowed plus `interestPercent` on top, paid off `payment` a day, split
 * between the bank's till and its vault. The business (or the share) is
 * the bank's security: miss too many payments in a row and the bank takes
 * it. Kept in `WorldState.loans`, by `loanId`.
 */
export interface BusinessLoan {
  borrowerId: string;
  /** The business bought, or bought a share of. */
  marketId: string;
  /** Whether it paid for a share of the business (true) or all of it. */
  share: boolean;
  /** The bank that lent it. */
  lenderId: string;
  /** Still owed, interest included. */
  owed: number;
  /** Of what's still owed, the interest. */
  interest: number;
  /** A mortgage's yearly interest, in percent, charged on what's owed each day (Real America). Missing: the interest was added at the start. */
  ratePercent?: number;
  /** Due each day. */
  payment: number;
  /** Payments missed in a row. */
  missed: number;
  /**
   * An NPC's first business (see firstBusinessLoan): the payments go to whoever sold it, not a bank, and they get it back if
   * the buyer falls behind. Nobody is handed the whole price, so no money is made. (Banks lending it set off a runaway
   * bubble, 2027-01-01: sellers' cash raised profits, and profits raised prices and loans.) `lenderId` only keeps the papers.
   */
  sellerId?: string;
}

/** A loan's id: one borrower's loan for one business. */
export function loanId(borrowerId: string, marketId: string): string {
  return `${borrowerId}@${marketId}`;
}

/** The terms of borrowing `amount` over `termDays`: what's owed (with interest, unless it's charged daily) and what's due each day. */
export function loanTerms(amount: number, termDays: number): { owed: number; interest: number; payment: number; ratePercent?: number } {
  const ratePercent = LOAN_RULES.yearlyPercents?.[(LOAN_RULES.termDays as readonly number[]).indexOf(termDays)];
  if (ratePercent !== undefined) {
    const daily = ratePercent / 36_500;
    return { owed: amount, interest: 0, payment: Math.ceil((amount * daily) / (1 - (1 + daily) ** -termDays)), ratePercent };
  }
  const interest = loanInterest(amount);
  return { owed: amount + interest, interest, payment: Math.ceil((amount + interest) / termDays) };
}

/** How an NPC pays for a building: what they put down, what the bank lends, and the loan. */
export interface Financing {
  down: number;
  borrowed: number;
  loan: PropertyState;
}

/**
 * The loan an NPC takes to buy a building. Ordinarily the bank lends the whole price, paid off at `usualPayment` a day. With
 * mortgages they take the longest term and put down the most they can, keeping `keepPayments` payments by (or
 * `joblessPayments`, without a job). Null if they can't manage the smallest down payment.
 */
export function financingFor(buyerId: string, buyer: { savings: number; jobless: boolean }, price: number, usualPayment: number, lenderId: string): Financing | null {
  if (!LOAN_RULES.yearlyPercents) return { down: 0, borrowed: price, loan: newLoan(buyerId, price, usualPayment, lenderId) };
  const term = Math.max(...LOAN_RULES.termDays);
  for (const percent of [...LOAN_RULES.downPaymentPercents].sort((a, b) => b - a)) {
    const down = Math.ceil((price * percent) / 100);
    const { owed, payment, ratePercent } = loanTerms(price - down, term);
    const keep = payment * (buyer.jobless ? LOAN_RULES.joblessPayments : LOAN_RULES.keepPayments);
    if (buyer.savings >= down + keep) return { down, borrowed: price - down, loan: { ownerId: buyerId, owed, payment, missed: 0, lenderId, ratePercent } };
  }
  return null;
}

/**
 * How an NPC buys their first business (see INVEST_RULES.firstLoanDownPercent): some down, and the rest to its seller over the
 * years (`BusinessLoan.sellerId`). The seller only looks at whether they've the down payment, with `keepPayments` payments left over, and whether the business makes enough to pay it
 * off (`profit`, a day). Null if not, or if NPCs pay cash.
 */
export function firstBusinessLoan(savings: number, price: number, profit: number): { down: number; borrowed: number; terms: ReturnType<typeof loanTerms> } | null {
  // (Somebody who can pay cash does.)
  if (INVEST_RULES.firstLoanDownPercent === null || savings >= price) return null;
  const down = Math.ceil((price * INVEST_RULES.firstLoanDownPercent) / 100);
  const borrowed = price - down;
  if (borrowed <= 0) return null;
  const terms = loanTerms(borrowed, INVEST_RULES.firstLoanDays);
  if (savings < down + terms.payment * LOAN_RULES.keepPayments || terms.payment * 100 > profit * INVEST_RULES.firstLoanProfitPercent) return null;
  return { down, borrowed, terms };
}

/** A building the bank has taken back: it owns it outright, and lets it. */
export function heldByBank(bankId: string): PropertyState {
  return { ownerId: bankId, owed: 0, payment: 0, missed: 0 };
}

/** Someone's savings: their cash to hand and what they have in every bank. */
export function savingsOf(world: { people: Readonly<Record<string, { bank: number }>>; banks: Readonly<Record<string, BankVault>> }, personId: string): number {
  let total = world.people[personId]?.bank ?? 0;
  for (const bank of Object.values(world.banks)) total += bank.accounts[personId] ?? 0;
  return total;
}

/** Puts coins into someone's account. */
export function deposit(bank: BankVault, personId: string, coins: number): BankVault {
  if (coins <= 0) return bank;
  return { ...bank, vault: bank.vault + coins, accounts: { ...bank.accounts, [personId]: (bank.accounts[personId] ?? 0) + coins } };
}

/** Takes up to `want` coins out of someone's account, as far as the account and the vault allow. */
export function withdraw(bank: BankVault, personId: string, want: number): { bank: BankVault; got: number } {
  const got = Math.max(0, Math.min(want, bank.accounts[personId] ?? 0, bank.vault));
  if (got === 0) return { bank, got };
  const left = (bank.accounts[personId] ?? 0) - got;
  const { [personId]: _closed, ...others } = bank.accounts;
  return { bank: { ...bank, vault: bank.vault - got, accounts: left > 0 ? { ...others, [personId]: left } : others }, got };
}
