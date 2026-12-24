/** Smugglers, police searches, hijackings and protection (smugglerProtection.ts, blackMarket.ts). */
import { describe, expect, it } from 'vitest';
import { gangPage } from '../npc/gangPage';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { runBlackMarket } from './blackMarket';
import { createCreatureStore } from './creatureStoreSimulation';
import type { GangState } from './gangSimulation';
import { JUSTICE_RULES } from './justiceSimulation';
import { PLAYER_ID, type PersonState } from './people';
import { withPlayer } from './playerActions';
import { promoteOfficers } from './policeStaffing';
import { protectionPercent, riskOfRun, SMUGGLING_RULES, wantsProtection } from './smugglerProtection';
import { createWorldState, describeWorldEvent, isNewsworthy, type SmugglingEvent } from './world';

const TRAITS = { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 };
const start = withPlayer(createWorldState(3));
const [someoneId, someone] = Object.entries(start.people).find(([, p]) => p.role === 'worker')!;
const person = (over: Partial<PersonState> = {}): PersonState => ({ ...someone, role: 'unemployed', bank: 100, townId: 'town', traits: TRAITS, notoriety: 0, goods: undefined, ...over });
const gang = (over: Partial<GangState> = {}): GangState => ({ id: 'crew', name: 'the Crew', bank: 100, memberIds: ['thug'], homeId: null, lastProvided: { thug: 1 }, rackets: {}, orders: { squeeze: 'usual', refusals: 'usual', skim: 'fair' }, ...over });
const hub = { id: 'port-east', kind: 'port' as const, ownerId: null, townId: 'town', staff: [], income: [] };
const store = { ...createCreatureStore('store', 'keeper', 5, 'b-store') };

const rich = { bank: 5000 };

/** The dice in the order given, then always `rest`. */
const dice = (rolls: number[], rest: number) => () => rolls.shift() ?? rest;
/** The smuggler sets out with 1 Glow Serum (worth 40 to a store). What follows is up to the rest of the dice. */
const RUN = [0, 0, 0];

/** A night in a town where two well-off neighbours make the smuggler poor enough to smuggle. */
function day(cast: Record<string, PersonState>, gangs: Record<string, GangState>, officers: string[], roll: () => number, stores = { store }) {
  const people: Record<string, PersonState> = { ...cast, neighbour1: person(rich), neighbour2: person(rich) };
  const result = runBlackMarket({ people, stores, storeTown: { store: 'town' }, hubs: [hub], towns: ['town'], savingsOf: (id) => people[id].bank, roll, day: 9, gangs, gangsIn: () => Object.keys(gangs), officersIn: () => officers });
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
  const held = (ps: Record<string, PersonState>, gs: Record<string, GangState>) => Object.values(ps).reduce((n, p) => n + p.bank, 0) + Object.values(gs).reduce((n, g) => n + g.bank, 0);
  // Every coin is somewhere.
  expect(held(result.people, result.gangs) + sum(result.hubFees) + sum(result.ownerFees) + sum(result.fines) + sum(result.storeTakings) - sum(result.storeCosts)).toBe(held(people, gangs));
  return result;
}
const thug = () => person({ role: 'gang-member', bank: 5000 });

describe('the police', () => {
  it('take the goods and fine the smuggler when an honest officer searches them', () => {
    const { people, trouble, fines } = day({ smuggler: person(), cop: person({ ...rich, role: 'officer', traits: { ...TRAITS, ruthlessness: 0 } }) }, {}, ['cop'], dice([...RUN], 0));
    expect(trouble).toMatchObject([{ outcome: 'busted', smugglerId: 'smuggler', officerId: 'cop', coins: JUSTICE_RULES.fine }]);
    expect(people.smuggler).toMatchObject({ bank: 100 - 3 - JUSTICE_RULES.fine, goods: {}, notoriety: JUSTICE_RULES.notorietyForArrest });
    expect(fines).toEqual({ town: JUSTICE_RULES.fine });
  });

  it('do nothing if the officer is as bent as they come, or there are none', () => {
    const bent = person({ ...rich, role: 'officer', traits: { ...TRAITS, ruthlessness: 1 } });
    expect(day({ smuggler: person(), cop: bent }, {}, ['cop'], dice([...RUN], 0)).trouble).toEqual([]);
    expect(day({ smuggler: person() }, {}, [], dice([...RUN], 0)).trouble).toEqual([]);
  });
});

describe('gangs', () => {
  it('hijack a run nobody protects, and end up with the goods', () => {
    const fearless = person({ traits: { ...TRAITS, nerve: 1 } });
    const { people, trouble, gangs } = day({ smuggler: fearless, thug: thug() }, { crew: gang({ orders: { squeeze: 'heavy', refusals: 'usual', skim: 'fair' } }) }, [], dice([...RUN], 0), {} as { store: typeof store });
    // (With no store in town there's nothing to bring in.)
    expect(trouble).toEqual([]);
    expect(gangs.crew.clients).toBeUndefined();
    const robbed = day({ smuggler: fearless, thug: thug() }, { crew: gang({ orders: { squeeze: 'heavy', refusals: 'usual', skim: 'fair' } }) }, [], dice([...RUN], 0));
    expect(robbed.trouble).toMatchObject([{ outcome: 'robbed', gangId: 'crew' }]);
    expect(robbed.people.smuggler.bank).toBe(97);
    expect(robbed.gangs.crew.lastProvided.thug).toBe(9);
    // The thug sold it on, and pays the gang no fee.
    expect(robbed.people.thug.bank).toBe(5040);
    expect(people.thug.bank).toBe(5000);
  });

  it('protect a nervous smuggler for a cut of the sale, and pay the officer to find nothing', () => {
    const nervous = person({ traits: { ...TRAITS, nerve: 0 } });
    const cop = person({ ...rich, role: 'officer', traits: { ...TRAITS, ruthlessness: 0 } });
    const result = day({ smuggler: nervous, thug: thug(), cop }, { crew: gang() }, ['cop'], dice([...RUN], 0));
    const fee = (40 * SMUGGLING_RULES.feePercent.usual) / 100;
    expect(result.trouble).toMatchObject([{ outcome: 'looked-away', gangId: 'crew', officerId: 'cop', coins: SMUGGLING_RULES.bribe }]);
    expect(result.gangs.crew.clients).toEqual({ smuggler: fee });
    expect(result.gangs.crew.bank).toBe(100 + fee - SMUGGLING_RULES.bribe);
    expect(result.gangs.crew.lastProvided.thug).toBe(9);
    expect(result.people.smuggler.bank).toBe(97 + 40 - fee);
    expect(result.people.cop.bank).toBe(5000 + SMUGGLING_RULES.bribe);
  });

  it("can't save a smuggler with an empty kitty", () => {
    const cop = person({ ...rich, role: 'officer', traits: { ...TRAITS, ruthlessness: 0 } });
    const { trouble } = day({ smuggler: person({ traits: { ...TRAITS, nerve: 0 } }), thug: thug(), cop }, { crew: gang({ bank: 0 }) }, ['cop'], dice([...RUN], 0));
    expect(trouble[0].outcome).toBe('busted');
  });

  it('protect their own members free, and drop clients who have left town', () => {
    const own = day({ thug: person({ role: 'gang-member' }) }, { crew: gang() }, [], dice([...RUN], 0));
    expect(own.people.thug.bank).toBe(100 - 3 + 40);
    expect(own.gangs.crew.clients).toBeUndefined();
    const gone = day({ thug: thug() }, { crew: gang({ clients: { nobody: 12 } }) }, [], () => 0.99);
    expect(gone.gangs.crew.clients).toBeUndefined();
  });

  it('charge what the boss says, and smugglers weigh it against the risk and their nerve', () => {
    const heavy = gang({ orders: { squeeze: 'heavy', refusals: 'brutal', skim: 'fair' } });
    expect(protectionPercent(heavy)).toBe(SMUGGLING_RULES.feePercent.heavy);
    const honest = person({ traits: { ...TRAITS, ruthlessness: 0 } });
    expect(riskOfRun([heavy], [honest])).toBeGreaterThan(riskOfRun([gang()], [honest]));
    expect(riskOfRun([], [])).toBe(0);
    expect(wantsProtection(person({ traits: { ...TRAITS, nerve: 0 } }), 100, 0.25, 25)).toBe(true);
    expect(wantsProtection(person({ traits: { ...TRAITS, nerve: 1 } }), 100, 0.25, 25)).toBe(false);
  });
});

describe('the player and the record', () => {
  it("never has their coins spent or goods sold by the night's trade", () => {
    const player = person({ bank: 5000, traits: { ambition: 1, ruthlessness: 1, nerve: 1 }, goods: { 'burning-bush': 1 } });
    const { people, sales } = day({ [PLAYER_ID]: player }, {}, [], () => 0, { store: { ...store, goods: { 'nuclear-material': 3 } } });
    expect(people[PLAYER_ID]).toEqual(player);
    expect(sales.map((s) => s.buyerId)).not.toContain(PLAYER_ID);
  });

  it('tells the news, counts the bribe, shows the clients and saves them', () => {
    const crew = start.gangs['tin-street-crew'];
    const officerId = Object.keys(start.officers)[0];
    const base = { type: 'smuggling' as const, day: 1, marketId: null, ownerId: someoneId, townId: someone.townId, itemId: 'grippy-socks', quantity: 2 };
    const events: SmugglingEvent[] = [
      { ...base, outcome: 'busted', officerId, coins: 45 },
      { ...base, outcome: 'robbed', gangId: crew.id, gangName: crew.name, coins: 0 },
      { ...base, outcome: 'looked-away', officerId, gangId: crew.id, gangName: crew.name, coins: 10 },
    ];
    for (const e of events) expect(describeWorldEvent(e, (id) => id)).toMatch(/\.$/);
    expect(events.map(isNewsworthy)).toEqual([true, true, false]);
    expect(isNewsworthy({ ...events[2], day: 7 })).toBe(true);
    const before = start.officers[officerId].bribesTaken ?? 0;
    expect(promoteOfficers(start.officers, start.people, events, 1).officers[officerId].bribesTaken).toBe(before + 1);
    const world = { ...start, events: [...start.events, ...events], gangs: { ...start.gangs, [crew.id]: { ...crew, clients: { [someoneId]: 30 } } } };
    expect(gangPage(world, null).sections.flatMap((s) => s.lines).some((l) => l.startsWith('Smugglers: protects'))).toBe(true);
    const result = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-24', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world })));
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.gangs[crew.id].clients).toEqual({ [someoneId]: 30 });
    expect(result.save.world.events.slice(-3)).toEqual(events);
  });
});
