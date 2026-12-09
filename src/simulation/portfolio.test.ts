import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from './people';
import { buyBusiness, buyOnLoan, buyShare, withPlayer, wreckBusinesses } from './playerActions';
import { portfolioLines, portfolioOf } from './portfolio';
import { tutorialWorld } from './tutorialWorld';
import { averageProfit, WORK_RULES } from './workSimulation';
import { endDay, type WorldState } from './world';

/** A world that has run a while, with real profits, and the player holding plenty of coins. */
const settled = (() => {
  let w = withPlayer(tutorialWorld(1));
  for (let day = 0; day < 12; day++) w = endDay(w).world;
  // Three businesses are given a steady profit of 20 a day, so the portfolio has something to add up (2026-12-07: few businesses are profitable now).
  const picks = Object.keys(w.markets).sort().filter((id) => w.markets[id].kind !== 'bank').slice(0, 3);
  const markets = { ...w.markets };
  for (const id of picks) markets[id] = { ...markets[id], profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(20) };
  return { ...w, markets, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], bank: 50_000 } } } as WorldState;
})();
const earning = Object.keys(settled.markets)
  .sort()
  .filter((id) => settled.markets[id].kind !== 'bank' && averageProfit(settled.markets[id]) >= 10);

describe("the player's portfolio", () => {
  it('starts empty, and says so', () => {
    const p = portfolioOf(settled);
    expect(p).toMatchObject({ owned: [], shares: [], loans: [], dailyCashFlow: 0, totalOwed: 0 });
    expect(portfolioLines(p).sections[0].title).toBe('Nothing yet');
  });

  it('adds up what owned businesses and shares bring in, less loan payments', () => {
    const [a, b] = earning;
    let w = buyBusiness(settled, a).world;
    w = buyOnLoan(w, b, true, 10, 90).world;
    const p = portfolioOf(w);
    expect(p.owned.map((h) => h.marketId)).toEqual([a]);
    expect(p.shares.map((h) => h.marketId)).toEqual([b]);
    expect(p.loans).toHaveLength(1);
    expect(p.totalOwed).toBe(w.loans![Object.keys(w.loans!)[0]].owed);
    const income = p.owned[0].toPlayer + p.shares[0].toPlayer;
    expect(p.dailyCashFlow).toBe(income - p.loans[0].payment);
    expect(p.owned[0].toPlayer).toBe(averageProfit(w.markets[a]));
    expect(p.shares[0].toPlayer).toBe(Math.floor((averageProfit(w.markets[b]) * 25) / 100));
  });

  it('flags a wrecked business as needing attention', () => {
    const [a] = earning;
    const w = wreckBusinesses(buyBusiness(settled, a).world, [a]).world;
    const p = portfolioOf(w);
    expect(p.owned[0].health).toBe('wrecked');
    expect(p.owned[0].toPlayer).toBe(0);
    const attention = portfolioLines(p).sections.find((s) => s.title === 'Needs attention');
    expect(attention?.lines[0]).toMatch(/wrecked/);
  });

  it("an owner's figure is after their partners' cut", () => {
    const [a] = earning;
    const w = buyShare(settled, a).world;
    const owner = w.markets[a].ownerId;
    const theirs = portfolioOf(w, owner).owned.find((h) => h.marketId === a)!;
    expect(theirs.toPlayer).toBe(Math.floor((averageProfit(w.markets[a]) * 75) / 100));
  });
});

describe('an empty building the player owns', () => {
  it('is labelled Empty Storefront, and is listed under Needs attention', async () => {
    const { createWorldState } = await import('./world');
    const { buildingsInWorld } = await import('../world/worldMap');
    const { PLAYER_ID: me } = await import('./people');
    let world = createWorldState(3);
    const empty = world.towns
      .flatMap((t) => buildingsInWorld(t, world.built ?? {}))
      .find((b) => b.kind === 'storefront' && !Object.values(world.markets).some((m) => m.buildingId === b.id));
    if (!empty) throw new Error('no empty storefront in this world');
    world = { ...world, property: { ...world.property, [empty.id]: { ...world.property[empty.id], ownerId: me } } };
    const p = portfolioOf(world);
    const line = p.buildings.find((b) => b.buildingId === empty.id);
    expect(line?.empty).toBe(true);
    expect(line?.word).toBe('Empty Storefront');
    const { sections } = portfolioLines(p);
    const attention = sections.find((s) => s.title === 'Needs attention');
    expect(attention?.lines.some((l) => l.startsWith('Empty Storefront in'))).toBe(true);
    expect(sections.find((s) => s.title.startsWith('Your buildings'))?.lines.some((l) => l.startsWith('Empty Storefront, '))).toBe(true);
  });
});

describe('bank loans, for businesses and buildings alike', () => {
  it('lists a building loan in the same format as a business loan, with its rent as the income', async () => {
    const { createWorldState } = await import('./world');
    const { buildingsInWorld } = await import('../world/worldMap');
    const { PLAYER_ID: me } = await import('./people');
    let world = createWorldState(3);
    const home = world.towns.flatMap((t) => buildingsInWorld(t, world.built ?? {})).find((b) => b.kind === 'storefront' && !Object.values(world.markets).some((m) => m.buildingId === b.id));
    if (!home) throw new Error('no empty storefront in this world');
    world = { ...world, property: { ...world.property, [home.id]: { ...world.property[home.id], ownerId: me, owed: 120, payment: 10, missed: 0 } } };
    const p = portfolioOf(world);
    const row = portfolioLines(p).sections.find((s) => s.title.startsWith('Bank loans'))!;
    const rent = p.buildings.find((b) => b.buildingId === home.id)!.rent;
    expect(row.lines[0]).toMatch(/^Empty Storefront, .*: owe 120 coins, 12 days to go$/);
    expect(row.lines[1]).toBe(`    income ${rent} a day · payment 10 a day · ${rent >= 10 ? `left over ${rent - 10} a day` : `short ${10 - rent} a day  !!`}`);
    expect(p.payments).toBe(10);
  });

  it('shows each loan with its income against its payment, and lists a short one under Needs attention', () => {
    const [, b] = earning;
    const w = buyOnLoan(settled, b, true, 10, 90).world;
    const p = portfolioOf(w);
    const loan = p.loans[0];
    expect(loan.income).toBe(Math.floor((averageProfit(w.markets[b]) * 25) / 100));
    const { sections, summary } = portfolioLines({ ...p, loans: [{ ...loan, payment: loan.income + 5 }] });
    expect(summary[0]).toMatch(/^Income \d+ a day · Loan payments \d+ a day · Net [+-]\d+ a day$/);
    const bank = sections.find((s) => s.title.startsWith('Bank loans'))!;
    expect(bank.lines[1]).toMatch(/short 5 a day/);
    const attention = sections.find((s) => s.title === 'Needs attention');
    expect(attention?.lines.some((l) => /its loan takes/.test(l))).toBe(true);
  });
});
