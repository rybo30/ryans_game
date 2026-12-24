import { describe, expect, it } from 'vitest';
import { averageShare, checkMoney, checkWorld, totalMoney } from './healthChecks';
import { createWorldState, endDay, type WorldState } from './world';
import { runWorld, snapshot } from './worldRunner';
import { tutorialWorld } from './tutorialWorld';

/** A copy of a fresh world with something broken in it. */
function broken(breakIt: (world: WorldState) => void): WorldState {
  const world = structuredClone(tutorialWorld(4));
  breakIt(world);
  return world;
}

describe('health checks', () => {
  it('find nothing wrong with a new world', () => {
    for (let seed = 1; seed <= 5; seed++) expect(checkWorld(tutorialWorld(seed))).toEqual([]);
  });

  const cases: [string, (w: WorldState) => void, RegExp][] = [
    ['a shop owned by nobody', (w) => (w.markets['marta-shop'].ownerId = 'ghost'), /owned by ghost, who doesn't exist/],
    // (A negative bank is now a debt from a closed business, so the check that matters is a balance that isn't whole coins.)
    ['fractional savings', (w) => (w.people.marta.bank = 2.5), /marta has 2.5 coins/],
    ['a gang member in no gang', (w) => (w.people.marta.role = 'gang-member'), /marta is a gang member in no gang/],
    ['someone in two gangs', (w) => {
      w.gangs['second'] = { ...w.gangs['tin-street-crew'], id: 'second', rackets: {} };
    }, /is in both/],
    ['a worker with no job', (w) => (w.people['abel-coyle'].role = 'worker'), /abel-coyle is a worker with no job/],
    ['a shop owner with no shop', (w) => (w.people['abel-coyle'].role = 'shop-owner'), /abel-coyle is a shop owner with no shop/],
    ['two shops in one storefront', (w) => {
      w.markets['copy'] = { ...w.markets['marta-shop'], id: 'copy' };
    }, /share a building/],
    ['a racket on a shop that is gone', (w) => delete w.markets['marta-shop'], /squeezing marta-shop, which doesn't exist/],
    ['a homeless person with a home', (w) => (w.people.marta.homeless = true), /homeless but has a home/],
    ['someone who left but is still here', (w) => (w.departed.marta = { name: 'Marta Quill', day: 1, townId: 'tin-street', fate: 'left' }), /has left town but is still here/],
    ['a gang member in the cells', (w) => (w.people['dace-mercer'].jailedUntil = 9), /in the cells/],
    ['negative food money', (w) => (w.spending['tin-street'] = -1), /food money is -1/],
    ['a gang with nobody in it', (w) => (w.gangs['tin-street-crew'].memberIds = []), /has no members left/],
  ];
  for (const [name, breakIt, message] of cases) {
    it(`notice ${name}`, () => {
      expect(checkWorld(broken(breakIt)).join('\n')).toMatch(message);
    });
  }

  it('notice money appearing from nowhere, or disappearing', () => {
    const before = tutorialWorld(4);
    const { world, money } = endDay(before);
    expect(checkMoney(before, world, money)).toBeNull();
    const richer = { ...world, people: { ...world.people, marta: { ...world.people.marta, bank: world.people.marta.bank + 7 } } };
    expect(checkMoney(before, richer, money)).toMatch(/\+7\)$/);
    const poorer = { ...world, spending: { ...world.spending, crestview: world.spending.crestview - 3 } };
    expect(checkMoney(before, poorer, money)).toMatch(/\(-3\)$/);
  });

  it('count all the money: savings, tills, gangs and food money', () => {
    const world = tutorialWorld(4);
    const bumped = { ...world, gangs: { ...world.gangs, 'tin-street-crew': { ...world.gangs['tin-street-crew'], bank: 10 } } };
    expect(totalMoney(bumped)).toBe(totalMoney(world) + 10);
  });
});

describe('the world never breaks', () => {
  it('runs 8 worlds for 2 years each, passing every check every day, with money that always adds up', () => {
    for (let seed = 1; seed <= 8; seed++) {
      const report = runWorld(tutorialWorld(seed), 730);
      expect(report.problems).toEqual([]);
      expect(report.snapshots).toHaveLength(3); // The start, and the end of each year.
    }
  }, 180_000); // (Slower when the whole suite runs at once: 60 seconds was not enough, 2026-12-09.)

  it('describes a world: who is doing what, and how its money is shared', () => {
    const world = tutorialWorld(2);
    const s = snapshot(world);
    expect(s.people).toBe(Object.keys(world.people).length);
    expect(s.workers + s.unemployed + s.gangMembers).toBeLessThanOrEqual(s.people);
    expect(s.money).toBe(totalMoney(world));
    expect(s.richestTenthShare).toBeGreaterThan(0);
    expect(s.richestTenthShare).toBeLessThanOrEqual(1);
  });
});

describe('what a newborn is given (2026-12-23)', () => {
  it('is an average share of all the money, so a birth leaves money per person as it was', () => {
    const world = createWorldState(1);
    const share = averageShare(world);
    const people = Object.keys(world.people).length;
    expect(share).toBe(Math.round(totalMoney(world) / people));
    const born = { ...world, people: { ...world.people, baby: { ...Object.values(world.people)[0], bank: share } }, moneyPrinted: share };
    expect(averageShare(born)).toBe(share);
    expect(totalMoney(born)).toBe(totalMoney(world));
  });
});
