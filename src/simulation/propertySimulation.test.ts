import { describe, expect, it } from 'vitest';
import { buildingsIn } from '../world/worldMap';
import { createFoodMarket, repairBill, repairCost } from './foodMarketSimulation';
import { newRacket, type GangState } from './gangSimulation';
import { createPerson, type PersonState } from './people';
import { buyChance, canBuyHome, HOME_RULES, homeToBuy, homeValue, housingFor, payMortgage, type PropertyState } from './propertySimulation';
import { allowanceEach, allowanceLine, councilJobs, councilSpare, createCouncil, getsAllowance, runCouncil, COUNCIL_RULES } from './councilSimulation';
import { endDay, type WorldState } from './world';
import { tutorialWorld } from './tutorialWorld';
import { checkWorld } from './healthChecks';
import { WORK_RULES } from './workSimulation';

const HOMES = buildingsIn('crestview').filter((b) => b.kind === 'home');
const SHOP = buildingsIn('crestview').find((b) => b.kind === 'storefront')!.id;
const person = (bank: number, homeId: string | null = HOMES[0].id, extra: Partial<PersonState> = {}) => ({ ...createPerson('Ada Bell', 'worker', bank, homeId), ...extra });
const owns = (ownerId: string, owed = 300): PropertyState => ({ ownerId, owed, payment: HOME_RULES.mortgagePayment, missed: 0 });

describe('what a home is worth', () => {
  const shop = (profit: number) => ({ ...createFoodMarket('crest-shop', 'owner', 10, SHOP), profitHistory: Array(7).fill(profit) });
  const gang = (rackets: string[]): GangState => ({ id: 'g', name: 'the G', bank: 0, memberIds: [], homeId: null, lastProvided: {}, rackets: Object.fromEntries(rackets.map((r) => [r, newRacket(0)])) });

  it('is the base value in an ordinary town, more where shops do well, and less where gangs squeeze them', () => {
    const hiring = (WORK_RULES.minimumWage * WORK_RULES.hireAtProfitPercent) / 100;
    expect(homeValue('crestview', { s: shop(hiring) }, {})).toBe(HOME_RULES.baseValue);
    expect(homeValue('crestview', { s: shop(hiring + 20) }, {})).toBe(HOME_RULES.baseValue * 1.2);
    expect(homeValue('crestview', { s: shop(hiring) }, { g: gang(['crest-shop']) })).toBe(HOME_RULES.baseValue * 0.5);
    // Never below half or above one and a half times the base.
    expect(homeValue('crestview', { s: shop(-500) }, { g: gang(['crest-shop']) })).toBe(HOME_RULES.baseValue * 0.5);
    expect(homeValue('crestview', { s: shop(1000) }, {})).toBe(HOME_RULES.baseValue * 1.5);
    expect(homeValue('crestview', {}, {})).toBe(HOME_RULES.baseValue);
  });
});

describe('paying for a roof', () => {
  it('a renter pays the roof part of their living costs to the owner: a person, or the council', () => {
    const renter = person(50);
    const roof = WORK_RULES.livingCost - WORK_RULES.foodCost;
    expect(housingFor('ada', renter, {})).toEqual({ kind: 'rent', amount: roof, landlordId: null, townId: 'crestview' });
    expect(housingFor('ada', renter, { [HOMES[0].id]: owns('bo') })).toEqual({ kind: 'rent', amount: roof, landlordId: 'bo', townId: 'crestview' });
  });

  it("living in your own home, or sleeping rough, costs no rent", () => {
    expect(housingFor('ada', person(50), { [HOMES[0].id]: owns('ada') })).toEqual({ kind: 'free' });
    expect(housingFor('ada', person(50, null), {})).toEqual({ kind: 'free' });
  });

  it('a payment goes off what is owed; seven missed in a row and the home is lost, with what was paid kept', () => {
    expect(payMortgage(owns('ada', 300), 10)).toEqual({ property: owns('ada', 296), paid: 4, bank: 6 });
    expect(payMortgage(owns('ada', 2), 10)).toEqual({ property: owns('ada', 0), paid: 2, bank: 8 }); // The last payment is only what's left.
    expect(payMortgage(owns('ada', 0), 10)).toEqual({ property: owns('ada', 0), paid: 0, bank: 10 }); // Paid off.
    expect(payMortgage({ ...owns('ada'), missed: 2 }, 3)).toEqual({ property: { ...owns('ada'), missed: 3 }, paid: 0, bank: 3 });
    expect(payMortgage({ ...owns('ada'), missed: 2 }, 4).property?.missed).toBe(0); // Paying again resets the count.
    expect(payMortgage({ ...owns('ada'), missed: HOME_RULES.missedPaymentsToLose - 1 }, 0).property).toBeNull();
  });
});

describe('buying a home', () => {
  it('anyone with the first three payments saved can buy, except gang members, prisoners and owners', () => {
    const enough = HOME_RULES.mortgagePayment * HOME_RULES.paymentsToBuy;
    expect(canBuyHome(person(enough), false)).toBe(true);
    expect(canBuyHome(person(enough - 1), false)).toBe(false);
    expect(canBuyHome(person(enough), true)).toBe(false);
    expect(canBuyHome(person(1000, null, { role: 'gang-member' }), false)).toBe(false);
    expect(canBuyHome(person(1000, null, { jailedUntil: 5 }), false)).toBe(false);
    expect(buyChance(person(0, null, { traits: { ambition: 1, ruthlessness: 0, nerve: 0 } }))).toBeGreaterThan(buyChance(person(0, null, { traits: { ambition: 0, ruthlessness: 0, nerve: 0 } })));
  });

  it('buys the home they live in if it is for sale, or else an empty one that is', () => {
    const occupied = new Set([HOMES[0].id, HOMES[1].id]);
    const town = buildingsIn('crestview');
    const all = () => true;
    expect(homeToBuy(person(50), all, occupied, town)).toBe(HOMES[0].id);
    expect(homeToBuy(person(50), (id) => id !== HOMES[0].id, occupied, town)).toBe(HOMES[2].id);
    expect(homeToBuy(person(50, null), all, occupied, town)).toBe(HOMES[2].id);
  });
});

describe('councils', () => {
  const income = (n: number) => Array(COUNCIL_RULES.incomeDays).fill(n);

  it('takes someone on when its income would pay them and it has a reserve, and pays its staff from the treasury', () => {
    const council = { ...createCouncil(), treasury: 1000, income: income(20) };
    const ran = runCouncil(council, 20, () => true, ['bo'], 99, 3, () => 0);
    expect(ran.hired).toEqual({ personId: 'bo', wage: COUNCIL_RULES.wage, hiredDay: 3 });
    expect(ran.council.staff).toHaveLength(1);
    // Not when its income wouldn't cover them, or with nobody to take on.
    expect(runCouncil({ ...council, income: income(5) }, 5, () => true, ['bo'], 99, 3, () => 0).hired).toBeNull();
    expect(runCouncil(council, 20, () => true, [], 99, 3, () => 0).hired).toBeNull();
    // Paying: the staff's wages come out of the treasury.
    const staffed = { ...council, staff: [{ personId: 'cy', wage: 8, hiredDay: 1 }] };
    expect(runCouncil(staffed, 20, () => true, [], 99, 4, () => 0).council.treasury).toBe(992);
  });

  it('employs at most one person for every ten in its town, letting one go a day if the town shrinks', () => {
    expect(councilJobs(0)).toBe(0);
    expect(councilJobs(7)).toBe(1);
    expect(councilJobs(35)).toBe(3);
    const council = { ...createCouncil(), treasury: 1000, income: income(50) };
    expect(runCouncil(council, 50, () => true, ['bo'], 0, 3, () => 0).hired).toBeNull();
    const staff = [1, 2, 3].map((n) => ({ personId: `p${n}`, wage: 8, hiredDay: n }));
    expect(runCouncil({ ...council, staff }, 50, () => true, [], 2, 9, () => 0).letGo.map((w) => w.personId)).toEqual(['p3']);
  });

  it('what it has beyond a reserve of wages is spare, to spend on the town', () => {
    const staff = [{ personId: 'cy', wage: 8, hiredDay: 1 }];
    expect(councilSpare({ treasury: 100, staff, income: [] })).toBe(100 - 8 * COUNCIL_RULES.reserveDays);
    expect(councilSpare({ treasury: 20, staff, income: [] })).toBe(0);
  });

  it("lets the newest go when its income falls short and its reserve is spent, or it can't pay today", () => {
    const staff = [
      { personId: 'cy', wage: 8, hiredDay: 1 },
      { personId: 'di', wage: 8, hiredDay: 2 },
    ];
    const short = runCouncil({ treasury: 50, staff, income: income(5) }, 5, () => true, [], 99, 9, () => 0);
    expect(short.letGo.map((w) => w.personId)).toEqual(['di']);
    const broke = runCouncil({ treasury: 3, staff, income: income(30) }, 30, () => true, [], 99, 9, () => 0);
    expect(broke.letGo.map((w) => w.personId)).toEqual(['di', 'cy']);
    // Someone who has since opened a shop, or left, isn't on the staff any more.
    expect(runCouncil({ treasury: 500, staff, income: income(30) }, 30, (id) => id !== 'cy', [], 99, 9, () => 0).council.staff.map((w) => w.personId)).toEqual(['di']);
  });
});

describe("the council's allowance", () => {
  it("goes to the poorer half of a town (or anyone under 30 coins, if that's more), never the rich", () => {
    expect(allowanceLine([0, 5, 10, 500, 900])).toBe(COUNCIL_RULES.allowanceBelowSavings); // Median 10: the floor of 30 applies.
    expect(allowanceLine([40, 60, 100, 500, 900])).toBe(100);
    expect(getsAllowance(person(99), 100)).toBe(true);
    expect(getsAllowance(person(100), 100)).toBe(false);
    expect(getsAllowance(person(0, null, { jailedUntil: 9 }), 100)).toBe(false);
  });

  it("shares what the council has beyond its reserve, up to a day's living costs each", () => {
    const rich = { ...createCouncil(), treasury: 1000 };
    expect(allowanceEach(rich, 10)).toBe(COUNCIL_RULES.allowancePerDay);
    expect(allowanceEach({ ...createCouncil(), treasury: 25 }, 10)).toBe(2);
    expect(allowanceEach({ ...createCouncil(), treasury: 5 }, 10)).toBe(0);
    expect(allowanceEach(rich, 0)).toBe(0);
  });
});

describe('sales tax and repairs', () => {
  it('an owner pays half a repair, to the council whose crews do it', () => {
    const shop = createFoodMarket('s', 'o', 10, SHOP);
    expect(repairBill(shop)).toBe(Math.ceil(repairCost(shop) / 2));
  });

  it("every item a town's shops sell pays the council a coin of sales tax", () => {
    const world = tutorialWorld(2);
    const ended = endDay(world);
    for (const townId of world.towns) {
      const sold = ended.events
        .filter((e) => e.type === 'market-day' && e.marketId in world.markets && world.markets[e.marketId].buildingId.startsWith(`${townId}/`))
        .reduce((n, e) => n + (e.type === 'market-day' ? e.sold : 0), 0);
      expect(sold).toBeGreaterThan(0);
      // Its income today is the tax, plus rent and payments.
      expect(ended.world.councils[townId].income.at(-1)!).toBeGreaterThanOrEqual(sold * COUNCIL_RULES.salesTaxPerItem);
    }
  });
});

describe('property in a running world', () => {
  it('people buy homes, pay them off, and councils take people on, with the world healthy throughout', () => {
    let world: WorldState = tutorialWorld(5);
    let bought = 0;
    let hired = 0;
    for (let day = 0; day < 150; day++) {
      const ended = endDay(world);
      world = ended.world;
      bought += ended.events.filter((e) => e.type === 'home-bought').length;
      hired += ended.events.filter((e) => e.type === 'council-job' && e.change === 'hired').length;
    }
    expect(bought).toBeGreaterThan(0);
    expect(hired).toBeGreaterThan(0);
    expect(Object.values(world.property).some((p) => p.owed === 0)).toBe(true); // Someone has paid theirs off.
    expect(checkWorld(world)).toEqual([]);
  });
});
