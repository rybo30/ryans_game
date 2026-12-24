/** Cherry-Leaves and Zoom-Dust (jokeGoods.ts). */
import { describe, expect, it } from 'vitest';
import { gangPage } from '../npc/gangPage';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { checkMoney } from './healthChecks';
import { buysGoods, favouriteOf, goodsLine, JOKE_GOODS_RULES, sellJokeGoods, spendOn, worksIn } from './jokeGoods';
import { isPlayer, PLAYER_ID, type PersonState } from './people';
import { withPlayer } from './playerActions';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from './world';

const traits = (ambition: number, nerve: number) => ({ traits: { ambition, nerve, ruthlessness: 0.5 } }) as PersonState;
const start = withPlayer(createWorldState(2));
const evening = (world: WorldState) => sellJokeGoods(world.people, world.gangs, (t) => Object.keys(world.gangs).filter((g) => worksIn(world.gangs[g], t, world.people, world.markets)).sort(), (id) => savingsOf(world, id));

describe('who buys what', () => {
  it('goes by ambition and nerve, one kind each', () => {
    expect(favouriteOf(traits(0.1, 0.5))).toBe('cherry-leaves');
    expect(favouriteOf(traits(0.5, 0.9))).toBe('zoom-dust');
    expect(favouriteOf(traits(0.5, 0.5))).toBeNull();
    expect(favouriteOf(traits(0.15, 0.99))).toBe('zoom-dust');
    expect(favouriteOf(traits(0.01, 0.85))).toBe('cherry-leaves');
  });

  it('costs 1 coin, more for the rich, never over 25, and never money they need to eat', () => {
    expect(spendOn(100, 100)).toBe(1);
    expect(spendOn(300, 10 * JOKE_GOODS_RULES.savingsPerExtraCoin)).toBe(11);
    expect(spendOn(300, 1_000_000)).toBe(25);
    for (const pocket of [-5, 0, 1, JOKE_GOODS_RULES.keepForFood]) expect(spendOn(pocket, pocket)).toBe(0);
    // Rich on paper, but with little on them.
    expect(spendOn(JOKE_GOODS_RULES.keepForFood + 3, 1_000_000)).toBe(3);
  });
});

describe('an evening', () => {
  it("moves customers' coins into the kitties of gangs working their town, and leaves everyone else alone", () => {
    const { people, gangs } = evening(start);
    expect(Object.keys(people).length).toBeGreaterThan(0);
    let spent = 0;
    for (const [id, after] of Object.entries(people)) {
      const before = start.people[id];
      expect(buysGoods(id, before)).toBe(true);
      expect(before.role).not.toBe('gang-member');
      expect(isPlayer(id)).toBe(false);
      expect(after.bank).toBeGreaterThanOrEqual(JOKE_GOODS_RULES.keepForFood);
      expect(before.bank - after.bank).toBeLessThanOrEqual(25);
      expect(Object.values(start.gangs).some((g) => worksIn(g, before.townId, start.people, start.markets))).toBe(true);
      spent += before.bank - after.bank;
    }
    const earned = Object.values(gangs).reduce((n, g) => n + g.bank - start.gangs[g.id].bank, 0);
    expect(earned).toBe(spent);
    expect(Object.values(gangs).reduce((n, g) => n + (g.goodsSold ? g.goodsSold['cherry-leaves'] + g.goodsSold['zoom-dust'] : 0), 0)).toBe(spent);
  });

  it('is part of the day, with news once a week, and no coin made or lost', () => {
    let world = start;
    const news = [];
    for (let i = 0; i < 14; i++) {
      const ended = endDay(world);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      world = ended.world;
      news.push(...ended.events.filter((e) => e.type === 'joke-goods'));
    }
    expect(news.length).toBeGreaterThan(0);
    for (const e of news) {
      expect(e.day % 7).toBe(0);
      expect(describeWorldEvent(e, (id) => id)).toMatch(/Cherry-Leaves|Zoom-Dust/);
    }
    expect(gangPage(world, null).sections.some((s) => s.lines.some((l) => l.startsWith('Sold last night')))).toBe(true);
    const saved = { ...world, events: [...world.events, ...news].slice(-200) };
    const result = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-24', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: saved })));
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.gangs).toEqual(saved.gangs);
    expect(result.save.world.events).toEqual(saved.events);
  });

  it('gives customers something to say, and nobody else', () => {
    const lines = Object.entries(start.people).map(([id, p]) => [id, goodsLine(id, p, start.gangs, start.people, start.markets, 1)] as const);
    expect(lines.some(([, l]) => l !== null)).toBe(true);
    for (const [id, l] of lines) if (l !== null) expect(buysGoods(id, start.people[id])).toBe(true);
    expect(goodsLine(PLAYER_ID, { ...start.people[PLAYER_ID], ...traits(0, 1) }, start.gangs, start.people, start.markets, 1)).toBeNull();
  });
});
