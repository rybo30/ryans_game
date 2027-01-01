import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listPrice } from '../creatures/pricing';
import { ITEMS } from '../creatures/items';
import { dueToday, financingFor, firstBusinessLoan, loanTerms, owedAfter, savingsOf, splitPayment, splitPayoff } from '../simulation/bankSimulation';
import { livingWage, startingWage, tillPrice } from '../simulation/chainEngine';
import { BUILD_RULES, loadsFor } from '../simulation/constructionSimulation';
import { wealthTaxDue } from '../simulation/councilSimulation';
import { checkMoney, checkWorld } from '../simulation/healthChecks';
import { homeValue, peoplePerHome, roofRent } from '../simulation/propertySimulation';
import { cheaperTown, MIGRATION_RULES, shiftRents } from '../simulation/migrationSimulation';
import { buildingFallsOn } from '../simulation/directedActions';
import { nextCut } from '../simulation/gangSimulation';
import { payAsSavings, wantsToday } from '../simulation/spending';
import { countyOf } from '../world/worldMap';
import { createWorldState, endDay, type MovedEvent } from '../simulation/world';
import { offeredWage } from '../simulation/workSimulation';
import * as E from './economy';
import { HOME_PRICE, inMoney, payFor, useEconomy } from './realAmerica';

const sheet = () => JSON.stringify([E, BUILD_RULES, MIGRATION_RULES, ITEMS, [1, 10, 90].map(listPrice)]);
const ORDINARY = sheet();

beforeEach(() => useEconomy('real-america'));
afterEach(() => useEconomy(undefined));

describe('Real America', () => {
  it("pays the user's wages: 200 on average, each job its real distance from that, and never under 120", () => {
    expect(['allJobs', 'retailSalesperson', 'farmWorker', 'truckDriver', 'policeOfficer', 'vet'].map((j) => payFor(j as 'vet'))).toEqual([200, 140, 140, 230, 300, 510]);
    expect(startingWage('farm')).toBe(140);
    expect(startingWage('distributor')).toBe(230);
    expect(offeredWage(0, 'vet')).toBe(510);
    expect(offeredWage(0, 'never heard of it')).toBe(120);
    expect(livingWage(25)).toBe(120);
  });

  it('charges his prices', () => {
    const at = Object.fromEntries(E.INDUSTRIES.map((i) => [i.id, tillPrice(i)]));
    expect(at).toMatchObject({ food: 25, coffee: 5, news: 5, tavern: 30, barber: 50, clothing: 50, furniture: 200, luxury: 300 });
    expect(ITEMS.medicine.price).toBe(200);
    expect(ITEMS.revive.price).toBe(250);
    expect(listPrice(1)).toBe(200);
    expect(inMoney('Pay for the coat (15 coins)')).toBe('Pay for the coat (150 coins)');
  });

  it('each worker still brings in more than their pay, in every link of every industry', () => {
    for (const industry of E.INDUSTRIES) {
      for (const link of industry.links) expect((industry.price * link.sharePercent * link.itemsPerWorker) / 100, `${industry.id} ${link.kind}`).toBeGreaterThan(E.JOB_PAY[link.kind]);
    }
  });

  it('rents a home for 75 between the people in it, and sells it for what that returns', () => {
    for (const town of ['tin-street', 'crestview', 'thornbury']) {
      expect(roofRent(100, town) * peoplePerHome(town)).toBeCloseTo(75, 0);
      expect(homeValue(town)).toBe(HOME_PRICE);
    }
    expect(HOME_PRICE).toBe(242_121);
    // Building one costs about 65% of that.
    expect((loadsFor('house') * 300) / HOME_PRICE).toBeCloseTo(0.65, 2);
  });

  it('pays a 30-year mortgage off in 30 years, at the payments shown', () => {
    expect([10, 20, 30].map((years) => loanTerms(Math.round(HOME_PRICE * 0.95), years * 365).payment)).toEqual([85, 58, 52]);
    const loan = { ...loanTerms(193_697, 10_950), missed: 0 };
    let { owed } = loan;
    let days = 0;
    let interest = 0;
    while (owed > 0 && days < 12_000) {
      const now = { ...loan, owed };
      const paid = dueToday(now);
      interest += splitPayment(now, paid).interest;
      owed = owedAfter(now, paid);
      days++;
    }
    expect(days).toBeGreaterThan(10_000);
    expect(days).toBeLessThan(11_000);
    expect(interest).toBeGreaterThan(193_697);
    // Selling up early costs only the balance.
    expect(splitPayoff({ ...loan, owed: 150_000 })).toEqual({ interest: 0, principal: 150_000 });
  });

  it('has an NPC put down the most they can, and turns away one who would be broke, or has no job', () => {
    const down = (savings: number, jobless = false) => financingFor('ada', { savings, jobless }, 200_000, 75, 'bank')?.down ?? null;
    expect([500_000, 25_000, 12_000, 9_000].map((s) => down(s))).toEqual([40_000, 20_000, 10_000, null]);
    expect(down(20_000, true)).toBeNull();
  });

  it('has working people spend nearly all their pay', () => {
    const world = { people: {}, markets: { shop: { workers: [{ personId: 'ada', wage: 163, hiredDay: 0 }] } } } as unknown as Parameters<typeof payAsSavings>[0];
    const fromPay = payAsSavings(world).get('ada')!;
    expect(wantsToday(E.SPENDING_RULES.cushion + fromPay)).toBeCloseTo(95, -1);
    useEconomy(undefined);
    expect(payAsSavings(world).size).toBe(0);
  });

  it('puts every number back for an ordinary game', () => {
    expect(sheet()).not.toBe(ORDINARY);
    useEconomy(undefined);
    expect(sheet()).toBe(ORDINARY);
  });

  it('spreads savings out as unequally as they are, except in Tin Street, and taxes only cash over 250,000', () => {
    const world = createWorldState(5, { economy: 'real-america' });
    const saved = Object.keys(world.people).filter((id) => world.people[id].townId !== 'tin-street').map((id) => savingsOf(world, id)).sort((a, b) => a - b);
    const middle = saved[Math.floor(saved.length / 2)];
    expect(middle).toBeGreaterThan(2500);
    expect(middle).toBeLessThan(6500);
    expect(saved.at(-1)!).toBeGreaterThan(50 * middle);
    expect(Math.max(...Object.values(world.people).filter((p) => p.townId === 'tin-street' && p.role === 'unemployed').map((p) => p.bank))).toBeLessThan(2000);
    expect(wealthTaxDue(250_000)).toBe(0);
    expect(wealthTaxDue(350_000)).toBe(75_000);
  });

  it('starts newborns with 2,000, and builds homes once three in four beds are taken', () => {
    expect(MIGRATION_RULES.newbornMoney).toBe(2000);
    expect(BUILD_RULES.bedsTakenToBuildPercent).toBe(75);
    useEconomy(undefined);
    expect(MIGRATION_RULES.newbornMoney).toBeNull();
    expect(BUILD_RULES.bedsTakenToBuildPercent).toBe(90);
  });

  it('has renters leave for a cheaper town in their county, which brings rents together', () => {
    const world = createWorldState(5, { economy: 'real-america' });
    const from = world.towns.find((t) => world.towns.filter((o) => countyOf(o) === countyOf(t)).length > 1)!;
    const near = world.towns.filter((t) => t !== from && countyOf(t) === countyOf(from));
    const rents = new Map(world.towns.map((t) => [t, 100]));
    rents.set(from, 200);
    const none = {} as typeof world.people;
    const to = cheaperTown(from, world.towns, rents, none)!;
    expect(near).toContain(to.townId);
    expect(roofRent(rents.get(to.townId), to.townId)).toBeLessThanOrEqual(0.8 * roofRent(200, from));
    shiftRents(rents, from, to.townId);
    expect(rents.get(from)!).toBeLessThan(200);
    expect(rents.get(to.townId)!).toBeGreaterThan(100);
    // Nowhere else in the county: nowhere to go.
    expect(cheaperTown(from, [from], rents, none)).toBeNull();
  });

  it('moves people for the rent day by day, with no new money but newborns\'', () => {
    let world = createWorldState(5, { economy: 'real-america' });
    const moves: MovedEvent[] = [];
    let arrived = 0;
    expect(Object.values(world.banks).every((b) => b.vault === 25_000_000)).toBe(true);
    for (let day = 0; day < 25; day++) {
      const next = endDay(world);
      expect(checkMoney(world, next.world, next.money)).toBeNull();
      world = next.world;
      arrived += next.events.filter((e) => e.type === 'born' || e.type === 'came-of-age').length;
      for (const e of next.events) {
        if (e.type === 'moved' && e.reason === 'rent') {
          moves.push(e);
          expect(countyOf(e.townId)).toBe(countyOf(e.fromTownId));
        }
      }
    }
    expect(moves.length).toBeGreaterThan(0);
    expect(world.moneyPrinted).toBe(2000 * arrived);
    expect(checkWorld(world)).toEqual([]);
  });

  it('lends for a first business with 10% down, if the business pays for it', () => {
    const loan = firstBusinessLoan(50_000, 400_000, 500)!;
    expect(loan).toMatchObject({ down: 40_000, borrowed: 360_000, terms: { owed: 360_000, ratePercent: 6.3 } });
    expect(loan.terms.payment).toBe(133);
    expect(firstBusinessLoan(43_000, 400_000, 500)).toBeNull(); // Nothing left over for the payments.
    expect(firstBusinessLoan(50_000, 400_000, 160)).toBeNull(); // The business doesn't make enough.
    expect(firstBusinessLoan(400_000, 400_000, 500)).toBeNull(); // They can pay cash.
    useEconomy(undefined);
    expect(firstBusinessLoan(50_000, 400_000, 500)).toBeNull();
  });

  it('has people with no business buy their first from its owner over time, one each, with the money adding up', () => {
    let world = createWorldState(5, { economy: 'real-america' });
    let taken = 0;
    for (let day = 0; day < 40; day++) {
      const next = endDay(world);
      expect(checkMoney(world, next.world, next.money)).toBeNull();
      for (const [id, loan] of Object.entries(next.world.loans ?? {})) {
        if (world.loans?.[id]) continue;
        taken++;
        // It's their only one, whoever sold it has others, and the bank lent nothing.
        expect(Object.values(next.world.markets).filter((m) => m.ownerId === loan.borrowerId).map((m) => m.id)).toEqual([loan.marketId]);
        expect(Object.values(next.world.markets).some((m) => m.ownerId === loan.sellerId)).toBe(true);
      }
      world = next.world;
    }
    expect(taken).toBeGreaterThan(0);
    // Nobody is still paying for a business they've lost, a day after losing it.
    const day = endDay(world).world;
    for (const loan of Object.values(day.loans ?? {})) if (world.markets[loan.marketId]?.ownerId !== loan.borrowerId) expect(day.markets[loan.marketId]?.ownerId).toBe(loan.borrowerId);
    const borrowers = Object.values(world.loans ?? {}).map((l) => l.borrowerId);
    expect(new Set(borrowers).size).toBe(borrowers.length);
    expect(checkWorld(world)).toEqual([]);
  });

  it("pays a dead seller's heir for the business they sold", () => {
    const world = createWorldState(5, { economy: 'real-america' });
    const [sellerId, borrowerId, heirId] = Object.keys(world.people).filter((id) => id !== 'player' && world.people[id].role === 'unemployed');
    const marketId = Object.keys(world.markets)[0];
    const loan = { borrowerId, marketId, share: false, lenderId: Object.keys(world.banks)[0], owed: 1000, interest: 0, payment: 10, missed: 0, sellerId };
    const after = buildingFallsOn({ ...world, loans: { x: loan } }, [sellerId], [heirId], { id: 'g', name: 'G' }, true);
    expect(after.people[sellerId]).toBeUndefined();
    expect(after.loans!.x.sellerId).toBe(heirId);
  });

  it('has gangs bid against what jobs really pay, full or not', () => {
    const full = { id: 'g', name: 'G', bank: 0, memberIds: Array.from({ length: 25 }, (_, i) => `m${i}`), homeId: null, lastProvided: {}, rackets: {}, recentShare: 150, cutPercent: 10 };
    expect(nextCut(full, 250)).toBeGreaterThan(10);
    expect(nextCut({ ...full, recentShare: 400 }, 250)).toBeLessThan(10);
    useEconomy(undefined);
    expect(nextCut(full, 250)).toBeLessThan(10);
  });

  it('a world remembers its economy, whatever was played in between', () => {
    const america = createWorldState(5, { economy: 'real-america' });
    const ordinary = createWorldState(5);
    expect(startingWage('farm')).toBe(8);
    expect(ordinary.economy).toBeUndefined();
    const day = endDay(america);
    expect(startingWage('farm')).toBe(140);
    expect(day.world.economy).toBe('real-america');
    expect(checkMoney(america, day.world, day.money)).toBeNull();
    expect(checkWorld(day.world)).toEqual([]);
    endDay(ordinary);
    expect(startingWage('farm')).toBe(8);
  });
});
