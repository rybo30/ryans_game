import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from './people';
import { buyBusiness, buyOnLoan, buyShare, withPlayer, wreckBusinesses } from './playerActions';
import { portfolioLines, portfolioOf } from './portfolio';
import { tutorialWorld } from './tutorialWorld';
import { averageProfit, WORK_RULES } from './workSimulation';
import { endDay, type WorldState } from './world';
import type { PanelTable } from './portfolio';

/** Every row of the table, across its groups. */
const rowsOf = (table: PanelTable | null) => (table ? table.groups.flatMap((g) => g.rows) : []);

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
    const lines = portfolioLines(p);
    expect(lines.table).toBeNull();
    expect(lines.sections[0].title).toBe('Nothing yet');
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
    const { sections, table } = portfolioLines(p);
    const attention = sections.find((s) => s.title === 'Needs attention');
    expect(attention?.lines.some((l) => l.startsWith('Empty Storefront in'))).toBe(true);
    expect(rowsOf(table).some((r) => r.label.startsWith('Empty Storefront, '))).toBe(true);
  });
});

describe('bank loans, for businesses and buildings alike', () => {
  it('puts a building loan in the table with its rent against its payment, and its owed amount in the notes', async () => {
    const { createWorldState } = await import('./world');
    const { buildingsInWorld } = await import('../world/worldMap');
    const { PLAYER_ID: me } = await import('./people');
    let world = createWorldState(3);
    const home = world.towns.flatMap((t) => buildingsInWorld(t, world.built ?? {})).find((b) => b.kind === 'storefront' && !Object.values(world.markets).some((m) => m.buildingId === b.id));
    if (!home) throw new Error('no empty storefront in this world');
    world = { ...world, property: { ...world.property, [home.id]: { ...world.property[home.id], ownerId: me, owed: 120, payment: 10, missed: 0 } } };
    const p = portfolioOf(world);
    const { table, sections } = portfolioLines(p);
    const rent = p.buildings.find((b) => b.buildingId === home.id)!.rent;
    const row = rowsOf(table!).find((r) => r.label.startsWith('Empty Storefront, '))!;
    expect(row.cells[1]).toBe(rent === 0 ? '-' : `${rent}`);
    expect(row.cells[2]).toBe('10');
    expect(row.cells[3]).toBe(`${rent - 10 >= 0 ? '+' : ''}${rent - 10}`);
    expect(sections.find((s) => s.title === 'Bank Loans & Mortgages')?.lines[0]).toMatch(/^Mortgage: Empty Storefront, .*: owe 120 coins, 12 days to go$/);
    expect(p.payments).toBe(10);
  });

  it('shows each loan in the table with its income and payment, and lists a short one under Needs attention', () => {
    const [, b] = earning;
    const w = buyOnLoan(settled, b, true, 10, 90).world;
    const p = portfolioOf(w);
    const loan = p.loans[0];
    expect(loan.income).toBe(Math.floor((averageProfit(w.markets[b]) * 25) / 100));
    const { table, sections, summary } = portfolioLines({ ...p, loans: [{ ...loan, payment: loan.income + 5 }], payments: p.payments + 5 });
    expect(summary[0]).toMatch(/^Businesses: 0 owned, 1 share$/);
    const row = rowsOf(table!).find((r) => r.label.includes('% of '))!;
    expect(row.cells[2]).toBe(`${loan.income + 5}`);
    expect(row.flag).toBe(true);
    const attention = sections.find((s) => s.title === 'Needs attention');
    expect(attention?.lines.some((l) => /its loan takes/.test(l))).toBe(true);
  });

  it('keeps every table row the same width as its columns, so totals line up', () => {
    const [a, b] = earning;
    const w = buyOnLoan(buyBusiness(settled, a).world, b, true, 10, 90).world;
    const { table } = portfolioLines(portfolioOf(w));
    expect(table!.totals).toHaveLength(table!.columns.length);
    for (const row of rowsOf(table!)) expect(row.cells).toHaveLength(table!.columns.length);
  });

  it('shows a mortgage from a real building purchase on a loan, with the summary figures', async () => {
    const { buyBuilding, buildingsForSale } = await import('./landlord');
    const { playerOf } = await import('./playerActions');
    let w = settled;
    const town = playerOf(w).townId;
    // (The first building for sale whose rent covers the loan: an empty one, or one with a cheap tenant, doesn't. 2026-12-10.)
    const bought = buildingsForSale(w, town)
      .filter((b) => b.price !== null && b.price > 0)
      .map((b) => buyBuilding(w, b.buildingId, 10, 90))
      .find((r) => r.outcome.done === true);
    if (!bought) throw new Error('no building for sale in the player town that a loan would cover');
    w = bought.world;
    const { table, sections, summary } = portfolioLines(portfolioOf(w));
    const mortgage = sections.find((s) => s.title === 'Bank Loans & Mortgages')?.lines.find((l) => l.startsWith('Mortgage:'));
    expect(mortgage).toBeDefined();
    expect(rowsOf(table!).some((r) => r.label.includes(', ') && r.cells[2] !== '-')).toBe(true);
    expect(summary[2]).toMatch(/^Net Worth: /);
    expect(summary[4]).toMatch(/^Total Debt: \d+ coins?$/);
  });

  it('groups the table into businesses (and shares) and buildings', () => {
    const [a, b] = earning;
    const w = buyOnLoan(buyBusiness(settled, a).world, b, true, 10, 90).world;
    const { table } = portfolioLines(portfolioOf(w));
    expect(table!.groups.map((g) => g.title)).toEqual(['Businesses']);
    expect(table!.groups[0].rows.map((r) => r.label).some((l) => l.includes('% of '))).toBe(true);
  });
});
