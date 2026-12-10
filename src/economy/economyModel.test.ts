import { describe, expect, it } from 'vitest';
import { economyDay, moneyIn, needsCost, priceFloor, runEconomy, settingsProblems, startEconomy, type EconomySettings } from './economyModel';
import { ECONOMY_SETTINGS } from './economySettings';

/** A tiny economy: 100 people, food as the only need, haircuts as the only want. */
function tiny(overrides: Partial<EconomySettings> = {}): EconomySettings {
  return {
    population: 100,
    money: 10_000,
    wage: 10,
    wageRange: { min: 10, max: 10 },
    wageStepPercent: 2,
    joblessToLowerPercent: 3,
    growthPercentPerYear: 0,
    newbornMoney: 0,
    priceRangePercent: { min: 100, max: 100 },
    priceStepPercent: 1,
    ownersPercent: 10,
    wantsPercentOfSavings: 2,
    cushion: 50,
    wealthTax: { from: 1000, percent: 75, everyDays: 30 },
    industries: [
      { id: 'food', name: 'Food', price: 2, needPerPerson: 1, links: [{ name: 'farm', sharePercent: 50, itemsPerWorker: 10 }, { name: 'shop', sharePercent: 50, itemsPerWorker: 20 }] },
      { id: 'cut', name: 'Barber', price: 5, wantWeight: 1, links: [{ name: 'barber', sharePercent: 100, itemsPerWorker: 2 }] },
    ],
    ...overrides,
  };
}

describe('the economy calculator', () => {
  it('never loses money, over years: it only grows by what is printed for newborns', () => {
    for (const settings of [tiny(), ECONOMY_SETTINGS, { ...ECONOMY_SETTINGS, growthPercentPerYear: 10 }]) {
      for (const day of runEconomy(settings, 3 * 365)) expect(moneyIn(day)).toBeCloseTo(settings.money + day.printed, 6);
    }
  });

  it('refuses an industry whose links do not share out the whole price', () => {
    const bad = tiny({ industries: [{ id: 'x', name: 'X', price: 2, needPerPerson: 1, links: [{ name: 'a', sharePercent: 60, itemsPerWorker: 1 }] }] });
    expect(settingsProblems(bad)).toHaveLength(1);
    expect(() => runEconomy(bad, 1)).toThrow();
  });

  it('feeds everyone and takes on the workers what was sold needs', () => {
    const day = economyDay(tiny(), startEconomy(tiny()));
    expect(day.spentOnNeeds).toBe(100 * needsCost(tiny()));
    // 100 meals: 10 farm hands and 5 shop hands.
    expect(day.links.filter((l) => l.industryId === 'food').map((l) => l.needed)).toEqual([10, 5]);
    expect(day.unfed).toBe(0);
  });

  it('spends more on wants the more people have: the rich spend the most', () => {
    const poor = economyDay(tiny(), startEconomy(tiny()));
    const rich = economyDay(tiny({ money: 50_000 }), startEconomy(tiny({ money: 50_000 })));
    expect(rich.spentOnWants).toBeGreaterThan(poor.spentOnWants * 4);
    // Money below the cushion isn't spent on wants at all.
    const broke = economyDay(tiny({ money: 4_000 }), startEconomy(tiny({ money: 4_000 })));
    expect(broke.spentOnWants).toBe(0);
  });

  it("never takes on more workers than there are people, and the owners take what's left after wages", () => {
    const day = economyDay(tiny({ wantsPercentOfSavings: 100 }), startEconomy(tiny({ wantsPercentOfSavings: 100 })));
    expect(day.workers.people).toBeLessThanOrEqual(100 - day.owners.people);
    for (const l of day.links) expect(l.profit).toBeCloseTo(l.coins - l.workers * 10, 9);
  });

  it('the council feeds those who cannot pay, as far as its treasury goes', () => {
    const start = startEconomy(tiny());
    const broke = { ...start, jobless: { ...start.jobless, money: 0 }, owners: { ...start.owners, money: 10_000 }, council: { treasury: 50, staff: 0, hired: 0 } };
    const day = economyDay(tiny(), broke);
    // 90 broke people need 180 coins of food; the council has 50, enough for 25 of them.
    expect(day.unfed).toBeCloseTo(65, 9);
    expect(day.council.treasury).toBe(0);
  });

  it('a link short of workers raises its wage when it can afford to; a fully staffed one lowers it while people are out of work', () => {
    const ranged = tiny({ wageRange: { min: 8, max: 20 } });
    // Everyone wants haircuts: far more barbers are needed than there are people. (A barber who cuts 4 heads a day
    // brings in 20, so the shop can afford to pay more for one.)
    const barber = { id: 'cut', name: 'Barber', price: 5, wantWeight: 1, links: [{ name: 'barber', sharePercent: 100, itemsPerWorker: 4 }] };
    ranged.industries = [ranged.industries[0], barber];
    const busy = economyDay({ ...ranged, wantsPercentOfSavings: 100 }, startEconomy(ranged));
    expect(busy.wages['cut|barber']).toBeGreaterThan(10);
    // Barely anything wanted: links are fully staffed, most people are out of work, so wages come down.
    const quiet = economyDay({ ...ranged, wantsPercentOfSavings: 0 }, startEconomy(ranged));
    expect(quiet.wages['food|farm']).toBeLessThan(10);
    // Never outside the range.
    let day = startEconomy(ranged);
    for (let d = 0; d < 400; d++) day = economyDay({ ...ranged, wantsPercentOfSavings: 0 }, day);
    expect(day.wages['food|farm']).toBe(8);
  });

  it('grows: newcomers arrive with no money, owners stay their share, and money is still never made or lost', () => {
    const growing = tiny({ growthPercentPerYear: 10 });
    const days = runEconomy(growing, 2 * 365);
    const last = days[days.length - 1];
    expect(last.population).toBeGreaterThanOrEqual(120);
    expect(last.workers.people + last.jobless.people + last.owners.people).toBe(last.population);
    expect(last.owners.people).toBe(Math.round(last.population / 10));
    for (const d of days) expect(moneyIn(d)).toBeCloseTo(growing.money, 6);
  });

  it("prints each newborn's coins straight into their wallet", () => {
    const growing = tiny({ growthPercentPerYear: 10, newbornMoney: 300 });
    const days = runEconomy(growing, 365);
    const last = days[days.length - 1];
    expect(last.printed).toBe((last.population - 100) * 300);
    for (const d of days) expect(moneyIn(d)).toBeCloseTo(growing.money + d.printed, 6);
  });

  it('prices rise where workers are short and fall where people are out of work, never below what pays the minimum wage', () => {
    const ranged = tiny({ priceRangePercent: { min: 50, max: 200 } });
    const barber = { id: 'cut', name: 'Barber', price: 5, wantWeight: 1, links: [{ name: 'barber', sharePercent: 100, itemsPerWorker: 4 }] };
    ranged.industries = [ranged.industries[0], barber];
    const busy = economyDay({ ...ranged, wantsPercentOfSavings: 100 }, startEconomy(ranged));
    expect(busy.prices.cut).toBeGreaterThan(5);
    let day = startEconomy(ranged);
    for (let d = 0; d < 400; d++) day = economyDay({ ...ranged, wantsPercentOfSavings: 0 }, day);
    // Food falls to its floor: a farm hand growing 10 items at a 50% share must still bring in the minimum wage of 10.
    expect(day.prices.food).toBeCloseTo(priceFloor(ranged, ranged.industries[0]), 9);
    expect(day.prices.food).toBe(2);
  });
});
