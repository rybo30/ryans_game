/** The player's creatures on guard at their businesses: posting them, losing them to a gang, and getting them back. */
import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { LEGENDARIES } from '../creatures/creatures';
import { GUARD_RULES } from './guardSimulation';
import { creaturePanel } from '../npc/creaturePanel';
import { planVisits } from '../npc/gangVisits';
import { businessMenu, guardMenu, readManageChoice } from '../npc/manageMenu';
import { approachChoices } from '../npc/playerTalk';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { runWars, warsOf, declareWar } from './gangWars';
import { checkWorld, totalMoney } from './healthChecks';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { collectorsTeam, endDefence, endRescue, guardChoices, heldBy, keepStolenGuards, recallGuard, rescueTeam, stationGuard, stolenGuards } from './stolenGuards';
import { createWorldState, describeWorldEvent, endDay, handOverBusiness, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

/** The player owns a business a gang squeezes, with these creatures in their party; the gang's members all bring `theirs`. */
function setUp(party: Creature[], theirs: Creature | null) {
  const world = withPlayer(createWorldState(2));
  const ownedByShopkeeper = (m: string) => world.people[world.markets[m]?.ownerId]?.role === 'shop-owner' && !isPlayer(world.markets[m].ownerId);
  const gangId = Object.keys(world.gangs).sort().find((id) => Object.keys(world.gangs[id].rackets).some((m) => ownedByShopkeeper(m)))!;
  const gang = world.gangs[gangId];
  const marketId = Object.keys(gang.rackets).sort().find(ownedByShopkeeper)!;
  const seller = world.markets[marketId].ownerId;
  const people: WorldState['people'] = { ...world.people, [seller]: { ...world.people[seller], role: Object.values(world.markets).some((m) => m.id !== marketId && m.ownerId === seller) ? 'shop-owner' : 'unemployed' }, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 1000, creatures: party } };
  for (const id of gang.memberIds) people[id] = { ...people[id], creatures: theirs ? [theirs] : [] };
  const ready: WorldState = {
    ...world,
    people,
    markets: { ...world.markets, [marketId]: { ...world.markets[marketId], ownerId: PLAYER_ID } },
    gangs: { ...world.gangs, [gangId]: { ...gang, bank: 5000, rackets: { ...gang.rackets, [marketId]: { ...gang.rackets[marketId], nextCollectionDay: world.day, incomeSeen: 500, demand: 50 } } } },
  };
  return { world: ready, gangId, marketId };
}
const player = (w: WorldState) => w.people[PLAYER_ID];
const name = (id: string) => (id === PLAYER_ID ? 'you' : id);

describe('posting a guard', () => {
  it('takes it out of the party, sends any old guard home, and brings it back when asked', () => {
    const { world, marketId } = setUp([beast(5), beast(9, 'dragon'), beast(7, 'mastowolf')], null);
    const posted = stationGuard(world, marketId, { from: 'party', index: 2 });
    expect(posted.world.markets[marketId].guard).toEqual(beast(7, 'mastowolf'));
    expect(player(posted.world).creatures).toHaveLength(2);
    const swapped = stationGuard(posted.world, marketId, { from: 'party', index: 0 }).world;
    expect(swapped.markets[marketId].guard).toEqual(beast(5));
    expect(player(swapped).creatures).toEqual([beast(9, 'dragon'), beast(7, 'mastowolf')]);
    const home = recallGuard(swapped, marketId).world;
    expect(home.markets[marketId].guard).toBeUndefined();
    expect(player(home).creatures).toHaveLength(3);
  });

  it('never a Legendary, the last creature, or at a business that isn’t the player’s', () => {
    const { world, marketId } = setUp([beast(50, LEGENDARIES[0].id), beast(5)], null);
    expect(guardChoices(world).map((c) => c.creature.speciesId)).toEqual(['rhino']);
    expect(stationGuard(world, marketId, { from: 'party', index: 0 }).refused).toBe('legendary');
    const alone = setUp([beast(5)], null);
    expect(guardChoices(alone.world)).toEqual([]);
    expect(stationGuard(alone.world, alone.marketId, { from: 'party', index: 0 }).refused).toBe('last-one');
    const other = Object.values(world.markets).find((m) => !isPlayer(m.ownerId))!;
    expect(stationGuard(world, other.id, { from: 'party', index: 1 }).refused).toBe('not-yours');
  });

  it('is offered in the running menu, and every choice reads back', () => {
    const { world, marketId } = setUp([beast(5), beast(9, 'dragon')], null);
    expect(businessMenu(world, marketId).choices.map((c) => c.label)).toContain('Post a creature on guard');
    const [first] = guardMenu(world, marketId).choices;
    expect(readManageChoice(first.id)).toEqual({ kind: 'station', marketId, source: { from: 'party', index: 1 } });
    const kennelled = { ...world, people: { ...world.people, [PLAYER_ID]: { ...player(world), kennel: { at: null, creatures: [beast(20)] } } } };
    const posted = stationGuard(kennelled, marketId, { from: 'kennel', index: 0 }).world;
    expect(player(posted).kennel).toBeUndefined();
  });
});

describe('when a gang comes to collect', () => {
  it('a strong guard sees them off, learns from it, and they pay', () => {
    const { world, marketId } = setUp([beast(5), beast(30)], beast(6));
    const posted = stationGuard(world, marketId, { from: 'party', index: 1 }).world;
    const { world: after, events } = endDay(posted);
    const fight = events.find((e) => e.type === 'guard-fight' && e.marketId === marketId)!;
    expect(fight).toMatchObject({ winner: 'guard', ownerId: PLAYER_ID });
    const guard = after.markets[marketId].guard!;
    expect(guard.level * 1000 + (guard.exp ?? 0)).toBeGreaterThan(30_004);
    expect(totalMoney(after)).toBe(totalMoney(posted));
    expect(checkWorld(after)).toEqual([]);
    expect(describeWorldEvent(fight, name)).not.toMatch(/you's/);
    // It's acted out at the door beforehand.
    const visit = planVisits(posted, events).find((v) => v.marketId === marketId)!;
    expect(visit.lines.map((l) => l.text).join(' ')).toMatch(/CALL IT OFF/);
  }, 60_000);

  it('a beaten guard is taken, kept by the thief by name, and comes home when the player wins it back', () => {
    const { world, marketId, gangId } = setUp([beast(5), beast(3)], beast(30));
    const posted = stationGuard(world, marketId, { from: 'party', index: 1 }).world;
    const { world: after, events } = endDay(posted);
    expect(after.markets[marketId].guard).toBeUndefined();
    expect(checkWorld(after)).toEqual([]);
    expect(totalMoney(after)).toBe(totalMoney(posted));
    const [stolen] = stolenGuards(after);
    expect(stolen).toMatchObject({ gangId, marketId, creature: { speciesId: 'rhino', level: 4 } }); // (It learned enough on duty that day to go up one.)
    expect(after.gangs[gangId].memberIds).toContain(stolen.holderId);
    expect(events.find((e) => e.type === 'guard-fight' && e.winner === 'gang')).toBeDefined();
    // It can be found: the panel says who has it, and they can be asked for it.
    expect(creaturePanel(after, null).sections.find((s) => s.title === 'Taken by gangs')?.lines).toHaveLength(1);
    expect(approachChoices(after, stolen.holderId)[0]).toMatchObject({ id: 'take-back' });
    // It's kept in the save.
    const saved = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-25', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: after })));
    if (!saved.ok) throw new Error('refused');
    expect(saved.save.world.stolenGuards).toEqual(after.stolenGuards);
    expect(saved.save.world.events).toEqual(after.events);

    const foes = rescueTeam(after, stolen);
    expect(foes.at(-1)!.creature).toEqual(stolen.creature);
    const beaten = foes.map((f) => ({ ...f.creature, health: 0 }));
    const lost = endRescue(after, stolen, false, foes, foes.map((f) => f.creature));
    expect(stolenGuards(lost.world)).toHaveLength(1);
    const won = endRescue(after, stolen, true, foes, beaten);
    expect(won.world.stolenGuards).toBeUndefined();
    expect(player(won.world).creatures?.at(-1)).toMatchObject({ speciesId: 'rhino', level: 4 });
    expect(player(won.world).creatures!.at(-1)!.health).toBeGreaterThan(0);
    expect(won.world.people[stolen.holderId].creatures!.every((c) => c.level !== 4)).toBe(true);
    expect(describeWorldEvent(won.event!, name)).toMatch(/You took your/);
  }, 60_000);

  it('the player can chase them off in person: they pay, and leave the place alone that day', () => {
    const { world, marketId, gangId } = setUp([beast(50)], beast(5));
    const ids = world.gangs[gangId].memberIds.slice(0, 2);
    const foes = collectorsTeam(world, ids);
    expect(foes).toHaveLength(ids.length);
    const visit = { gangId, marketId, demand: 40 };
    const { world: after, paid } = endDefence(world, visit, true, foes, foes.map((f) => ({ ...f.creature, health: 0 })), beast(50));
    expect(paid).toBe(40);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(after.people[ids[0]].creatures![0].health).toBe(0);
    expect(endDay(after).events.some((e) => (e.type === 'protection' || e.type === 'guard-fight') && e.marketId === marketId)).toBe(false);
    const lost = endDefence(world, visit, false, foes, foes.map((f) => f.creature), beast(50));
    expect(lost.paid).toBe(0);
    expect(endDay(lost.world).events.some((e) => (e.type === 'protection' || e.type === 'police-visit') && e.marketId === marketId)).toBe(true);
  }, 60_000);
});

describe('a gang with a grudge', () => {
  it('brings hired muscle near the guard’s level once it has been turned away often enough, and then calms down', () => {
    const { world, marketId } = setUp([beast(5), beast(40)], beast(2));
    let day = stationGuard(world, marketId, { from: 'party', index: 1 }).world;
    const due = (w: WorldState): WorldState => ({ ...w, gangs: Object.fromEntries(Object.entries(w.gangs).map(([id, g]) => [id, g.rackets[marketId] ? { ...g, rackets: { ...g.rackets, [marketId]: { ...g.rackets[marketId], nextCollectionDay: w.day, incomeSeen: 500 } } } : g])) });
    for (let i = 0; i < GUARD_RULES.grudgeAfter; i++) {
      const played = endDay(due(day));
      expect(played.events.find((e) => e.type === 'guard-fight' && e.marketId === marketId)).toMatchObject({ winner: expect.stringMatching(/guard|no-beast/) });
      day = played.world;
      expect(day.markets[marketId].grudge).toBe(i + 1);
    }
    const { world: after, events } = endDay(due(day));
    const fight = events.find((e) => e.type === 'guard-fight' && e.marketId === marketId)!;
    if (fight.type !== 'guard-fight') throw new Error('no fight');
    expect(fight.hired).toBe(true);
    expect(fight.beast!.level).toBeGreaterThanOrEqual(33);
    expect(after.markets[marketId].grudge).toBeUndefined();
    // The hired beast goes home with whoever hired it out: it joins nobody.
    expect(Object.values(after.people).some((p) => p !== after.people[PLAYER_ID] && p.creatures?.some((c) => c.level >= 33))).toBe(false);
    expect(checkWorld(after)).toEqual([]);
  }, 60_000);
});

describe('a stolen guard is never lost', () => {
  const taken = () => {
    const { world, marketId, gangId } = setUp([beast(5)], beast(30));
    const [holderId] = world.gangs[gangId].memberIds;
    return { world: { ...world, stolenGuards: [{ creature: { ...beast(8), health: 0 }, gangId, holderId, marketId, day: 1 }] } as WorldState, gangId, holderId };
  };

  it('is handed on if its holder is in the cells, and rests meanwhile', () => {
    const { world, holderId } = taken();
    expect(keepStolenGuards(world).world.stolenGuards![0]).toMatchObject({ holderId, creature: { health: 8 } });
    const jailed = { ...world, people: { ...world.people, [holderId]: { ...world.people[holderId], jailedUntil: 99 } } };
    const { world: after, events } = keepStolenGuards(jailed);
    expect(events).toMatchObject([{ act: 'passed-on' }]);
    expect(heldBy(after, holderId)).toEqual([]);
  });

  it('finds its own way home if the gang is no more', () => {
    const { world, gangId } = taken();
    const { [gangId]: _gone, ...gangs } = world.gangs;
    const { world: after, events } = keepStolenGuards({ ...world, gangs });
    expect(events).toMatchObject([{ act: 'came-home' }]);
    expect(after.stolenGuards).toBeUndefined();
    expect(player(after).creatures).toHaveLength(2);
  });

  it('and a guard on duty comes home when its business closes, even with a full party', () => {
    const { world, marketId } = setUp([beast(5), beast(9), beast(3), beast(3), beast(3), beast(3), beast(3)].slice(0, 7), null);
    const posted = stationGuard(world, marketId, { from: 'party', index: 1 }).world;
    const closing = { ...posted, markets: { ...posted.markets, [marketId]: { ...posted.markets[marketId], closeDeclared: true as const } } };
    const { world: after } = endDay(closing);
    expect(after.markets[marketId]).toBeUndefined();
    expect([...player(after).creatures!, ...(player(after).kennel?.creatures ?? [])].filter((c) => c.level === 9)).toHaveLength(1);
    expect(checkWorld(after)).toEqual([]);
  }, 60_000);

  it('and a guard on duty comes home when its business is sold', () => {
    const { world, marketId } = setUp([beast(5), beast(9)], null);
    const posted = stationGuard(world, marketId, { from: 'party', index: 1 }).world;
    const buyer = Object.keys(posted.people).find((id) => !isPlayer(id) && posted.people[id].role === 'unemployed')!;
    const records = { people: { ...posted.people }, markets: { ...posted.markets }, gangs: { ...posted.gangs }, officers: { ...posted.officers }, councils: { ...posted.councils } };
    handOverBusiness(records, marketId, buyer, 0, posted.day);
    expect(records.markets[marketId].guard).toBeUndefined();
    expect(records.people[PLAYER_ID].creatures).toContainEqual(beast(9));
  });
});

describe('on a night of a gang war', () => {
  it('a business is spared if its guard beats them, and wrecked and robbed of its guard if not', () => {
    const { world } = setUp([beast(5)], null);
    const [a, b] = Object.keys(world.gangs).sort();
    const armed = (level: number): WorldState => {
      const people = { ...world.people };
      for (const id of [...world.gangs[a].memberIds, ...world.gangs[b].memberIds]) people[id] = { ...people[id], creatures: [beast(4)] };
      const declared = declareWar({ ...world, day: 100, people }, a, b).world;
      const war = warsOf(declared)[0];
      // Every business in the town is the player's, and guarded.
      const markets = Object.fromEntries(Object.entries(declared.markets).map(([id, m]) => [id, townOfBuilding(m.buildingId) === war.townId ? { ...m, ownerId: PLAYER_ID, guard: beast(level) } : m]));
      return { ...declared, day: war.startsDay + 1, markets };
    };
    const strong = runWars(armed(80));
    expect(strong.events.filter((e) => e.type === 'guard-fight' && e.atWar).length).toBeGreaterThan(0);
    expect(strong.events.flatMap((e) => (e.type === 'gang-war' ? (e.wrecked ?? []) : [])).filter((id) => strong.world.markets[id].kind !== 'builder')).toEqual([]);
    const weak = runWars(armed(1));
    const wrecked = weak.events.flatMap((e) => (e.type === 'gang-war' ? (e.wrecked ?? []) : []));
    expect(wrecked.length).toBeGreaterThan(0);
    expect(stolenGuards(weak.world).length).toBe(weak.events.filter((e) => e.type === 'guard-fight' && e.winner === 'gang').length);
    for (const id of wrecked) expect(weak.world.markets[id].guard).toBeUndefined();
  });
});
