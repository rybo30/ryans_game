/** What a gang's boss decides (gangBoss.ts), and the page that shows it (npc/gangPage.ts). */
import { beforeAll, describe, expect, it } from 'vitest';
import { gangPage, ordersMenu, readOrdersChoice } from '../npc/gangPage';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { shareTakings } from './careerSimulation';
import { BOSS_RULES, gangLedByPlayer, giveOrders, NO_ORDERS, ordersFrom, ordersOf, payAimedAt, punishPercent, underOrders, type GangOrders } from './gangBoss';
import { scoreGangResponse, type GangState } from './gangSimulation';
import { checkMoney, checkWorld } from './healthChecks';
import { PLAYER_ID } from './people';
import { withPlayer } from './playerActions';
import { createWorldState, endDay, type WorldState } from './world';

const CREW = 'tin-street-crew';
let start: WorldState;
beforeAll(() => {
  start = withPlayer(createWorldState(3));
});
/** The player as boss of the Tin Street Crew. */
function asBoss(orders?: GangOrders): WorldState {
  const crew = start.gangs[CREW];
  const gang: GangState = { ...crew, leaderId: PLAYER_ID, memberIds: [...crew.memberIds, PLAYER_ID], lastProvided: { ...crew.lastProvided, [PLAYER_ID]: start.day }, ...(orders ? { orders } : {}) };
  return { ...start, gangs: { ...start.gangs, [CREW]: gang }, people: { ...start.people, [PLAYER_ID]: { ...start.people[PLAYER_ID], role: 'gang-member' } } };
}

describe("a boss's orders", () => {
  it("come from an NPC boss's personality", () => {
    const person = Object.values(start.people)[0];
    const orders = (ambition: number, ruthlessness: number, nerve: number) => ordersFrom({ ...person, traits: { ambition, ruthlessness, nerve } });
    expect(orders(0, 0, 0)).toEqual({ squeeze: 'light', refusals: 'patient', skim: 'fair' });
    expect(orders(0.5, 0.5, 0.5)).toEqual({ squeeze: 'usual', refusals: 'usual', skim: 'taste' });
    expect(orders(1, 1, 1)).toEqual({ squeeze: 'heavy', refusals: 'brutal', skim: 'greedy' });
  });

  it('change with the boss, but not under the player, whose own orders stand', () => {
    const crew = start.gangs[CREW];
    const boss = crew.memberIds[0];
    const people = { ...start.people, [boss]: { ...start.people[boss], traits: { ambition: 1, ruthlessness: 1, nerve: 1 } } };
    expect(ordersOf(underOrders({ ...crew, leaderId: boss, orders: NO_ORDERS }, people)).squeeze).toBe('heavy');
    const mine: GangOrders = { squeeze: 'light', refusals: 'brutal', skim: 'greedy' };
    expect(ordersOf(underOrders(asBoss(mine).gangs[CREW], people))).toEqual(mine);
  });

  it('move what the gang aims to pay, and how it takes a refusal', () => {
    const gang = (orders: Partial<GangOrders>): GangState => ({ ...start.gangs[CREW], orders: { ...NO_ORDERS, ...orders } });
    expect(payAimedAt(gang({ squeeze: 'light' }), 10)).toBeLessThan(10);
    expect(payAimedAt(gang({ squeeze: 'heavy' }), 10)).toBeGreaterThan(10);
    const racket = Object.values(start.gangs[CREW].rackets)[0];
    const punish = (refusals: GangOrders['refusals']) => scoreGangResponse('refuse', racket, 100, punishPercent(gang({ refusals }))).punish;
    expect(punish('patient')).toBeLessThan(punish('usual'));
    expect(punish('brutal')).toBeGreaterThan(punish('usual'));
  });

  it('take the skim out of what the members share, and never make a coin', () => {
    const gang = { ...asBoss({ ...NO_ORDERS, skim: 'greedy' }).gangs[CREW], bank: 1000 };
    const fair = shareTakings({ ...gang, orders: NO_ORDERS });
    const greedy = shareTakings(gang);
    expect(fair.skimmed).toBe(0);
    expect(greedy.each).toBeLessThan(fair.each);
    expect(greedy.gang.bank + greedy.each * gang.memberIds.length + greedy.skimmed).toBe(1000);
    // Nobody to skim it without a boss.
    expect(shareTakings({ ...gang, leaderId: null }).skimmed).toBe(0);
  });

  it('pay a skimming player on top of their share, with every coin accounted for', () => {
    const rich = (skim: GangOrders['skim']) => {
      const w = asBoss({ ...NO_ORDERS, skim });
      const world = { ...w, gangs: { ...w.gangs, [CREW]: { ...w.gangs[CREW], bank: 2000 } } };
      const ended = endDay(world);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      expect(checkWorld(ended.world)).toEqual([]);
      return ended.world;
    };
    const greedy = rich('greedy');
    expect(savingsOf(greedy, PLAYER_ID)).toBeGreaterThan(savingsOf(rich('fair'), PLAYER_ID));
    expect(ordersOf(greedy.gangs[CREW]).skim).toBe('greedy');
    // And every NPC boss has given theirs by nightfall.
    for (const g of Object.values(greedy.gangs)) if (g.leaderId && g.leaderId !== PLAYER_ID) expect(g.orders).toEqual(ordersFrom(greedy.people[g.leaderId]));
  });

  it('can only be given by a player who is the boss, and are saved with the game', () => {
    expect(gangLedByPlayer(start.gangs)).toBeNull();
    expect(giveOrders(start, { squeeze: 'heavy' })).toBe(start);
    const world = giveOrders(asBoss(), { squeeze: 'heavy' });
    expect(ordersOf(world.gangs[CREW])).toEqual({ ...NO_ORDERS, squeeze: 'heavy' });
    const save = { version: SAVE_VERSION, savedAt: '2026-12-24', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world };
    const result = parseSave(JSON.parse(JSON.stringify(save)));
    expect(result.ok && result.save.world.gangs[CREW].orders).toEqual(world.gangs[CREW].orders);
  });
});

describe('the gang page', () => {
  it("lists every gang with its boss and turf, the player's first", () => {
    const page = gangPage(asBoss(), null);
    expect(page.sections).toHaveLength(Object.keys(start.gangs).length);
    expect(page.sections[0].title).toContain('(your gang)');
    expect(page.sections[0].lines[0]).toBe('Boss: You');
    expect(page.sections[0].lines.join(' ')).toContain('Turf:');
    expect(page.sections[0].lines.join(' ')).toContain('Marta Quill (shop)');
    expect(page.sections[0].lines.join(' ')).toContain('You split the money evenly.');
    expect(page.summary[0]).toContain('Press O');
    expect(gangPage(start, null).summary[0]).toContain("You aren't in a gang.");
  });

  it('offers a boss each order, and reads back what they pick', () => {
    expect(ordersMenu(start, { kind: 'menu' })).toBeNull();
    let world = asBoss();
    for (const { id } of ordersMenu(world, { kind: 'menu' })!.choices) {
      const ask = readOrdersChoice(id);
      if (ask?.kind !== 'ask') continue;
      const last = ordersMenu(world, ask)!.choices.at(-2)!;
      const give = readOrdersChoice(last.id);
      if (give?.kind !== 'give') throw new Error(`${last.id} isn't an order`);
      world = giveOrders(world, give.change);
    }
    expect(ordersOf(world.gangs[CREW])).toEqual({ squeeze: 'heavy', refusals: 'brutal', skim: 'greedy' });
    expect(gangPage(world, null).sections[0].lines.join(' ')).toContain(`${BOSS_RULES.skimPercent.greedy}%`);
    expect(readOrdersChoice('orders:done')).toBeNull();
    expect(readOrdersChoice('orders:skim:everything')).toBeNull();
  });
});
