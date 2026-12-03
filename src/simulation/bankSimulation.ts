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
 * - **Limits.** A bank never lends below a reserve of `reservePercent` of
 *   its deposits.
 * - **Falling behind.** Seven missed payments and the bank takes the
 *   building; it collects the rent until someone buys it again.
 *
 * Accounts of people who die stay with the bank (until inheritance comes,
 * Phase B step 5).
 */

import type { PropertyState } from './propertySimulation';

export const BANK_RULES = {
  /** What a loan costs: this share of the price on top (flat, the user's 15%). */
  interestPercent: 15,
  /** A bank keeps at least this share of its deposits in the vault; it lends only what's beyond. */
  reservePercent: 20,
  /** Everyone keeps this many coins to hand; the rest goes into the bank. */
  cashOnHand: 100,
} as const;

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

/** Whether a bank can lend this much and keep its reserve. */
export function canLend(bank: BankVault, amount: number): boolean {
  const reserve = Math.ceil((totalDeposits(bank) * BANK_RULES.reservePercent) / 100);
  return bank.vault - amount >= reserve;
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

/**
 * How a payment on a bank loan splits between interest (the bank's income)
 * and principal (back into its vault): in proportion to what's still owed
 * of each, so the last payment clears both.
 */
export function splitPayment(owned: Pick<PropertyState, 'owed' | 'interest'>, paid: number): { interest: number; principal: number } {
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
  /** Due each day. */
  payment: number;
  /** Payments missed in a row. */
  missed: number;
}

/** The loan rules for buying into a business. */
export const LOAN_RULES = {
  /** The down payments the player can choose, in percent of the price (the user: 10% down, like the SBA). */
  downPaymentPercents: [10, 25, 50],
  /** How long the player can take to pay it off, in days. */
  termDays: [100, 200, 300],
  /** Missed payments in a row before the bank takes the business (or share) back. */
  missedPaymentsToLose: 7,
} as const;

/** A loan's id: one borrower's loan for one business. */
export function loanId(borrowerId: string, marketId: string): string {
  return `${borrowerId}@${marketId}`;
}

/** The terms of borrowing `amount` over `termDays`: what's owed in all (with interest) and what's due each day. */
export function loanTerms(amount: number, termDays: number): { owed: number; interest: number; payment: number } {
  const interest = loanInterest(amount);
  return { owed: amount + interest, interest, payment: Math.ceil((amount + interest) / termDays) };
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
