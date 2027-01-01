/** Strikes and boycotts (disputes.ts): real, temporary, and never making or losing a coin. */
import { describe, expect, it } from 'vitest';
import { DISPUTE_RULES, WORK_RULES } from '../config/economy';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { canDispute, isShut, runDisputes, settleDispute, startDispute } from './disputes';
import { savingsOf } from './bankSimulation';
import { checkWorld, totalMoney } from './healthChecks';
import { isPlayer, PLAYER_ID } from './people';
import { withPlayer } from './playerActions';
import { createWorldState, endDay, handOverBusiness, type WorldState } from './world';

/** A county a few days in, when its shops have staff. */
const base = ((): WorldState => {
  let w = withPlayer(createWorldState(5));
  for (let i = 0; i < 12; i++) w = endDay(w).world;
  return w;
})();
// (The one with the most in its till, so a day's boycott doesn't close it.)
const shop = Object.values(base.markets).filter((m) => m.kind === 'shop' && !isPlayer(m.ownerId) && !isShut(m)).sort((a, b) => b.cash - a.cash || (a.id < b.id ? -1 : 1))[0];
const farm = Object.values(base.markets).find((m) => m.workers.length > 0 && m.kind !== 'builder' && !isPlayer(m.ownerId))!;
const withNerve = (w: WorldState, id: string, nerve: number): WorldState => ({ ...w, people: { ...w.people, [id]: { ...w.people[id], traits: { ...w.people[id].traits, nerve } } } });
const at = (w: WorldState, id: string, change: object): WorldState => ({ ...w, markets: { ...w.markets, [id]: { ...w.markets[id], ...change } } });

describe('who can have one', () => {
  it('needs customers or staff, one at a time, and never at the player’s own business', () => {
    expect(canDispute(shop, 'boycott')).toBe(true);
    expect(canDispute({ ...shop, workers: [] }, 'strike')).toBe(false);
    expect(canDispute(farm, 'strike')).toBe(true);
    expect(canDispute({ ...shop, ownerId: PLAYER_ID }, 'boycott')).toBe(false);
    expect(canDispute({ ...shop, wrecked: true }, 'boycott')).toBe(false);
    const on = startDispute(base, shop.id, 'boycott');
    expect(startDispute(on, shop.id, 'strike')).toBe(on);
    expect(startDispute(base, 'nowhere', 'strike')).toBe(base);
  });
});

describe('while it is on', () => {
  it('a boycotted business sells nothing, and no money is made or lost', () => {
    const on = startDispute(withNerve(base, shop.ownerId, 1), shop.id, 'boycott');
    const { world } = endDay(on);
    expect(world.markets[shop.id].regulars).toBe(0);
    expect(world.markets[shop.id].dispute).toBeDefined();
    expect(totalMoney(world)).toBe(totalMoney(on));
    expect(checkWorld(world)).toEqual([]);
  });

  it('strikers earn nothing, keep their jobs and their wage, and no money is made or lost', () => {
    const on = startDispute(withNerve(base, farm.ownerId, 1), farm.id, 'strike');
    const { world } = endDay(on);
    const [hand] = farm.workers;
    const working = endDay(withNerve(base, farm.ownerId, 1)).world;
    expect(savingsOf(world, hand.personId)).toBeLessThan(savingsOf(working, hand.personId));
    expect(world.markets[farm.id].workers.length).toBeLessThanOrEqual(farm.workers.length);
    expect(world.markets[farm.id].wageLevel).toBe(farm.wageLevel);
    expect(totalMoney(world)).toBe(totalMoney(on));
    expect(checkWorld(world)).toEqual([]);
  });
});

describe('how it ends', () => {
  const nights = (w: WorldState, n: number): WorldState => {
    let next = w;
    for (let i = 0; i < n; i++) next = runDisputes({ ...next, day: next.day + 1 });
    return next;
  };

  it('is won by an owner with nerve after five days, and the timid sometimes crack before that', () => {
    const on = startDispute(withNerve(base, shop.ownerId, 1), shop.id, 'boycott');
    expect(nights(on, DISPUTE_RULES.holdOutDays - 1).markets[shop.id].dispute).toBeDefined();
    expect(nights(on, DISPUTE_RULES.holdOutDays).markets[shop.id]).toMatchObject({ terms: { outcome: 'held-out' } });
    let cracked = 0;
    for (let day = 0; day < 40; day++) {
      const timid = startDispute(withNerve({ ...base, day: base.day + day * 10 }, shop.ownerId, 0), shop.id, 'boycott');
      if (nights(timid, DISPUTE_RULES.holdOutDays).markets[shop.id].terms?.outcome === 'gave-in') cracked++;
    }
    expect(cracked).toBeGreaterThan(15);
    expect(cracked).toBeLessThan(40);
  });

  it('moves the price or the wage the right way, then goes back to the going rate', () => {
    for (const outcome of ['gave-in', 'held-out'] as const) {
      const price = settleDispute(startDispute(at(base, shop.id, { price: 5 }), shop.id, 'boycott'), shop.id, outcome).markets[shop.id].setPrice!;
      expect(price > 5).toBe(outcome === 'held-out');
      expect(price).not.toBe(5);
      const paid = at(base, farm.id, { workers: farm.workers.map((w) => ({ ...w, wage: 14 })) });
      const after = settleDispute(startDispute(paid, farm.id, 'strike'), farm.id, outcome);
      expect(after.markets[farm.id].setWage! > 14).toBe(outcome === 'gave-in');
      expect(after.markets[farm.id].workers.every((w) => w.wage === after.markets[farm.id].setWage)).toBe(true);
      const later = runDisputes({ ...after, day: after.day + DISPUTE_RULES.termsDays }).markets[farm.id];
      expect(later.setWage).toBeUndefined();
      expect(later.terms).toBeUndefined();
    }
    const least = at(base, farm.id, { workers: farm.workers.map((w) => ({ ...w, wage: WORK_RULES.minimumWage })) });
    expect(settleDispute(startDispute(least, farm.id, 'strike'), farm.id, 'held-out').markets[farm.id].setWage).toBe(WORK_RULES.minimumWage);
  });

  it('is over if the business changes hands, and is kept in the save', () => {
    const on = startDispute(base, shop.id, 'boycott');
    const records = { people: { ...on.people }, markets: { ...on.markets }, gangs: { ...on.gangs }, officers: { ...on.officers }, councils: { ...on.councils } };
    handOverBusiness(records, shop.id, PLAYER_ID, 0, on.day);
    expect(records.markets[shop.id].ownerId).toBe(PLAYER_ID);
    expect(records.markets[shop.id].dispute).toBeUndefined();
    const settled = settleDispute(startDispute(on, farm.id, 'strike'), farm.id, 'gave-in');
    const result = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-25', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: settled })));
    if (!result.ok) throw new Error('the save was refused');
    const save = result.save;
    expect(save.world.markets[shop.id].dispute).toEqual(settled.markets[shop.id].dispute);
    expect(save.world.markets[farm.id].terms).toEqual(settled.markets[farm.id].terms);
  });
});
