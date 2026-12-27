import { beforeAll, describe, expect, it } from 'vitest';
import { haltChoices, haltLines, inSight, ownedUpLines } from './officerLines';
import { creatureAt } from '../story/hybridBattle.testkit';
import { JUSTICE_RULES, WITNESS_RULES } from '../config/economy';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { afterOfficerFight, bribeChance, bribeFor, caughtDoing, isInPocket, offerBribe, officersTeam, ownUp } from '../simulation/playerPolice';
import { extort, rob, withPlayer, wreckBusinesses } from '../simulation/playerActions';
import { chanceNear, witnessTo } from '../simulation/witness';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from '../simulation/world';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { TILE, type TileId } from '../world/tiles';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';

let world: WorldState;
let officerId: string;
let townId: string;
let victimId: string;
beforeAll(() => {
  world = withPlayer(createWorldState(7));
  officerId = Object.keys(world.officers).sort()[0];
  townId = world.people[officerId].townId;
  victimId = Object.keys(world.people).sort().find((id) => id !== PLAYER_ID && world.people[id].role === 'unemployed' && !world.people[id].creatures?.length)!;
  world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 500 }, [victimId]: { ...world.people[victimId], bank: 80 } } };
});
const withTrait = (w: WorldState, ruthlessness: number): WorldState => ({ ...w, people: { ...w.people, [officerId]: { ...w.people[officerId], traits: { ...w.people[officerId].traits, ruthlessness } } } });

describe('what an officer can see', () => {
  const grid = (rows: string[]): TileId[][] => rows.map((r) => [...r].map((c) => (c === '#' ? TILE.TREE : TILE.GRASS)));
  it('is what is close by with nothing in the way', () => {
    const open = grid(Array.from({ length: 3 }, () => '.'.repeat(20)));
    expect(inSight(open, { x: 0, y: 1 }, { x: WITNESS_RULES.sightTiles, y: 1 })).toBe(true);
    expect(inSight(open, { x: 0, y: 1 }, { x: WITNESS_RULES.sightTiles + 1, y: 1 })).toBe(false);
    expect(inSight(grid(['....', '.##.', '....']), { x: 0, y: 1 }, { x: 3, y: 1 })).toBe(false);
  });

  it('is likelier on their beat and in a small town, and never certain', () => {
    expect(chanceNear(8, { onIt: false, size: 0 })).toBeGreaterThan(chanceNear(80, { onIt: false, size: 0 }));
    expect(chanceNear(20, { onIt: true, size: 5 })).toBeGreaterThan(chanceNear(20, { onIt: false, size: 5 }));
    expect(chanceNear(1, { onIt: true, size: 1 })).toBeLessThan(1);
  });

  it('counts an officer the player can see there, and nobody from another town', () => {
    const at = { marketId: 'anywhere', townId, businesses: 1e6 };
    expect(witnessTo(world, at, 5)).toBeNull();
    expect(witnessTo(world, at, 5, { anywhere: officerId })).toBe(officerId);
    expect(witnessTo(world, { ...at, townId: 'nowhere' }, 5, { anywhere: officerId })).toBeNull();
  });

  it('is forgotten by the next day, and kept in a save until then', () => {
    const seen = { ...world, seenToday: { shop: officerId } };
    const loaded = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-27T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world: seen })));
    if (!loaded.ok) throw new Error(loaded.error);
    expect(loaded.save.world.seenToday).toEqual(seen.seenToday);
    expect(endDay(seen).world.seenToday).toBeUndefined();
  });
});

describe('an officer catching the player', () => {
  it('gives back what was taken, fines them, and makes no money', () => {
    const robbed = rob(world, victimId);
    const caught = caughtDoing(robbed.events, officerId, townId)!;
    expect(caught.loot).toEqual([{ victimId, coins: 80 }]);
    const done = ownUp(robbed.world, caught);
    expect(done).toMatchObject({ returned: 80, fine: WITNESS_RULES.fines.robbed });
    expect(done.world.people[victimId].bank).toBe(80);
    expect(done.world.people[PLAYER_ID].bank).toBe(500 - WITNESS_RULES.fines.robbed);
    expect(done.world.people[PLAYER_ID].notoriety).toBeGreaterThanOrEqual(JUSTICE_RULES.notorietyForArrest);
    expect(totalMoney(done.world)).toBe(totalMoney(world));
    expect(checkWorld(done.world)).toEqual(checkWorld(world));
    expect(describeWorldEvent(done.world.events.at(-1)!, () => 'Officer Hale')).toBe('Officer Hale caught you in the act, and fined you 200 coins.');
    expect(ownedUpLines(80, 45)).toContain('You handed back 80 coins and paid a 45-coin fine.');
  });

  it('takes only what a poor player has, and fines for every business wrecked', () => {
    const poor = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 10 } } };
    const ids = Object.keys(world.markets).sort().slice(0, 3);
    const wrecked = wreckBusinesses(poor, ids);
    const caught = caughtDoing(wrecked.events, officerId, townId)!;
    expect(caught).toMatchObject({ crimes: 3, act: 'wrecked', loot: [] });
    expect(ownUp(wrecked.world, caught).fine).toBe(10);
    expect(ownUp({ ...wrecked.world, people: { ...wrecked.world.people, [PLAYER_ID]: { ...wrecked.world.people[PLAYER_ID], bank: 2000 } } }, caught).fine).toBe(3 * WITNESS_RULES.fines.wrecked);
    for (const line of haltLines(wrecked.world, caught)) expect(line).toMatch(/\S/);
    expect(haltChoices(wrecked.world, caught, true).map((c) => c.id)).toEqual(['police:pay', 'police:fight']);
  });

  it('lets bent officers be paid off, and hardly ever honest ones', () => {
    expect(bribeChance(0.8)).toBeGreaterThan(0.8);
    expect(bribeChance(0.15)).toBeLessThan(0.05);
    const shop = Object.values(world.markets).find((m) => m.ownerId !== PLAYER_ID && extort(world, m.id).outcome.done)!;
    const leaned = extort(world, shop.id);
    const caught = caughtDoing(leaned.events, officerId, townId)!;
    let taken = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const bent = withTrait({ ...leaned.world, rngSeed: seed * 7919 }, 1);
      const offer = offerBribe(bent, caught);
      expect(totalMoney(offer.world)).toBe(totalMoney(bent));
      if (!offer.taken) continue;
      taken++;
      expect(offer.world.people[officerId].bank).toBe(bent.people[officerId].bank + bribeFor(caught));
    }
    expect(taken).toBeGreaterThan(20);
    expect(offerBribe(withTrait(leaned.world, 0), caught).taken).toBe(false);
  });

  it('fights with their own creatures or the police dog, and leaves when beaten', () => {
    const party = [creatureAt('terragator', 40)];
    const caught = { officerId, townId, crimes: 1, act: 'robbed' as const, loot: [] };
    const bare = { ...world, people: { ...world.people, [officerId]: { ...world.people[officerId], creatures: [] } } };
    expect(officersTeam(bare, officerId, party)).toMatchObject([{ index: -1, creature: { speciesId: 'mastowolf', level: 34 } }]);
    const armed = { ...world, people: { ...world.people, [officerId]: { ...world.people[officerId], creatures: [{ ...creatureAt('aquacrab', 12), health: 0 }, creatureAt('terragator', 20)] } } };
    const team = officersTeam(armed, officerId, party);
    expect(team).toMatchObject([{ index: 1, creature: { speciesId: 'terragator' } }]);
    const after = afterOfficerFight(armed, caught, true, team, [{ ...team[0].creature, health: 0 }]);
    expect(after.people[officerId].creatures![1].health).toBe(0);
    expect(after.people[PLAYER_ID].notoriety).toBe(world.people[PLAYER_ID].notoriety + WITNESS_RULES.notorietyForFighting);
  });

  it('is not interested in innocent things, or in anyone whose gang pays them', () => {
    expect(caughtDoing([], officerId, townId)).toBeNull();
    expect(isInPocket(world, officerId)).toBe(false);
    const gang = Object.values(world.gangs)[0];
    const paid = {
      ...world,
      gangs: { ...world.gangs, [gang.id]: { ...gang, memberIds: [...gang.memberIds, PLAYER_ID] } },
      officers: { ...world.officers, [officerId]: { ...world.officers[officerId], beats: { x: { ...Object.values(world.officers[officerId].beats)[0], bribe: { payerId: gang.id } } as never } } },
    };
    expect(isInPocket(paid, officerId)).toBe(true);
  });
});
