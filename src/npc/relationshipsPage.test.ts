import { beforeAll, describe, expect, it } from 'vitest';
import { relationshipsPage, whyLine } from './relationshipsPage';
import { ASSASSIN_RULES, sawOff, stripPlayer, type Contract } from '../simulation/assassins';
import { PLAYER_ID } from '../simulation/people';
import { record, withPlayer } from '../simulation/playerActions';
import { CAUSES, feel, liveReasons, type Cause } from '../simulation/reasons';
import { pairKey, scoreBetween } from '../simulation/relationships';
import { createWorldState, endDay, type WorldEvent, type WorldState } from '../simulation/world';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';

let base: WorldState;
let ids: string[];
beforeAll(() => {
  base = { ...withPlayer(createWorldState(7)), day: 60 };
  ids = Object.keys(base.people).filter((id) => id !== PLAYER_ID && base.people[id].role === 'worker').sort();
});
const did = (world: WorldState, by: string, to: string, what: Cause, delta: number, day = world.day): WorldState => ({ ...feel({ ...world, day }, [{ a: by, b: to, delta, what, by }]), day: world.day });
const robbery = (by: string, to: string): WorldEvent => ({ type: 'threat', day: 60, marketId: 'marta-shop', ownerId: to, byId: by, act: 'robbed' }) as unknown as WorldEvent;
const why = (world: WorldState, a: string, b: string) => whyLine(world, pairKey(a, b), scoreBetween(world.relationships ?? {}, a, b));
const section = (world: WorldState, i: number, town: string | null = null) => relationshipsPage(world, town).sections[i].lines;

describe('remembering why', () => {
  it('adds up what somebody has done, and says it from the player’s side', () => {
    let world = did(base, PLAYER_ID, ids[0], 'extorted', -20, 50);
    world = record(record(world, [robbery(PLAYER_ID, ids[0])]), [robbery(PLAYER_ID, ids[0])]);
    expect(scoreBetween(world.relationships!, PLAYER_ID, ids[0])).toBe(-80);
    expect(why(world, PLAYER_ID, ids[0])).toBe('You robbed their business twice (last on day 60), and you squeezed them for money (day 50).');
    expect(why(did(base, ids[1], PLAYER_ID, 'fired', -20), PLAYER_ID, ids[1])).toBe('They fired you (day 60).');
    expect(why(did(base, ids[1], ids[2], 'fired', -20), ids[1], ids[2])).toBe(`${base.people[ids[1]].name} fired ${base.people[ids[2]].name} (day 60).`);
  });

  it('owns up to not knowing about grudges from before it was kept', () => {
    const old: WorldState = { ...base, relationships: { [pairKey(PLAYER_ID, ids[0])]: -40 } };
    expect(why(old, PLAYER_ID, ids[0])).toBe('An old grudge.');
    expect(why(did(old, PLAYER_ID, ids[0], 'pay-cut', -10), PLAYER_ID, ids[0])).toBe('You cut their pay (day 60), and an older grudge.');
  });

  it('keeps only bad blood between NPCs, and forgets the dead and the forgiven', () => {
    expect(did(base, ids[1], ids[2], 'saved-life', 40).reasons).toBeUndefined();
    const world = did(base, ids[1], ids[2], 'fired', -20);
    expect(liveReasons(world.reasons!, {})).toEqual({});
    expect(liveReasons(world.reasons!, world.relationships!)).toEqual(world.reasons);
  });

  it('knows who sent an assassin, and forgets everything about a player who dies', () => {
    const contract: Contract = { hirerId: ids[0], targetId: PLAYER_ID, gangId: Object.keys(base.gangs)[0], assassinId: ids[1], fee: 0, why: 'paid', dueDay: 60, waited: 0 };
    const beaten = sawOff({ ...base, assassins: { contracts: [contract], safeUntil: {} } }, contract).world;
    expect(why(beaten, PLAYER_ID, ids[0])).toContain('They sent an assassin after you');
    const both = did(beaten, ids[2], ids[3], 'fired', -20);
    expect(Object.keys(stripPlayer(both, contract).world.reasons ?? {}).filter((k) => k.includes(PLAYER_ID))).toEqual([]);
    expect(stripPlayer(both, contract).world.reasons?.[pairKey(ids[2], ids[3])]).toHaveLength(1);
  });

  it('survives the night and a save, and a broken one is refused', () => {
    let world = did(base, PLAYER_ID, ids[0], 'robbed', -30);
    for (let i = 0; i < 6; i++) world = endDay(world).world;
    expect(world.reasons?.[pairKey(PLAYER_ID, ids[0])]?.[0]).toMatchObject({ what: 'robbed', by: PLAYER_ID, times: 1 });
    for (const [key, list] of Object.entries(world.reasons!)) {
      expect(world.relationships![key]).toBeDefined();
      expect(list.length).toBeLessThanOrEqual(6);
    }
    const save = (w: WorldState) => parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-29T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world: w })));
    const kept = save(world);
    expect(kept.ok ? null : kept).toBeNull();
    if (kept.ok) expect(kept.save.world.reasons).toEqual(world.reasons);
    const bad = save({ ...world, reasons: { [pairKey(PLAYER_ID, ids[0])]: [{ what: 'sneezed' as Cause, by: PLAYER_ID, times: 1, points: -1, day: 1 }] } });
    expect(bad.ok ? '' : bad.error).toContain('is not a reason');
  });
});

describe('the screen', () => {
  it('lists the ten who hate the player most and the five who like them most', () => {
    let world = base;
    for (let i = 0; i < 12; i++) world = did(world, PLAYER_ID, ids[i], 'robbed', -10 - i);
    for (let i = 12; i < 19; i++) world = did(world, PLAYER_ID, ids[i], 'gave-business', i);
    const haters = section(world, 0);
    expect(haters).toHaveLength(10);
    expect(haters[0]).toContain(world.people[ids[11]].name);
    expect(haters[0]).toContain('dislikes you, 21 out of 100. You robbed their business');
    expect(section(world, 1)).toHaveLength(5);
    expect(section(world, 1)[0]).toContain(world.people[ids[18]].name);
  });

  it('marks in red only those who could really send an assassin', () => {
    const as = (ruthlessness: number, bank: number, score: number): WorldState => did({ ...base, people: { ...base.people, [ids[0]]: { ...base.people[ids[0]], bank, traits: { ...base.people[ids[0]].traits, ruthlessness } } } }, PLAYER_ID, ids[0], 'robbed', score);
    const red = (world: WorldState) => section(world, 0)[0].startsWith('!! ');
    expect(red(as(0.9, 50_000, ASSASSIN_RULES.hatred))).toBe(true);
    expect(red(as(0.1, 50_000, -90))).toBe(false);
    expect(red(as(0.9, 0, -90))).toBe(false);
    expect(red(as(0.9, 50_000, ASSASSIN_RULES.hatred + 1))).toBe(false);
  });

  it('puts this town’s feuds first, and copes with nobody hating anybody', () => {
    const [far, near] = [ids.slice(0, 2), ids.slice(2, 4)];
    const people = { ...base.people, ...Object.fromEntries([...far, ...near].map((id) => [id, { ...base.people[id], townId: near.includes(id) ? 'tin-street' : 'millwick' }])) };
    const world = did(did({ ...base, people }, far[0], far[1], 'wrecked', -90), near[0], near[1], 'fired', -25);
    expect(section(world, 2, 'tin-street')[0]).toContain(world.people[near[0]].name);
    expect(section(world, 2, null)[0]).toContain(world.people[far[0]].name);
    const quiet = relationshipsPage({ ...base, relationships: {} }, 'tin-street');
    expect(quiet.sections.every((s) => s.lines.length === 1)).toBe(true);
  });

  it('has words for every reason, both ways round', () => {
    for (const what of CAUSES) for (const [by, to] of [[PLAYER_ID, ids[0]], [ids[0], PLAYER_ID]]) {
      const line = why(did(base, by, to, what, -10), by, to);
      expect(line).toMatch(by === PLAYER_ID ? /^You / : /^They /);
      expect(line).not.toMatch(/undefined|\bme\b/);
    }
  });
});
