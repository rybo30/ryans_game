import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from './people';
import { buyBusiness, buyOnLoan, buyShare, withPlayer, wreckBusinesses } from './playerActions';
import { portfolioLines, portfolioOf } from './portfolio';
import { tutorialWorld } from './tutorialWorld';
import { averageProfit } from './workSimulation';
import { endDay, type WorldState } from './world';

/** A world that has run a while, with real profits, and the player holding plenty of coins. */
const settled = (() => {
  let w = withPlayer(tutorialWorld(1));
  for (let day = 0; day < 12; day++) w = endDay(w).world;
  return { ...w, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], bank: 50_000 } } } as WorldState;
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
