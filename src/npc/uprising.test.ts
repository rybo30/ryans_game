import { beforeAll, describe, expect, it } from 'vitest';
import { hintsIn } from './gossip';
import { demandChoices, demandLine, handoutNotice, uprisingScene } from './uprisingLines';
import { CREATURES } from '../creatures/creatures';
import { creatureAt, playHybrids } from '../story/hybridBattle.testkit';
import { seededRandom } from '../world/wildRoaming';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { businessesOwnedBy, withPlayer } from '../simulation/playerActions';
import { portfolioLines, portfolioOf } from '../simulation/portfolio';
import { beatMob, isMobOut, isMurmuring, mobFrom, mobTeam, ownsTooMuch, sharePercent, signOver, stirUprising, UPRISING_RULES } from '../simulation/uprising';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from '../simulation/world';

/** A world where the player has been handed this share of the businesses, in id order. */
function owning(world: WorldState, percent: number): WorldState {
  const ids = Object.keys(world.markets).filter((id) => world.markets[id].kind !== 'bank').sort();
  const mine = new Set(ids.slice(0, Math.ceil((Object.keys(world.markets).length * percent) / 100)));
  return { ...world, markets: Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, mine.has(id) ? { ...m, ownerId: PLAYER_ID } : m])) };
}

let base: WorldState;
beforeAll(() => {
  base = withPlayer(createWorldState(7));
});

describe('when people have had enough', () => {
  it('says nothing to an ordinary owner, talks from a fifth, and rises at a quarter', () => {
    expect(isMurmuring(owning(base, 15))).toBe(false);
    expect(isMurmuring(owning(base, 21))).toBe(true);
    expect(ownsTooMuch(owning(base, 21))).toBe(false);
    expect(ownsTooMuch(owning(base, 25))).toBe(true);
    expect(stirUprising(owning(base, 21)).events).toEqual([]);
    expect(hintsIn(owning(base, 21), 'tin-street', 0).some((h) => h.id === 'murmurs')).toBe(true);
    expect(portfolioLines(portfolioOf(owning(base, 21))).summary.at(-1)).toMatch(/^You own 21%/);
  });

  it('gives a warning, then comes, and calms down if the player sells up', () => {
    const { world, events } = stirUprising(owning(base, 26));
    expect(events.map((e) => e.act)).toEqual(['grumbling']);
    expect(isMobOut(world)).toBe(false);
    expect(stirUprising(world).events).toEqual([]);
    const later = { ...world, day: world.day + UPRISING_RULES.graceDays };
    expect(isMobOut(later)).toBe(true);
    const sold = { ...later, markets: owning(base, 22).markets };
    expect(isMobOut(sold)).toBe(false);
    const calm = stirUprising(sold);
    expect(calm.events.map((e) => e.act)).toEqual(['calmed']);
    expect(calm.world.uprising).toBeUndefined();
  });

  it('is part of the night, and never about anyone but the player', () => {
    expect(endDay(owning(base, 30)).events.some((e) => e.type === 'uprising')).toBe(true);
    const [rich] = Object.keys(base.people).filter((id) => id !== PLAYER_ID);
    const hoard = { ...base, markets: Object.fromEntries(Object.entries(base.markets).map(([id, m]) => [id, { ...m, ownerId: rich }])) };
    expect(stirUprising(hoard).events).toEqual([]);
  });

  it('comes back after a beating, and every bit of its news reads well', () => {
    const world = beatMob(stirUprising(owning(base, 26)).world).world;
    expect(world.uprising).toEqual({ comesDay: world.day + UPRISING_RULES.returnDays, beaten: 1 });
    expect(isMobOut(world)).toBe(false);
    for (const act of ['grumbling', 'calmed', 'beaten', 'signed', 'lost'] as const) expect(describeWorldEvent({ type: 'uprising', day: 1, marketId: null, ownerId: PLAYER_ID, act, businesses: 1 }, (id) => id)).not.toMatch(/undefined|1 businesses/);
  });
});

describe('signing over', () => {
  it.each([['signed', UPRISING_RULES.keepIfSigned], ['lost', UPRISING_RULES.keepIfLost]] as const)('%s: leaves about %i%%, for a coin each, with no money made or lost', (act, percent) => {
    const world = owning(base, 30);
    const { world: after, given, event } = signOver(world, act);
    expect(Math.abs(sharePercent(after) - percent)).toBeLessThan(1);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(event).toMatchObject({ act, businesses: given.length });
    expect(given.length).toBe(businessesOwnedBy(world, PLAYER_ID).length - businessesOwnedBy(after, PLAYER_ID).length);
    expect(new Set(given.map((g) => g.toId)).size).toBe(given.length);
    for (const { marketId, toId } of given) {
      expect(after.markets[marketId].ownerId).toBe(toId);
      expect(after.people[toId].role).toBe('shop-owner');
      expect(['worker', 'unemployed']).toContain(world.people[toId].role);
      expect(Object.values(after.markets).some((m) => m.workers.some((w) => w.personId === toId))).toBe(false);
    }
    expect(after.uprising).toBeUndefined();
    // The world carries on.
    expect(checkWorld(after).filter((p) => !checkWorld(world).includes(p))).toEqual([]);
    let now = after;
    for (let i = 0; i < 5; i++) now = endDay(now).world;
    expect(now.people[PLAYER_ID]).toBeDefined();
    expect(checkWorld(now).filter((p) => !checkWorld(world).includes(p))).toEqual([]);
  });

  it('goes to the people who work there first, then the poorest in town', () => {
    const world = owning(base, 30);
    const { given } = signOver(world, 'lost');
    const staffed = given.filter((g) => world.markets[g.marketId].workers.some((w) => world.people[w.personId]?.role === 'worker'));
    for (const g of staffed.slice(0, 3)) expect(world.markets[g.marketId].workers.map((w) => w.personId)).toContain(g.toId);
    expect(staffed.length + given.filter((g) => world.people[g.toId].townId === townOfBuilding(world.markets[g.marketId].buildingId)).length).toBeGreaterThan(0);
  });

  it('takes a business with a loan the player can’t pay, and the bank is out of luck', () => {
    const world = owning(base, 30);
    const id = signOver(world, 'lost').given[0].marketId;
    const lenderId = Object.keys(world.banks)[0];
    const loan = { borrowerId: PLAYER_ID, marketId: id, share: false, lenderId, owed: 9_999_999, interest: 0, payment: 1, missed: 0 };
    const owing = { ...world, loans: { [`${PLAYER_ID}@${id}`]: loan } } as WorldState;
    const { world: after } = signOver(owing, 'lost');
    expect(after.markets[id].ownerId).not.toBe(PLAYER_ID);
    expect(after.loans).toBeUndefined();
    expect(totalMoney(after)).toBe(totalMoney(owing));
  });
});

describe('the mob', () => {
  it('is ordinary people of the town, with every line filled in', () => {
    const world = stirUprising(owning(base, 26)).world;
    const mob = mobFrom(world, 'crestview');
    expect(mob.length).toBeGreaterThan(1);
    for (const id of mob) expect(['worker', 'unemployed']).toContain(world.people[id].role);
    for (const w of [world, beatMob(world).world]) {
      const said = [...uprisingScene(w, mob, 'x', 'Ryan').lines.map((l) => l.text), demandLine(w, 'Ryan'), ...demandChoices().map((c) => c.label)];
      for (const line of said) expect(line).not.toMatch(/[{}]|undefined|NaN/);
    }
    const handout = signOver(world, 'lost');
    expect(handoutNotice(handout.world, handout)).not.toMatch(/undefined/);
  });

  it('is winnable at first, and hopeless in the end', () => {
    const party = [54, 50, 40, 36, 30, 30].map((level, i) => creatureAt(['abyssaur', 'volcanoth', 'terragator', 'hydroctopus', 'pterohawk', 'vulcanstag'][i], level));
    let world = stirUprising(owning(base, 26)).world;
    const random = seededRandom('mob');
    const rates: number[] = [];
    let size = 0;
    for (let i = 0; i < 6; i++) {
      const team = mobTeam(world, party);
      for (const c of team) expect(CREATURES.some((s) => s.id === c.speciesId), c.speciesId).toBe(true);
      expect(team.length).toBeGreaterThanOrEqual(size);
      size = team.length;
      rates.push(Array.from({ length: 200 }, () => playHybrids(party, team, random).won).filter(Boolean).length / 200);
      world = beatMob(world).world;
    }
    expect(rates[0]).toBeGreaterThan(0.6);
    expect(rates[5]).toBeLessThan(0.25);
  });
});
