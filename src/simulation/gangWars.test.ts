/** Gang wars, alliances and the player's part in them (gangWars.ts, playerWar.ts, warMenu.ts). */
import { beforeAll, describe, expect, it } from 'vitest';
import { createCreature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { gangMenu, gangPage, readOrdersChoice } from '../npc/gangPage';
import { cantFight, helpMenu, targetsMenu, warMenu } from '../npc/warMenu';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { passOnCreatures } from './creatureOwnership';
import type { GangState } from './gangSimulation';
import { declareWar, endWar, gangStrength, nightChance, payOff, possibleAllies, prizeOf, runWars, sideChance, WAR_RULES, warChance, warsOf, withWar, wouldJoin, type GangWar } from './gangWars';
import { checkWorld, totalMoney } from './healthChecks';
import { nearestTowns } from './migrationSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { askForHelp, buyOff, buyOffPrice, concernsPlayer, endWarFight, joinable, payToBeSpared, playerDeclares, playerJoins, playersTargets, playersWar, threatenedBy, warFoes } from './playerWar';
import { changePair } from './relationships';
import { createWorldState, describeWorldEvent, endDay, type GangWarEvent, type WorldState } from './world';

const DAY = 100;
/** Three gangs of three in three neighbouring towns: `red` is poor, `blue` rich, `green` a friend nearby. */
let base: WorldState;
let ids: Record<'red' | 'blue' | 'green', string[]>;
let town: string;

beforeAll(() => {
  const world = withPlayer(createWorldState(3));
  const counts = (t: string) => Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === t).length;
  const towns = [...world.towns].sort((a, b) => counts(b) - counts(a) || a.localeCompare(b));
  town = towns[0];
  const near = nearestTowns(town, world.towns);
  const members = Object.keys(world.people).filter((id) => !isPlayer(id) && world.people[id].role === 'unemployed' && !Object.values(world.markets).some((m) => m.ownerId === id)).sort();
  const pool = members.length >= 9 ? members : Object.keys(world.people).filter((id) => !isPlayer(id) && ['unemployed', 'worker', 'gang-member'].includes(world.people[id].role)).sort();
  ids = { red: pool.slice(0, 3), blue: pool.slice(3, 6), green: pool.slice(6, 9) };
  const people = { ...world.people };
  const all = Object.values(ids).flat();
  const markets = Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, { ...m, workers: m.workers.filter((w) => !all.includes(w.personId)) }]));
  const councils = Object.fromEntries(Object.entries(world.councils).map(([id, c]) => [id, { ...c, staff: c.staff.filter((w) => !all.includes(w.personId)) }]));
  const gang = (id: keyof typeof ids, home: string, share: number): GangState => {
    for (const m of ids[id]) people[m] = { ...people[m], role: 'gang-member', townId: home, homeId: null, homeless: true, bank: 100, creatures: [], traits: { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 } };
    return { id, name: `the ${id}s`, bank: 100, memberIds: ids[id], homeId: null, lastProvided: Object.fromEntries(ids[id].map((m) => [m, DAY])), rackets: {}, leaderId: ids[id][0], leaderMood: 0, recentShare: share };
  };
  const gangs = { red: gang('red', near[0], 2), blue: gang('blue', town, 30), green: gang('green', near[1], 5) };
  const shops = Object.keys(markets).filter((m) => townOfBuilding(markets[m].buildingId) === town).sort();
  const racket = (demand: number) => ({ demand, nextCollectionDay: DAY + 3, strikes: 2, timesPunished: 0, incomeSeen: 0 });
  base = { ...world, day: DAY, people, markets, councils, gangs: { ...gangs, blue: { ...gangs.blue, rackets: Object.fromEntries(shops.slice(0, 4).map((s, i) => [s, racket(10 + i)])), clients: {} } } };
});

const declared = (world = base) => declareWar(world, 'red', 'blue').world;
const warOf = (world: WorldState): GangWar => warsOf(world)[0];
const armed = (world: WorldState, id: string, species = 'rhino'): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], creatures: [...(world.people[id].creatures ?? []), createCreature(getSpecies(species))] } } });
/** Puts the player in a gang, as its boss if asked. */
const withMe = (world: WorldState, gangId: string, boss: boolean): WorldState => ({
  ...world,
  people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], role: 'gang-member', bank: 500 } },
  gangs: { ...world.gangs, [gangId]: { ...world.gangs[gangId], memberIds: [...world.gangs[gangId].memberIds, PLAYER_ID], ...(boss ? { leaderId: PLAYER_ID } : {}), lastProvided: { ...world.gangs[gangId].lastProvided, [PLAYER_ID]: DAY } } },
});
const named = (id: string) => (id === PLAYER_ID ? 'you' : id);
/** The wars' part of a night, on `day`. */
const night = (world: WorldState, day: number) => runWars({ ...world, day: day + 1 });

describe('the odds', () => {
  it('favour the stronger, more so over a whole war', () => {
    expect(nightChance(10, 10)).toBe(0.5);
    expect(warChance(0.5)).toBeCloseTo(0.5);
    expect(warChance(0.7)).toBeGreaterThan(0.7);
    expect(warChance(0.5, 1, 3)).toBeGreaterThan(0.8);
    expect(gangStrength(armed(base, ids.red[0]), base.gangs.red)).toBeGreaterThan(gangStrength(base, base.gangs.red));
  });
});

describe('alliances', () => {
  it('come from other towns, for a share worth the risk, unless the bosses hate each other', () => {
    const world = declared();
    const war = warOf(world);
    expect(possibleAllies(world, war).map((g) => g.id)).toContain('green');
    expect(possibleAllies(world, war).map((g) => g.id)).not.toContain('red');
    expect(wouldJoin(world, war, 'attack', world.gangs.green, 25)).toBe(true);
    expect(wouldJoin(world, war, 'attack', world.gangs.green, 1)).toBe(false);
    const hated = { ...world, relationships: changePair(world.relationships ?? {}, ids.green[0], ids.red[0], -60) };
    expect(wouldJoin(hated, war, 'attack', hated.gangs.green, 40)).toBe(false);
    expect(sideChance(world, war, 'attack', [world.gangs.green])).toBeGreaterThan(sideChance(world, war, 'attack'));
  });

  it('are begged for by the side that is losing, for a bigger share', () => {
    // Red is far stronger, so blue loses the first night; green can tip it back.
    let world = declared();
    const war = warOf(world);
    world = withWar(world, { ...war, startsDay: DAY, score: { attack: 1, defend: 0 } });
    // (The defenders' prize is what red's turf is worth: make it worth having.)
    world = { ...world, gangs: { ...world.gangs, red: { ...world.gangs.red, recentShare: 40 } } };
    let joined: GangWarEvent | undefined;
    for (let d = DAY; d < DAY + 30 && !joined; d++) {
      joined = night(world, d).events.find((e): e is GangWarEvent => e.type === 'gang-war' && e.act === 'joined');
    }
    expect(joined).toMatchObject({ side: 'defend', percent: WAR_RULES.desperateSharePercent });
  });
});

describe('a war', () => {
  it('is only fought after the warning, and wrecks the town but never the builders', () => {
    const world = declared();
    expect(night(world, DAY + 1).events).toEqual([]);
    const fought = night(world, DAY + WAR_RULES.warningDays);
    const event = fought.events.find((e): e is GangWarEvent => e.type === 'gang-war' && e.act === 'night')!;
    expect(event.wrecked!.length).toBeGreaterThanOrEqual(WAR_RULES.leastWrecksANight);
    for (const id of event.wrecked!) {
      expect(fought.world.markets[id]).toMatchObject({ wrecked: true, stock: 0 });
      expect(fought.world.markets[id].kind).not.toBe('builder');
      expect(townOfBuilding(fought.world.markets[id].buildingId)).toBe(town);
    }
    expect(totalMoney(fought.world)).toBe(totalMoney(world));
    expect(checkWorld(fought.world)).toEqual(checkWorld(world));
  });

  it('ends by itself, and the days after it are sound', () => {
    let world = declared();
    const before = checkWorld(world);
    const acts: string[] = [];
    for (let i = 0; i < 15; i++) {
      const ended = endDay(world);
      world = ended.world;
      acts.push(...ended.events.filter((e): e is GangWarEvent => e.type === 'gang-war').map((e) => e.act));
      expect(checkWorld(world).filter((p) => !before.includes(p))).toEqual([]);
    }
    expect(acts.filter((a) => a === 'night').length).toBeGreaterThanOrEqual(WAR_RULES.nightsToWin);
    expect(acts).toContain('won');
    // (Another gang may have started its own by now.)
    expect(world.wars?.['red-vs-blue']).toBeUndefined();
  });

  it('is called off if a gang falls apart, or the attacker is paid', () => {
    const world = declared();
    const { red: _gone, ...gangs } = world.gangs;
    expect(night({ ...world, gangs }, DAY + 1).events).toMatchObject([{ act: 'called-off' }]);
    const paid = payOff(world, warOf(world), ids.blue[0], 60);
    expect(paid.world.wars).toBeUndefined();
    expect(paid.world.gangs.red.bank).toBe(160);
    expect(paid.world.people[ids.blue[0]].bank).toBe(40);
    expect(totalMoney(paid.world)).toBe(totalMoney(world));
  });
});

describe('losing one', () => {
  it("kills the boss and forces the rest into the winning gang, broke: half their money to its boss, half to the crew", () => {
    let world = declared();
    const [blueBoss, ...blueRest] = ids.blue;
    const [redBoss, ...redRest] = ids.red;
    // Give the losing boss a shop, and a member savings at the bank.
    const shop = Object.values(world.markets).find((m) => m.kind === 'shop' && !Object.values(ids).flat().includes(m.ownerId))!;
    world = { ...world, markets: { ...world.markets, [shop.id]: { ...shop, ownerId: blueBoss } } };
    const before = totalMoney(world);
    const kitty = world.gangs.red.bank + world.gangs.blue.bank;
    const { world: after, events } = endWar(world, warOf(world), 'attack');
    expect(after.gangs.blue).toBeUndefined();
    expect(after.people[blueBoss]).toBeUndefined();
    expect(after.markets[shop.id].ownerId).toBe(redBoss);
    expect([...after.gangs.red.memberIds].sort()).toEqual([...ids.red, ...blueRest].sort());
    for (const id of blueRest) expect(savingsOf(after, id)).toBe(0);
    // Each of the two losers gave up 100: 50 to the boss, 25 to each of the crew. The dead boss's 100 went to the boss too.
    for (const id of redRest) expect(savingsOf(after, id)).toBe(100 + 2 * 25);
    expect(savingsOf(after, redBoss)).toBe(100 + 2 * 50 + 100);
    expect(after.gangs.red.bank).toBe(kitty);
    expect(totalMoney(after)).toBe(before);
    expect(events[0]).toMatchObject({ act: 'won', loserBossId: blueBoss, joined: 2, coins: 200 });
    expect(after.gangs.red.lastWarDay).toBe(DAY);
    expect(after.wars).toBeUndefined();
  });

  it('hands the turf to the winners, and their share to allies', () => {
    let world = declared();
    world = withWar(world, { ...warOf(world), allies: { attack: [{ gangId: 'green', percent: 25 }], defend: [] } });
    const { world: after } = endWar(world, warOf(world), 'attack');
    expect(Object.keys(after.gangs.green.rackets)).toHaveLength(1);
    expect(Object.keys(after.gangs.red.rackets)).toHaveLength(3);
    expect(Object.values(after.gangs.red.rackets).every((r) => r.strikes === 0)).toBe(true);
  });

  it('robs and throws out a player who was the boss, and drags along one who was not', () => {
    const boss = endWar(declared(withMe(base, 'blue', true)), warOf(declared(withMe(base, 'blue', true))), 'attack').world;
    expect(boss.people[PLAYER_ID]).toMatchObject({ bank: 0, role: 'unemployed' });
    expect(Object.values(boss.gangs).some((g) => g.memberIds.includes(PLAYER_ID))).toBe(false);
    expect(boss.gangs.red.memberIds).toEqual(expect.arrayContaining(ids.blue));
    const member = endWar(declared(withMe(base, 'blue', false)), warOf(declared(withMe(base, 'blue', false))), 'attack').world;
    expect(member.gangs.red.memberIds).toContain(PLAYER_ID);
    expect(member.people[PLAYER_ID]).toMatchObject({ bank: 0, role: 'gang-member' });
  });
});

describe('the player', () => {
  it('as a boss declares war, and finds allies', () => {
    const world = withMe(base, 'red', true);
    expect(playersTargets(world).map((g) => g.id)).toContain('blue');
    const declaredWar = playerDeclares(world, 'blue');
    expect(playersWar(declaredWar.world)).toMatchObject({ side: 'attack', isBoss: true });
    expect(playersTargets(declaredWar.world)).toEqual([]);
    const asked = askForHelp(declaredWar.world, 'green');
    expect(asked.event).toMatchObject({ act: 'joined', allyId: 'green', percent: WAR_RULES.sharePercent });
    expect(checkWorld(asked.world)).toEqual(checkWorld(world));
  });

  it('under attack buys them off, but only before it starts', () => {
    const world = declared(withMe(base, 'blue', true));
    const price = buyOffPrice(world)!;
    expect(price).toBeGreaterThanOrEqual(WAR_RULES.leastTribute);
    const paid = buyOff({ ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: price } } });
    expect(paid.world.wars).toBeUndefined();
    expect(paid.world.people[PLAYER_ID].bank).toBe(0);
    expect(buyOffPrice({ ...world, day: DAY + WAR_RULES.warningDays })).toBeNull();
  });

  it("joins somebody else's war for a share", () => {
    const world = declared(withMe(base, 'green', true));
    const war = joinable(world)[0];
    const joined = playerJoins(world, war.id, 'defend');
    expect(playersWar(joined.world)).toMatchObject({ side: 'defend' });
    expect(joinable(joined.world)).toEqual([]);
  });

  it('fights for their side, and the creatures they beat stay beaten', () => {
    const world = armed(declared(withMe(base, 'blue', false)), ids.red[1]);
    const war = warOf(world);
    const foes = warFoes(world, war);
    expect(foes).toHaveLength(1);
    const after = endWarFight(world, war.id, true, foes, foes.map((f) => ({ ...f.creature, health: 0 })));
    expect(warOf(after)).toMatchObject({ playerWon: 'defend', playerFought: DAY });
    expect(after.people[ids.red[1]].creatures![0].health).toBe(0);
    expect(cantFight(after, warOf(after), town, true)).toContain('fought today');
    expect(cantFight(world, war, 'elsewhere', true)).toContain('Go there first');
    expect(cantFight(world, war, town, false)).toContain('Heal');
  });

  it('as an owner pays or fights to be left alone, and otherwise is not', () => {
    const shop = Object.values(base.markets).find((m) => townOfBuilding(m.buildingId) === town && m.kind === 'shop')!;
    // Only the player's shop is left standing to be wrecked.
    const markets = Object.fromEntries(Object.entries(base.markets).map(([id, m]) => [id, id === shop.id ? { ...m, ownerId: PLAYER_ID } : townOfBuilding(m.buildingId) === town ? { ...m, wrecked: true } : m]));
    const world = declared({ ...base, markets, people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], bank: 5000 } } });
    expect(threatenedBy(world)).toMatchObject([{ marketIds: [shop.id] }]);
    expect(concernsPlayer(world, world.events.at(-1) as GangWarEvent)).toBe(true);
    const paid = payToBeSpared(world, warOf(world).id);
    expect(paid.paid).toBeGreaterThan(0);
    expect(totalMoney(paid.world)).toBe(totalMoney(world));
    expect(threatenedBy(paid.world)).toEqual([]);
    expect(warOf(endWarFight(world, warOf(world).id, true)).spared).toBe(true);
    expect(warOf(endWarFight(world, warOf(world).id, false)).spared).toBeUndefined();
    const hit = (w: WorldState) => night(withWar(w, { ...warOf(w), startsDay: DAY }), DAY).world.markets[shop.id].wrecked;
    expect(hit(paid.world)).toBe(false);
    expect(hit(world)).toBe(true);
    // The menu is there for someone in no gang.
    expect(gangMenu(world)!.choices.map((c) => c.label).some((l) => l.startsWith('Pay '))).toBe(true);
  });
});

describe('the menus, the news and the save', () => {
  it('read their own choices, and the page lists the wars', () => {
    const world = withMe(base, 'red', true);
    const attack = readOrdersChoice(targetsMenu(world).choices[0].id);
    expect(attack).toMatchObject({ kind: 'war', choice: { act: 'attack' } });
    const at = playerDeclares(world, 'blue').world;
    expect(warMenu(at).choices.map((c) => c.id)).toContain('orders:war:help');
    expect(readOrdersChoice(helpMenu(at).choices[0].id)).toMatchObject({ kind: 'war', choice: { act: 'ask' } });
    expect(gangPage(at, null).sections[0]).toMatchObject({ title: 'Gang wars' });
    expect(prizeOf(world.gangs.blue)).toBeGreaterThan(0);
  });

  it('survive a save, news and all', () => {
    let world = declared(withMe(base, 'blue', true));
    world = withWar(world, { ...warOf(world), allies: { attack: [{ gangId: 'green', percent: 40 }], defend: [] }, score: { attack: 2, defend: 1 }, begged: ['defend'], spared: true, playerFought: DAY, playerWon: 'defend' });
    const over = endWar(world, warOf(world), 'defend');
    const nights = night(withWar(world, { ...warOf(world), startsDay: DAY }), DAY);
    const events = [...nights.events.filter((e) => e.type === 'gang-war'), ...over.events];
    for (const e of [...events, ...world.events.filter((x) => x.type === 'gang-war')]) expect(describeWorldEvent(e, named)).toMatch(/\.$/);
    const full = { ...world, gangs: { ...world.gangs, red: { ...world.gangs.red, lastWarDay: 7 } }, events: [...world.events, ...events] };
    const result = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-24', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: full })));
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.wars).toEqual(full.wars);
    expect(result.save.world.gangs.red.lastWarDay).toBe(7);
    expect(result.save.world.events.slice(-events.length)).toEqual(events);
  });
});

describe('a dead member\'s creatures', () => {
  it('go to an heir only as far as they can carry 6, player or not', () => {
    const six = Array.from({ length: 6 }, () => createCreature(getSpecies('rhino')));
    const [dead, heir] = ids.red;
    const people = { ...base.people, [dead]: { ...base.people[dead], creatures: six }, [heir]: { ...base.people[heir], creatures: six.slice(0, 4) } };
    expect(passOnCreatures(people, people[dead], [heir]).people[heir].creatures).toHaveLength(6);
  });
});

describe('the black market', () => {
  const selling = (coins: Partial<Record<'red' | 'blue', number>>, share = 20): WorldState => ({
    ...base,
    gangs: { ...base.gangs, red: { ...base.gangs.red, recentShare: share, trade: { [town]: coins.red ?? 0 } }, blue: { ...base.gangs.blue, trade: { [town]: coins.blue ?? 0 } } },
  });
  const armedReds = (world: WorldState) => ids.red.reduce((w, id) => armed(armed(w, id), id), world);
  /** Whether red goes for blue within ten years of looking. */
  const attacks = (world: WorldState) => {
    for (let d = 1; d < 3650 / WAR_RULES.lookEveryDays; d++) {
      const day = DAY - (DAY % WAR_RULES.lookEveryDays) + d * WAR_RULES.lookEveryDays;
      if (night(world, day - 1).events.concat(night(world, day).events).some((e) => e.type === 'gang-war' && e.act === 'declared' && e.attackerId === 'red')) return true;
    }
    return false;
  };

  it('makes a well-off gang fight for better customers, and only for those', () => {
    expect(attacks(armedReds(selling({ red: 20, blue: 400 })))).toBe(true);
    expect(attacks(armedReds(selling({ red: 300, blue: 320 })))).toBe(false);
  });

  it("leaves the loser's stash to the winner", () => {
    const world = { ...declared(), gangs: { ...declared().gangs, blue: { ...base.gangs.blue, stash: { 'glow-serum': 2, 'easy-street': 1 } }, red: { ...base.gangs.red, stash: { 'glow-serum': 1 } } } };
    expect(endWar(world, warOf(world), 'attack').world.gangs.red.stash).toEqual({ 'glow-serum': 3, 'easy-street': 1 });
  });

  it('is on the gang page and in the save, and older saves lose what creature stores had on their shelves', () => {
    const world = selling({ blue: 120 });
    const stocked: WorldState = { ...world, gangs: { ...world.gangs, blue: { ...world.gangs.blue, stash: { 'glow-serum': 2 } } } };
    const lines = gangPage(stocked, null).sections.flatMap((s) => s.lines);
    expect(lines).toContain('Stash: 2 Glow Serum');
    expect(lines.some((l) => l.startsWith('Sells about 120 coins of it a day'))).toBe(true);
    const save = (version: number, w: unknown) => parseSave(JSON.parse(JSON.stringify({ version, savedAt: '2026-12-31', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: w })));
    const kept = save(SAVE_VERSION, stocked);
    if (!kept.ok) throw new Error(kept.error);
    expect(kept.save.world.gangs.blue).toEqual(stocked.gangs.blue);
    const shop = Object.keys(base.markets)[0];
    const old = save(34, { ...base, markets: { ...base.markets, [shop]: { ...base.markets[shop], goods: { 'glow-serum': 1 } } }, events: [{ type: 'black-market-sales', day: 1, marketId: shop, ownerId: 'x', buyerId: 'y', itemId: 'glow-serum', price: 80, quantity: 1 }] });
    if (!old.ok) throw new Error(old.error);
    expect(old.save.world.markets[shop]).not.toHaveProperty('goods');
    expect(old.save.world.events).toEqual([]);
  });
});
