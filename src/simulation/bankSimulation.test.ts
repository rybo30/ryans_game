import { describe, expect, it } from 'vitest';
import { BANK_RULES, financingFor, lendFrom, createVault, deposit, loanInterest, newLoan, savingsOf, splitPayment, totalDeposits, withdraw } from './bankSimulation';
import { payMortgage } from './propertySimulation';
import { endDay, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';

describe('a bank', () => {
  it('takes deposits into its vault and pays them back out, as far as the vault allows', () => {
    let bank = deposit(createVault(), 'ada', 50);
    bank = deposit(bank, 'bo', 30);
    expect(bank).toMatchObject({ vault: 80, accounts: { ada: 50, bo: 30 } });
    expect(totalDeposits(bank)).toBe(80);
    const out = withdraw(bank, 'ada', 20);
    expect(out.got).toBe(20);
    expect(out.bank).toMatchObject({ vault: 60, accounts: { ada: 30, bo: 30 } });
    // Never more than the account holds; an emptied account closes.
    const all = withdraw(out.bank, 'bo', 100);
    expect(all.got).toBe(30);
    expect(all.bank.accounts.bo).toBeUndefined();
    // Never more than the vault holds (the rest is lent out).
    expect(withdraw({ ...bank, vault: 10 }, 'ada', 50).got).toBe(10);
  });

  it('never runs short: it makes only the money it lacks, and keeps its reserve of deposits', () => {
    const bank = deposit(createVault(), 'ada', 1000);
    const reserve = (1000 * BANK_RULES.reservePercent) / 100;
    expect(lendFrom(bank, 1000 - reserve)).toMatchObject({ made: 0, bank: { vault: reserve } });
    expect(lendFrom(bank, 1000 - reserve + 7)).toMatchObject({ made: 7, bank: { vault: reserve } });
    expect(lendFrom(createVault(), 500)).toMatchObject({ made: 500, bank: { vault: 0 } });
  });

  it('lends an NPC the whole price in an ordinary game', () => {
    expect(financingFor('ada', { savings: 0, jobless: true }, 200, 4, 'bank')).toEqual({ down: 0, borrowed: 200, loan: newLoan('ada', 200, 4, 'bank') });
  });

  it('charges the interest on top of the price, and the payments split so the last one clears both', () => {
    const loan = newLoan('ada', 200, 4, 'bank');
    expect(loan).toMatchObject({ ownerId: 'ada', owed: 200 + loanInterest(200), interest: loanInterest(200), lenderId: 'bank' });
    expect(loanInterest(200)).toBe(30);
    let owned = loan;
    let interest = 0;
    let principal = 0;
    while (owned.owed > 0) {
      const paid = payMortgage(owned, 1000);
      const split = splitPayment(owned, paid.paid);
      expect(split.interest + split.principal).toBe(paid.paid);
      interest += split.interest;
      principal += split.principal;
      owned = { ...paid.property!, interest: owned.interest! - split.interest };
    }
    expect(interest).toBe(30);
    expect(principal).toBe(200);
  });

  it("counts someone's savings as their cash and every account they hold", () => {
    const world = { people: { ada: { bank: 100 } }, banks: { a: deposit(createVault(), 'ada', 40), b: deposit(createVault(), 'ada', 2) } };
    expect(savingsOf(world, 'ada')).toBe(142);
  });
});

describe('banks in the world', () => {
  const run = (seed: number, days: number): { world: WorldState; events: ReturnType<typeof endDay>['events'] } => {
    let world = tutorialWorld(seed);
    const events: ReturnType<typeof endDay>['events'] = [];
    for (let i = 0; i < days; i++) {
      const ended = endDay(world);
      world = ended.world;
      events.push(...ended.events);
    }
    return { world, events };
  };

  it("keeps everyone's savings beyond their cash in hand in the bank", () => {
    const { world } = run(1, 3);
    const bank = world.banks['crestview-bank-1'];
    expect(bank).toBeDefined();
    expect(totalDeposits(bank)).toBeGreaterThan(0);
    for (const [id, p] of Object.entries(world.people)) {
      expect(p.bank).toBeLessThanOrEqual(BANK_RULES.cashOnHand);
      // Short of cash only when nothing's left in the bank (or the vault is lent out).
      if (p.bank < BANK_RULES.cashOnHand && bank.vault > BANK_RULES.cashOnHand) expect(bank.accounts[id]).toBeUndefined();
    }
  });

  it('lends the price of every building bought, paying the seller at once, and never below its reserve', () => {
    const { world, events } = run(2, 60);
    const bought = events.filter((e) => e.type === 'home-bought' || e.type === 'property-bought');
    expect(bought.length).toBeGreaterThan(0);
    // (Some pay cash, with nothing owed; see buildingBids.ts. Whoever borrows borrows from the bank.)
    for (const e of bought) expect(e.lenderId).toBe(e.owed === 0 ? undefined : 'crestview-bank-1');
    expect(bought.some((e) => e.lenderId)).toBe(true);
    const loans = Object.values(world.property).filter((p) => p.lenderId);
    expect(loans.length).toBeGreaterThan(0);
    for (const loan of loans) expect(loan.interest).toBeLessThanOrEqual(loan.owed);
  });

  it('takes back the building of someone who falls too far behind, and collects its rent', () => {
    // The first world, by seed, with a home on a loan still well short of paid off after 60 days (one nearly paid would be cleared that day, by the owner's wages).
    // (A business building is taken back under its business's own rules, so only homes are checked here.)
    const isLoanedHome = (w: WorldState, id: string, p: { lenderId?: string; owed: number }) => p.lenderId !== undefined && p.owed > 100 && !Object.values(w.markets).some((m) => m.buildingId === id);
    const world = [2, 3, 4, 5, 6, 7, 8].map((seed) => run(seed, 60).world).find((w) => Object.entries(w.property).some(([id, p]) => isLoanedHome(w, id, p)))!;
    const [buildingId, loan] = Object.entries(world.property).find(([id, p]) => isLoanedHome(world, id, p))!;
    const bankId = loan.lenderId!;
    // One more missed payment and it's gone: a payment they can't make, and nothing in the bank.
    const broke: WorldState = {
      ...world,
      property: { ...world.property, [buildingId]: { ...loan, payment: 1_000_000, missed: 6 } },
      people: { ...world.people, [loan.ownerId]: { ...world.people[loan.ownerId], bank: 0 } },
      banks: Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, accounts: Object.fromEntries(Object.entries(b.accounts).filter(([p]) => p !== loan.ownerId)) }])),
    };
    const ended = endDay(broke);
    expect(ended.events).toContainEqual(expect.objectContaining({ type: 'home-lost', buildingId, lenderId: bankId }));
    // The bank holds it, or has already sold it on to someone else, for cash or with a new loan.
    const now = ended.world.property[buildingId];
    expect(now.ownerId === bankId || (now.ownerId !== loan.ownerId && (now.lenderId !== undefined || now.owed === 0))).toBe(true);
  });
});
