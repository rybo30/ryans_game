import { describe, expect, it } from 'vitest';
import { buildingById, buildingsIn, TOWNS, WORLD_MAP } from '../world/worldMap';
import { createFoodMarket } from '../simulation/foodMarketSimulation';
import { parseAsciiMap } from '../world/tiles';
import { endDay, withEveryTown, type WorldEvent, type WorldState } from '../simulation/world';
import { checkWorld } from '../simulation/healthChecks';
import { POLITICS_RULES } from '../simulation/politicsSimulation';
import { createStartingPeople, JOB_SEEKERS, TIN_STREET_CREW_MEMBERS } from '../simulation/people';
import { hire, WORK_RULES } from '../simulation/workSimulation';
import { JUSTICE_RULES } from '../simulation/justiceSimulation';
import { PLAYER_ID } from '../simulation/people';
import { MIGRATED_WORLD_SEED, parseSave, SAVE_VERSION, savedGrid, type SaveData } from './saveData';
import { BROKEN_SAVE_KEY, deleteSave, loadGame, SAVE_KEY, saveGame, type KeyValueStore } from './storage';
import { TUTORIAL_TOWNS, tutorialWorld } from '../simulation/tutorialWorld';

/** Only the entries (officers, politicians) of people in the tutorial towns: an upgraded old save also gains the rest of the board. */
function inTutorialTowns<T>(world: WorldState, record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([id]) => TUTORIAL_TOWNS.includes(world.people[id]?.townId)));
}

/** Where the first event of this type sits in a save's history. */
function eventIndex(save: Record<string, any>, type: string): number {
  return save.world.events.findIndex((e: { type: string }) => e.type === type);
}

let sample: WorldState | null = null;

/**
 * The first world (by seed), stopped within its first 24 days, whose news
 * has a market day, a protection visit, a police offer and visit, a buyout
 * offer for Marta (which she turned down: she still runs her shop) and a
 * job change, with Pike watching Marta's shop and a worker there. Found
 * once and reused.
 */
function sampleWorld(): WorldState {
  if (sample) return structuredClone(sample);
  // (Elections start on day 50, so the sample's own history has none: withElectionNews adds them.)
  // (2026-12-10: since gangs take only 10% of earnings, Officer Pike rarely needs to visit Marta's shop in the first
  // weeks, so a police visit is added by hand below when the world has none.)
  const wanted = ['market-day', 'protection', 'police-offer', 'buyout-offer', 'job'];
  // (2026-12-08: a buyout of Marta's shop is rare now, so the search runs longer; seed 136 on day 37 qualifies.)
  for (let seed = 1; seed <= 300; seed++) {
    let world = tutorialWorld(seed);
    for (let day = 1; day <= 60; day++) {
      world = endDay(world).world;
      const types = new Set(world.events.map((e) => e.type));
      const ready =
        wanted.every((t) => types.has(t as WorldEvent['type'])) &&
        world.events.some((e) => e.type === 'buyout-offer' && e.marketId === 'marta-shop') &&
        world.officers['officer-pike'].beats['marta-shop'] &&
        world.markets['marta-shop']?.ownerId === 'marta' &&
        // (The Tin Street Crew may have broken up in some worlds; the gang news below needs it. 2026-12-10.)
        world.gangs['tin-street-crew'] !== undefined;
      if (ready) {
        sample = withMartaWorker(withPoliceVisit(world));
        return structuredClone(sample);
      }
    }
  }
  throw new Error('No world in the first 300 seeds makes a good sample save');
}

/**
 * Gives Marta's shop a worker, if it has none (2026-12-07): shops hire only when
 * customers are turned away, so the search can't rely on one. Takes an
 * unemployed person from her town.
 */
function withMartaWorker(world: WorldState): WorldState {
  const shop = world.markets['marta-shop'];
  if (shop.workers.length > 0) return world;
  const town = world.people['marta'].townId;
  const unemployed = Object.keys(world.people).sort().filter((p) => p !== 'marta' && world.people[p].role === 'unemployed');
  const id = unemployed.find((p) => world.people[p].townId === town) ?? unemployed[0];
  if (id) {
    const hired = hire(shop, id, WORK_RULES.minimumWage, world.day);
    return { ...world, markets: { ...world.markets, 'marta-shop': hired }, people: { ...world.people, [id]: { ...world.people[id], role: 'worker' } } };
  }
  // (2026-12-10: with the chain engine nearly everyone has a job, so a worker moves over from another business.)
  const from = Object.values(world.markets).sort((a, b) => a.id.localeCompare(b.id)).find((m) => m.id !== 'marta-shop' && m.workers.length > 0);
  if (!from) throw new Error('Nobody to give the shop a worker');
  const worker = from.workers[from.workers.length - 1];
  const hired = hire(shop, worker.personId, WORK_RULES.minimumWage, world.day);
  return { ...world, markets: { ...world.markets, [from.id]: { ...from, workers: from.workers.slice(0, -1) }, 'marta-shop': hired } };
}

/** Adds a police visit to Marta's shop to the history, if the world has none: Pike sends the crew away. */
function withPoliceVisit(world: WorldState): WorldState {
  if (world.events.some((e) => e.type === 'police-visit')) return world;
  const crew = world.gangs['tin-street-crew'];
  const visit = {
    type: 'police-visit' as const,
    day: world.day - 1,
    officerId: 'officer-pike',
    officerName: 'Officer Pike',
    gangId: crew.id,
    gangName: crew.name,
    marketId: 'marta-shop',
    ownerId: 'marta',
    fee: 40,
    lookedAway: false,
    gangReaction: null,
    bribe: 0,
    trust: 0.6,
    collectorIds: crew.memberIds.slice(0, 2),
  };
  return { ...world, events: [...world.events, visit] };
}

/** Adds an election in Crestview, where a gang member and an officer win seats and leave their posts. */
function withElectionNews(world: WorldState): WorldState {
  const day = world.day - 1;
  const electionDay = { type: 'election-day' as const, day, marketId: null, ownerId: null, townId: 'crestview', electors: 40 };
  const election = {
    type: 'council-election' as const,
    day,
    marketId: null,
    ownerId: null,
    townId: 'crestview',
    electors: 40,
    candidates: ['marta', 'officer-hale'],
    winners: ['marta', 'officer-hale'],
    mayor: 'marta',
    unseated: [],
    leftGangs: [],
    leftForce: ['officer-hale'],
    supervisor: { gangId: 'tin-street-crew', candidateId: 'marta', amount: 30 },
    lostFights: 2,
  };
  return { ...world, events: [...world.events, electionDay, election] };
}

/** Adds a new gang forming, someone joining it, and it claiming a shop. */
function withGangNews(world: WorldState): WorldState {
  const day = world.day - 1;
  // Three people still in town who aren't in the starting cast's key roles.
  const recruits = Object.keys(world.people)
    .filter((id) => !['marta', 'officer-pike', 'officer-hale', 'councillor-voss'].includes(id))
    .filter((id) => !world.gangs['tin-street-crew'].memberIds.includes(id) && world.people[id].role !== 'shop-owner')
    .slice(0, 3);
  const people = { ...world.people };
  for (const id of recruits) people[id] = { ...people[id], role: 'gang-member', homeId: 'tin-street/building-25-16', homeless: false };
  const gang = {
    id: 'ash-lane-mob',
    name: 'the Ash Lane Mob',
    bank: 0,
    memberIds: recruits,
    homeId: 'tin-street/building-25-16',
    lastProvided: Object.fromEntries(recruits.map((id) => [id, day])),
    rackets: {},
  };
  const shop = Object.values(world.markets).find((m) => m.buildingId.startsWith('crestview/') && m.ownerId !== 'councillor-voss')!;
  const events: WorldEvent[] = [
    { type: 'gang-formed', day, marketId: null, ownerId: recruits[0], gangId: gang.id, gangName: gang.name, memberIds: recruits.slice(0, 2) },
    { type: 'joined-gang', day, marketId: null, ownerId: recruits[2], gangId: gang.id, gangName: gang.name },
    { type: 'shop-claimed', day, marketId: shop.id, ownerId: shop.ownerId, gangId: gang.id, gangName: gang.name },
    {
      type: 'investigation',
      day,
      marketId: shop.id,
      ownerId: shop.ownerId,
      officerId: 'officer-hale',
      officerName: 'Officer Hale',
      gangId: gang.id,
      gangName: gang.name,
      crime: 'robbery',
      arrestedId: recruits[1],
      paidToLookAway: false,
      fine: 60,
      jailed: false,
    },
    { type: 'released', day, marketId: null, ownerId: recruits[2], days: 10 },
    { type: 'shop-closed', day, marketId: 'gone-shop', ownerId: recruits[0], debt: 200 },
    { type: 'shop-opened', day, marketId: shop.id, ownerId: shop.ownerId, cost: 300, formerRole: 'worker' },
    { type: 'arrived', day, marketId: null, ownerId: recruits[0], townId: 'tin-street', reason: 'work' },
    { type: 'moved-away', day, marketId: null, ownerId: 'someone-gone', townId: 'crestview' },
    { type: 'passed-away', day, marketId: null, ownerId: 'someone-old', townId: 'crestview' },
    { type: 'killed', day, marketId: null, ownerId: 'someone-dead', gangId: gang.id, gangName: gang.name },
    { type: 'luxury-sales', day, marketId: shop.id, ownerId: shop.ownerId, price: 140, buyerIds: [recruits[0]], items: ['a gold ring'] },
    { type: 'kicked-out', day, marketId: null, ownerId: recruits[1], gangId: gang.id, gangName: gang.name },
    { type: 'catcher', day, marketId: null, ownerId: recruits[1], townId: 'tin-street', change: 'started' },
    { type: 'left-gang', day, marketId: null, ownerId: recruits[1], gangId: gang.id, gangName: gang.name },
    { type: 'gang-disbanded', day, marketId: null, ownerId: recruits[0], gangId: 'old-gang', gangName: 'the Old Gang', memberIds: [recruits[0]] },
    { type: 'gang-leader', day, marketId: null, ownerId: recruits[0], gangId: gang.id, gangName: gang.name, previousId: null, reason: 'elected' },
    { type: 'police-change', day, marketId: null, ownerId: recruits[0], townId: 'crestview', change: 'joined', rank: 0 },
    { type: 'rent-set', day, marketId: 'marta-shop', buildingId: 'crestview/building-1-1', ownerId: 'marta', byId: 'player', from: 8, to: 10 },
    { type: 'police-pay', day, marketId: null, ownerId: null, townId: 'crestview', payments: [{ personId: recruits[0], amount: 8 }] },
    { type: 'home-bought', day, marketId: null, ownerId: recruits[0], townId: 'tin-street', buildingId: 'tin-street/building-25-16', price: 400 },
    { type: 'home-lost', day, marketId: null, ownerId: recruits[1], townId: 'tin-street', buildingId: 'tin-street/building-25-16', owed: 120 },
    { type: 'council-job', day, marketId: null, ownerId: recruits[2], townId: 'crestview', change: 'hired', wage: 8 },
    { type: 'property-bought', day, marketId: shop.id, ownerId: recruits[0], townId: 'crestview', buildingId: shop.buildingId, price: 7300, ownBusiness: false },
    { type: 'allowance-paid', day, marketId: null, ownerId: null, townId: 'crestview', each: 6, recipientIds: [recruits[0], recruits[1]] },
    { type: 'moved', day, marketId: null, ownerId: recruits[1], fromTownId: 'tin-street', townId: 'crestview', reason: 'work' },
    { type: 'moved', day, marketId: null, ownerId: recruits[1], fromTownId: 'crestview', townId: 'tin-street', reason: 'rent' },
    { type: 'came-of-age', day, marketId: null, ownerId: recruits[2], townId: 'tin-street' },
    { type: 'born', day, marketId: null, ownerId: recruits[2], townId: 'tin-street' },
    { type: 'changed-trade', day, marketId: shop.id, ownerId: shop.ownerId, formerId: 'crestview-shop-99' },
    { type: 'building-started', day, marketId: null, ownerId: recruits[0], townId: 'tin-street', buildingId: 'tin-street/building-26-8/floors-2-3', price: 500 },
    { type: 'business-bought', day, marketId: shop.id, ownerId: shop.ownerId, buyerId: recruits[0], price: 2400, lostHome: false },
  ];
  // (A pit night's betting figures are for the world report, and aren't saved.)
  const kept = world.events.map((e) => {
    if (e.type !== 'pit-night') return e;
    const { bettors: _n, biggestBet: _m, bettorIds: _w, ...night } = e;
    return night;
  });
  return { ...world, people, gangs: { ...world.gangs, [gang.id]: gang }, events: [...kept, ...events] };
}

/**
 * A world as it was before v9: only Tin Street's cast and Marta's shop,
 * with no homes or buildings recorded.
 */
function tinStreetOnly(world: WorldState): WorldState {
  const cast = Object.keys(createStartingPeople());
  const people: Record<string, any> = {};
  for (const id of cast) {
    if (!world.people[id]) continue;
    const { homeId: _h, ...person } = world.people[id];
    people[id] = person;
  }
  const { buildingId: _b, ...marta } = world.markets['marta-shop'];
  const workers = marta.workers.filter((w) => cast.includes(w.personId));
  const events = world.events.filter(
    (e) => e.marketId === 'marta-shop' && (e.type !== 'job' || cast.includes(e.workerId)),
  );
  const crew = world.gangs['tin-street-crew'];
  const gangs = { 'tin-street-crew': { ...crew, memberIds: crew.memberIds.filter((id) => cast.includes(id)) } };
  // (Before v13 nobody ever left, so there's no record of leavers either.)
  // (Nor were there building sites, high-rises or repairs.)
  const { departed: _d, sites: _s, built: _u, repairs: _r, ...rest } = world;
  return { ...rest, people, gangs, markets: { 'marta-shop': { ...marta, workers } as any }, events } as unknown as WorldState;
}

function validSave(): SaveData {
  return {
    version: SAVE_VERSION,
    savedAt: '2026-11-29T12:00:00.000Z',
    mapId: 'test-map',
    map: ['.=_', '#%~'],
    player: { x: 40, y: 72, facing: 'left' },
    playerState: {
      party: [
        { speciesId: 'dragon', level: 5, attack: 5, health: 3 },
        { speciesId: 'rhino', level: 4, attack: 3, health: 0 },
      ],
    },
    npcs: { marta: { timesTalkedTo: 2 } },
    // A world a few weeks in whose history has most kinds of event, plus gang and police
    // news that only happens later in a world.
    world: withElectionNews(withGangNews({ ...sampleWorld(), msIntoDay: 4500 })),
  };
}

/** A fake localStorage. */
class MemoryStore implements KeyValueStore {
  items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

describe('parseSave', () => {
  it('keeps a mortgage, and what shops rent for', () => {
    const save = validSave();
    const [buildingId, owned] = Object.entries(save.world.property)[0];
    const { interest: _added, ...rest } = owned;
    const mortgaged = { ...save, world: { ...save.world, shopRents: { crestview: 120 }, property: { ...save.world.property, [buildingId]: { ...rest, owed: 9000, payment: 3, ratePercent: 7.21 } } } };
    expect(parseSave(JSON.parse(JSON.stringify(mortgaged)))).toEqual({ ok: true, save: mortgaged });
  });

  it('keeps the economy the world was made with, and refuses one it does not know', () => {
    const save = validSave();
    const american = { ...save, world: { ...save.world, economy: 'real-america' as const } };
    expect(parseSave(JSON.parse(JSON.stringify(american)))).toEqual({ ok: true, save: american });
    expect(parseSave(JSON.parse(JSON.stringify({ ...save, world: { ...save.world, economy: 'mars' } }))).ok).toBe(false);
  });

  it('accepts a valid save unchanged', () => {
    expect(parseSave(validSave())).toEqual({ ok: true, save: validSave() });
  });

  it('keeps an uprising under way, and its news', () => {
    const save = structuredClone(validSave());
    save.world.uprising = { comesDay: 9, beaten: 2 };
    save.world.events.push({ type: 'uprising', day: 3, marketId: null, ownerId: 'player', act: 'signed', businesses: 12 });
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, save });
  });

  it('keeps someone in debt, so a world with debts can be saved', () => {
    const save = structuredClone(validSave());
    save.world.people.marta.bank = -40;
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, save });
  });

  it('keeps the President, the player\'s presidential campaign, and the news of the vote', () => {
    const save = structuredClone(validSave());
    save.world.president = { id: 'marta', since: 75, taxes: { bank: 20 }, raised: 40, kept: 10 };
    save.world.countyFund = 7;
    save.world.resettling = { crestview: { from: 90, people: 25 } };
    save.world.people.marta.look = { skin: 1, hair: 2, shirt: 3, legs: 4, hat: 'cap' };
    save.world.presidentialCampaign = { stands: true, bids: { 'tin-street-crew': 100 }, ads: 250 };
    save.world.playerCampaign = { townId: 'tin-street', stands: true, bid: null, ads: 50 };
    save.world.events = [
      { type: 'toxic-cloud', day: 80, marketId: null, ownerId: 'marta', townIds: ['crestview'], dead: 20, survivors: 2, businesses: 9, buildings: 12 },
      { type: 'special-taxes', day: 80, marketId: null, ownerId: 'marta', taxes: [{ kind: 'bank', percent: 20 }], raised: 40, kept: 10 },
      { type: 'presidential-election', day: 75, marketId: null, ownerId: null, electors: 9, tally: [{ id: 'marta', votes: 9 }], winner: 'marta', previous: null, backings: [{ gangId: 'tin-street-crew', candidateId: 'marta', amount: 50 }], lostFights: 2, ads: [{ candidateId: 'marta', companyId: 'm', coins: 40 }] },
    ];
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, save });
  });

  it('keeps when each kind of business last failed in each town, and refuses a key that is not "<town>|<kind>"', () => {
    const save = structuredClone(validSave());
    save.world.failedLately = { 'tin-street|vet': 40, 'crestview|shop': 12 };
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, save });
    const bad = structuredClone(save) as unknown as { world: { failedLately: Record<string, number> } };
    bad.world.failedLately = { vet: 40 };
    expect(parseSave(bad).ok).toBe(false);
  });

  it('survives a round trip through JSON', () => {
    expect(parseSave(JSON.parse(JSON.stringify(validSave())))).toEqual({ ok: true, save: validSave() });
  });

  it("keeps a council's policies, councillors and mayor, and refuses a policy that isn't one of its options", () => {
    const save = structuredClone(validSave());
    save.world.councils['tin-street'] = { ...save.world.councils['tin-street'], policies: { salesTaxPercent: 2, allowancePerDay: 12, freeHealthcare: true }, councillors: [], mayor: null };
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, save });
    const bad = structuredClone(save);
    bad.world.councils['tin-street'].policies!.salesTaxPercent = 11;
    const read = parseSave(bad);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.save.world.councils['tin-street'].policies!.salesTaxPercent).toBe(5);
  });

  it('keeps the story beside the world, and loads saves from before the story without one', () => {
    const story = { chapter: 3, done: ['shop-wrecked', 'cheap-offer'], choices: { 'town-hall': 'side-with-gang' } };
    const withStory = parseSave(JSON.parse(JSON.stringify({ ...validSave(), story })));
    expect(withStory.ok).toBe(true);
    if (withStory.ok) {
      expect(withStory.save.story).toEqual(story);
      expect(withStory.save.world).not.toHaveProperty('story');
    }
    const before = parseSave(JSON.parse(JSON.stringify(validSave())));
    expect(before.ok).toBe(true);
    if (before.ok) expect(before.save.story).toBeUndefined();
    expect(parseSave({ ...validSave(), story: { chapter: 11, done: [], choices: {} } })).toEqual({ ok: false, error: expect.stringMatching(/story.chapter/) });
  });

  it('keeps a training company, and its guard', () => {
    const save = structuredClone(validSave());
    const shop = Object.values(save.world.markets).find((m) => m.kind === 'shop')!;
    const id = `${shop.buildingId.split('/')[0]}-trainer-1`;
    save.world.markets[id] = { ...shop, id, kind: 'trainer', price: 3, stock: 0, workers: [], guard: { speciesId: 'rhino', level: 20, attack: 20, health: 20, exp: 7 } };
    delete save.world.markets[shop.id];
    for (const gang of Object.values(save.world.gangs)) delete gang.rackets[shop.id];
    for (const officer of Object.values(save.world.officers)) delete officer.beats[shop.id];
    const read = parseSave(JSON.parse(JSON.stringify(save)));
    expect(read.ok ? '' : read.error).toBe('');
    if (read.ok) expect(read.save.world.markets[id]).toEqual(save.world.markets[id]);
  });

  it('keeps scorched ground still growing back, and loads games from before it without any', () => {
    const ground: [number, number, number, number][] = [[12, 40, 0, 5], [13, 40, 3, 5]];
    const read = parseSave(JSON.parse(JSON.stringify({ ...validSave(), ground })));
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.save.ground).toEqual(ground);
    const before = parseSave(JSON.parse(JSON.stringify(validSave())));
    if (before.ok) expect(before.save.ground).toBeUndefined();
    expect(parseSave({ ...validSave(), ground: [[1, 2, 3]] })).toEqual({ ok: false, error: expect.stringMatching(/ground\[0\]/) });
    expect(parseSave({ ...validSave(), ground: [[1, 2, 99, 4]] })).toEqual({ ok: false, error: expect.stringMatching(/ground\[0\]/) });
  });

  it('keeps the player\'s character, and loads games from before the character screen without one', () => {
    const character = { name: 'Ryan', gender: 'man', look: { skin: 0xf1c27d, hair: 0x1c1a19, shirt: 0x3d6fd9, legs: 0x3e5c8a, hat: 'cap' } };
    const read = parseSave(JSON.parse(JSON.stringify({ ...validSave(), character })));
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.save.character).toEqual(character);
    const before = parseSave(JSON.parse(JSON.stringify(validSave())));
    if (before.ok) expect(before.save.character).toBeUndefined();
    expect(parseSave({ ...validSave(), character: { ...character, gender: 'wizard' } })).toEqual({ ok: false, error: expect.stringMatching(/character.gender/) });
  });

  it('rejects things that are not saves', () => {
    for (const junk of [null, 42, 'hello', [], {}]) expect(parseSave(junk).ok).toBe(false);
  });

  it('rejects saves from a newer version of the game, explaining why', () => {
    const result = parseSave({ ...validSave(), version: SAVE_VERSION + 1 });
    expect(result).toEqual({ ok: false, error: expect.stringMatching(/newer version/) });
  });

  const broken: [string, (s: Record<string, any>) => void][] = [
    ['an unknown creature', (s) => (s.playerState.party[0].speciesId = 'unicorn')],
    ['health above level', (s) => (s.playerState.party[0].health = 99)],
    ['negative health', (s) => (s.playerState.party[0].health = -1)],
    ['a fractional level', (s) => (s.playerState.party[0].level = 2.5)],
    ['too many creatures', (s) => (s.playerState.party = Array(7).fill(s.playerState.party[0]))],
    ['an unknown map tile', (s) => (s.map = ['.x.'])],
    ['uneven map rows', (s) => (s.map = ['...', '..'])],
    ['a bad facing direction', (s) => (s.player.facing = 'sideways')],
    ['a position that is not a number', (s) => (s.player.x = 'far away')],
    ['a broken NPC memory', (s) => (s.npcs.marta.timesTalkedTo = -3)],
    ['a missing world', (s) => delete s.world],
    ['a world day of 0', (s) => (s.world.day = 0)],
    ['a fractional random seed', (s) => (s.world.rngSeed = 1.5)],
    ['negative market stock', (s) => (s.world.markets['marta-shop'].stock = -1)],
    ['a bank balance that is not a whole number', (s) => (s.world.people.marta.bank = 1.5)],
    ['a missing base price', (s) => delete s.world.markets['marta-shop'].basePrice],
    ['an unknown event type', (s) => (s.world.events[0].type = 'alien-invasion')],
    ['an unknown shop action', (s) => (s.world.events[eventIndex(s, 'market-day')].action = 'burn-it-down')],
    ['a missing rent', (s) => delete s.world.markets['marta-shop'].rent],
    ['a wrecked flag that is not true or false', (s) => (s.world.markets['marta-shop'].wrecked = 'very')],
    ['a missing gangs list', (s) => delete s.world.gangs],
    ['a negative gang demand', (s) => (s.world.gangs['tin-street-crew'].rackets['marta-shop'].demand = -5)],
    ['an unknown gang response', (s) => (s.world.events[eventIndex(s, 'protection')].response = 'dance')],
    ['an unknown punishment', (s) => (s.world.events[eventIndex(s, 'protection')].punishment = 'tickled')],
    ['a missing officers list', (s) => delete s.world.officers],
    ['trust above 1', (s) => (s.world.officers['officer-pike'].beats['marta-shop'].trust = 1.5)],
    ['a bribe with no payer', (s) => (s.world.officers['officer-pike'].beats['marta-shop'].bribe = { amount: 50 })],
    ['a police offer with no fee', (s) => delete s.world.events[eventIndex(s, 'police-offer')].fee],
    ['an unknown reaction to being turned away', (s) => (s.world.events[eventIndex(s, 'police-visit')].gangReaction = 'cried')],
    ['a homeless flag that is not true or false', (s) => (s.world.people.marta.homeless = 'sort of')],
    ['a missing politicians list', (s) => delete s.world.politicians],
    ['a person with no name', (s) => delete s.world.people.marta.name],
    ['an unknown role', (s) => (s.world.people.marta.role = 'astronaut')],
    ['a shop owned by nobody the world knows', (s) => (s.world.markets['marta-shop'].ownerId = 'ghost')],
    ['a gang member who is not a person', (s) => s.world.gangs['tin-street-crew'].memberIds.push('ghost')],
    ['an officer who is not a person', (s) => delete s.world.people['officer-pike']],
    ['a politician who is not a person', (s) => delete s.world.people['councillor-voss']],
    ['a missing list of gang members', (s) => delete s.world.gangs['tin-street-crew'].memberIds],
    ['a negative number of refusals', (s) => (s.world.politicians['councillor-voss'].offers['marta-shop'].refusals = -1)],
    ['an unknown reason for a buyout offer', (s) => (s.world.events[eventIndex(s, 'buyout-offer')].reason = 'boredom')],
    ['a buyout offer that is neither accepted nor refused', (s) => delete s.world.events[eventIndex(s, 'buyout-offer')].accepted],
    ['a missing list of workers', (s) => delete s.world.markets['marta-shop'].workers],
    ['a worker who is not a person', (s) => (s.world.markets['marta-shop'].workers[0].personId = 'ghost')],
    ['a wage below the minimum wage', (s) => (s.world.markets['marta-shop'].workers[0].wage = WORK_RULES.minimumWage - 1)],
    ['a profit that is not a whole number', (s) => (s.world.markets['marta-shop'].profitHistory[0] = 2.5)],
    ['too many days of profit remembered', (s) => s.world.markets['marta-shop'].profitHistory.push(...Array(31).fill(1))],
    ['market news with no wages', (s) => delete s.world.events[eventIndex(s, 'market-day')].wages],
    ['an unknown change to a job', (s) => (s.world.events[eventIndex(s, 'job')].change = 'promoted')],
    ['a trait above 1', (s) => (s.world.people.marta.traits.nerve = 1.5)],
    ['notoriety above 100', (s) => (s.world.people.marta.notoriety = 101)],
    ['a jail term that is not a day', (s) => (s.world.people.marta.jailedUntil = 'soon')],
    ['an investigation into an unknown crime', (s) => (s.world.events[eventIndex(s, 'investigation')].crime = 'jaywalking')],
    ['a release with no length of stay', (s) => delete s.world.events[eventIndex(s, 'released')].days],
    ['a person with no town', (s) => delete s.world.people.marta.townId],
    ['a missing record of who has left', (s) => delete s.world.departed],
    ['someone who has left but is still here', (s) => (s.world.departed.marta = { name: 'Marta Quill', day: 2, townId: 'tin-street' })],
    ['a newcomer who came for no reason', (s) => (s.world.events[eventIndex(s, 'arrived')].reason = 'boredom')],
    ['someone gone in an unknown way', (s) => (s.world.departed['someone'] = { name: 'Some One', day: 3, townId: 'crestview', fate: 'abducted' })],
    ['a gang with no record of who provides', (s) => delete s.world.gangs['tin-street-crew'].lastProvided],
    ['a collection with no list of who came', (s) => delete s.world.events[eventIndex(s, 'protection')].collectorIds],
    ['a gang falling apart with no members listed', (s) => delete s.world.events[eventIndex(s, 'gang-disbanded')].memberIds],
    ['a person from a town that does not exist', (s) => (s.world.people.marta.townId = 'atlantis')],
    ['a shop with no regulars count', (s) => delete s.world.markets['marta-shop'].regulars],
    ['negative spending money', (s) => (s.world.spending['tin-street'] = -5)],
    ['spending money for a town that does not exist', (s) => (s.world.spending.atlantis = 5)],
    ['a new shop opened by an unknown kind of person', (s) => (s.world.events[eventIndex(s, 'shop-opened')].formerRole = 'wizard')],
    ['a person with no traits', (s) => delete s.world.people.marta.traits],
    ['a gang house that is not on the map', (s) => (s.world.gangs['tin-street-crew'].homeId = 'nowhere')],
    ['a new gang with no members listed', (s) => delete s.world.events[eventIndex(s, 'gang-formed')].memberIds],
    ['someone joining a gang at a shop', (s) => (s.world.events[eventIndex(s, 'joined-gang')].marketId = 'marta-shop')],
    ['a shop claimed by no gang', (s) => delete s.world.events[eventIndex(s, 'shop-claimed')].gangId],
    ['a home that is not on the map', (s) => (s.world.people.marta.homeId = 'atlantis/building-1-1')],
    ['someone with a home who is marked homeless', (s) => (s.world.people.marta.homeless = true)],
    ['a homeless person with a home', (s) => (s.world.people.marta.homeId = null)],
    ['a shop in a home', (s) => (s.world.markets['marta-shop'].buildingId = 'tin-street/building-6-8')],
    // (Takes another shop's building, whichever one the test save has, so the rule is always tested; 2026-12-08.)
    ['two shops in one building', (s) => (s.world.markets['marta-shop'].buildingId = (Object.values(s.world.markets) as { id: string; buildingId?: string }[]).find((m) => m.id !== 'marta-shop' && m.buildingId)!.buildingId)],
    ['a shop with no building', (s) => delete s.world.markets['marta-shop'].buildingId],
    ['a business sold to nobody', (s) => delete s.world.events[eventIndex(s, 'business-bought')].buyerId],
  ];

  it('has every kind of event in the test save', () => {
    const types = new Set(validSave().world.events.map((e) => e.type));
    // (The world's few days may bring others, such as a night at the pit; the save checks cover whatever is there.)
    expect([...types].sort()).toEqual(expect.arrayContaining([
      'buyout-offer',
      'council-election',
      'election-day',
      'gang-formed',
      'gang-leader',
      'police-change',
      'rent-set',
      'police-pay',
      'investigation',
      'job',
      'joined-gang',
      'market-day',
      'police-offer',
      'police-visit',
      'protection',
      'released',
      'shop-claimed',
      'shop-closed',
      'shop-opened',
      'arrived',
      'moved-away',
      'passed-away',
      'killed',
      'gang-disbanded',
      'home-bought',
      'home-lost',
      'council-job',
      'property-bought',
      'allowance-paid',
      'moved',
      'came-of-age',
      'born',
      'luxury-sales',
      'business-bought',
      'kicked-out',
      'left-gang',
      'changed-trade',
      'building-started',
      'catcher',
    ]));
  });

  it('accepts a world where the shop has been sold and its owner is homeless', () => {
    const save = structuredClone(validSave());
    save.world.markets['marta-shop'].ownerId = 'councillor-voss';
    save.world.people.marta.homeless = true;
    save.world.people.marta.homeId = null;
    expect(parseSave(save)).toEqual({ ok: true, save });
  });

  it("upgrades a v5 save: Councillor Voss arrives with his savings, and nobody is homeless", () => {
    const { politicians: _p, ...v5World } = tinStreetOnly(validSave().world);
    const v5People = { marta: { bank: 321 } };
    const v5Events = v5World.events.filter((e) => e.type !== 'buyout-offer');
    const result = parseSave({ ...validSave(), version: 5, world: { ...v5World, people: v5People, events: v5Events } });
    if (!result.ok) throw new Error(result.error);
    expect(inTutorialTowns(result.save.world, result.save.world.politicians)).toEqual({ 'councillor-voss': { id: 'councillor-voss', offers: {} } });
    expect(result.save.world.people.marta).toEqual({
      name: 'Marta Quill',
      role: 'shop-owner',
      bank: 321,
      homeless: false,
      homeId: 'tin-street/building-26-8',
      townId: 'tin-street',
      traits: { ambition: 0.4, ruthlessness: 0.1, nerve: 0.5 },
      notoriety: 0,
      jailedUntil: null,
    });
    expect(result.save.world.people['councillor-voss']).toMatchObject({ role: 'politician', bank: POLITICS_RULES.startingBank });
  });

  it("upgrades a v6 save: everyone gets a name and role, Pike's money moves to him, and the gang gets its members", () => {
    const v7 = tinStreetOnly(validSave().world);
    const v6People: Record<string, unknown> = {
      marta: { bank: 300, homeless: true },
      'councillor-voss': { bank: 1500, homeless: false },
    };
    const v6Officers = { 'officer-pike': { ...v7.officers['officer-pike'], name: 'Officer Pike', bank: 777 } };
    const v6Politicians = { 'councillor-voss': { ...v7.politicians['councillor-voss'], name: 'Councillor Voss' } };
    const { memberIds: _m, ...v6Gang } = v7.gangs['tin-street-crew'];
    const v6Markets = { 'marta-shop': { ...v7.markets['marta-shop'], ownerId: 'councillor-voss' } };
    const v6World = {
      ...v7,
      people: v6People,
      officers: v6Officers,
      politicians: v6Politicians,
      gangs: { 'tin-street-crew': v6Gang },
      markets: v6Markets,
    };
    const result = parseSave({ ...validSave(), version: 6, world: v6World });
    if (!result.ok) throw new Error(result.error);
    const { people, officers, politicians, gangs } = result.save.world;
    expect(people.marta).toMatchObject({ name: 'Marta Quill', role: 'unemployed', bank: 300, homeless: true, homeId: null });
    expect(people['councillor-voss']).toMatchObject({ name: 'Edmund Voss', role: 'politician', bank: 1500, homeless: false });
    expect(people['officer-pike']).toMatchObject({ name: 'Dale Pike', role: 'officer', bank: 777, homeless: false });
    expect(officers['officer-pike']).toEqual(v7.officers['officer-pike']);
    expect(politicians['councillor-voss']).toEqual(v7.politicians['councillor-voss']);
    expect(gangs['tin-street-crew'].memberIds).toEqual(Object.keys(TIN_STREET_CREW_MEMBERS));
    for (const id of gangs['tin-street-crew'].memberIds) expect(people[id]).toMatchObject({ role: 'gang-member' });
  });

  it('upgrades a v7 save: shops have no workers yet, people looking for work arrive, and old news paid no wages', () => {
    const v8 = tinStreetOnly(validSave().world);
    const v7Markets: Record<string, unknown> = {};
    for (const [id, market] of Object.entries(v8.markets)) {
      const { workers: _w, profitHistory: _p, ...rest } = market;
      v7Markets[id] = rest;
    }
    const v7People = { ...v8.people };
    for (const id of Object.keys(JOB_SEEKERS)) delete v7People[id];
    const v7Events = v8.events
      .filter((e) => e.type !== 'job')
      .map((e) => {
        if (e.type !== 'market-day') return e;
        const { wages: _w, ...rest } = e;
        return rest;
      });
    const v7World = { ...v8, markets: v7Markets, people: v7People, events: v7Events };
    const result = parseSave({ ...validSave(), version: 7, world: v7World });
    if (!result.ok) throw new Error(result.error);
    const { markets, people, events } = result.save.world;
    expect(markets['marta-shop']).toMatchObject({ workers: [], profitHistory: [] });
    for (const [id, seeker] of Object.entries(JOB_SEEKERS)) expect(people[id]).toEqual(seeker);
    for (const e of events) if (e.type === 'market-day') expect(e.wages).toBe(0);
  });

  it('upgrades a v9 save: everyone gets their traits, and the Tin Street Crew its house', () => {
    const v10 = validSave().world;
    const v9People: Record<string, unknown> = {};
    for (const [id, person] of Object.entries(v10.people)) {
      const { traits: _t, ...rest } = person;
      v9People[id] = rest;
    }
    const v9Gangs: Record<string, unknown> = {};
    for (const [id, gang] of Object.entries(v10.gangs)) {
      const { homeId: _h, ...rest } = gang;
      v9Gangs[id] = rest;
    }
    const result = parseSave({ ...validSave(), version: 9, world: { ...v10, people: v9People, gangs: v9Gangs } });
    if (!result.ok) throw new Error(result.error);
    const { people, gangs } = result.save.world;
    expect(people.marta.traits).toEqual(createStartingPeople().marta.traits);
    const someone = Object.keys(people).find((id) => !createStartingPeople()[id])!;
    for (const value of Object.values(people[someone].traits)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
    const again = parseSave({ ...validSave(), version: 9, world: { ...v10, people: v9People, gangs: v9Gangs } });
    if (!again.ok) throw new Error(again.error);
    expect(again.save.world.people[someone].traits).toEqual(people[someone].traits); // The same every time.
    expect(gangs['tin-street-crew'].homeId).toBe('tin-street/building-6-8');
    expect(gangs['ash-lane-mob'].homeId).toBeNull();
  });

  it('upgrades a v11 save: everyone belongs to a town, shops have no regulars yet, and each town has a day of food money', () => {
    const v12 = validSave().world;
    const v11People: Record<string, unknown> = {};
    for (const [id, person] of Object.entries(v12.people)) {
      const { townId: _t, ...rest } = person;
      v11People[id] = rest;
    }
    const v11Markets: Record<string, unknown> = {};
    for (const [id, market] of Object.entries(v12.markets)) {
      const { regulars: _r, ...rest } = market;
      v11Markets[id] = rest;
    }
    const { spending: _s, ...v11World } = v12;
    const result = parseSave({ ...validSave(), version: 11, world: { ...v11World, people: v11People, markets: v11Markets } });
    if (!result.ok) throw new Error(result.error);
    const { people, markets, spending } = result.save.world;
    expect(people.marta.townId).toBe('tin-street');
    expect(people['councillor-voss'].townId).toBe('crestview');
    for (const market of Object.values(markets)) expect(market.regulars).toBe(0);
    expect(spending['tin-street']).toBeGreaterThanOrEqual(0);
    expect(spending.crestview).toBeGreaterThan(0);
  });

  it('upgrades a v10 save: gang members are known for it, nobody is in the cells, and Officer Hale arrives', () => {
    const v11 = validSave().world;
    const v10People: Record<string, unknown> = {};
    for (const [id, person] of Object.entries(v11.people)) {
      if (id === 'officer-hale') continue;
      const { notoriety: _n, jailedUntil: _j, ...rest } = person;
      v10People[id] = rest;
    }
    const { 'officer-hale': _hale, ...v10Officers } = v11.officers;
    const result = parseSave({ ...validSave(), version: 10, world: { ...v11, people: v10People, officers: v10Officers } });
    if (!result.ok) throw new Error(result.error);
    const { people, officers } = result.save.world;
    // (A gang member from the sample: the sample changes when the economy does, so no name is fixed; 2026-12-08.)
    const member = Object.values(validSave().world.gangs).flatMap((g) => g.memberIds)[0];
    expect(people[member]).toMatchObject({ notoriety: JUSTICE_RULES.notorietyForJoining, jailedUntil: null });
    expect(people.marta).toMatchObject({ notoriety: 0, jailedUntil: null });
    expect(people['officer-hale']).toMatchObject({ name: 'June Hale', role: 'officer', homeId: 'crestview/building-43-6' });
    expect(officers['officer-hale']).toEqual({ id: 'officer-hale', beats: {} });
  });

  it("upgrades a v8 save: everyone gets a home, Marta's shop its building, and Crestview fills with people and shops", () => {
    const v8 = tinStreetOnly(validSave().world);
    const result = parseSave({ ...validSave(), version: 8, world: { ...v8, people: { ...v8.people, marta: { ...v8.people.marta, homeless: true } } } });
    if (!result.ok) throw new Error(result.error);
    const { people, markets } = result.save.world;
    expect(people.marta).toMatchObject({ homeless: true, homeId: null });
    const gangMember = Object.values(v8.gangs).flatMap((g) => g.memberIds)[0];
    expect(people[gangMember].homeId === null).toBe(people[gangMember].homeless);
    expect(markets['marta-shop'].buildingId).toBe('tin-street/building-26-8');
    const crestviewShops = Object.values(markets).filter((m) => m.buildingId.startsWith('crestview/'));
    // One storefront started empty; the upgrade to v24 opened a bank in it.
    expect(crestviewShops.filter((m) => m.kind === 'shop')).toHaveLength(5);
    expect(crestviewShops.filter((m) => m.kind === 'bank')).toHaveLength(1);
    expect(crestviewShops.filter((m) => m.ownerId === 'councillor-voss')).toHaveLength(2);
  });

  it('accepts an officer who has been bribed', () => {
    const save = structuredClone(validSave());
    save.world.officers['officer-pike'].beats['marta-shop'].bribe = { payerId: 'tin-street-crew', amount: 50 };
    expect(parseSave(save)).toEqual({ ok: true, save });
  });

  it('upgrades a v4 save: Officer Pike arrives with no beats yet', () => {
    const { officers: _o, ...v4World } = tinStreetOnly(validSave().world);
    const { 'officer-pike': _pike, ...v4People } = v4World.people; // Before v7, officers weren't people.
    const result = parseSave({ ...validSave(), version: 4, world: { ...v4World, people: v4People } });
    if (!result.ok) throw new Error(result.error);
    expect(inTutorialTowns(result.save.world, result.save.world.officers)).toEqual({ 'officer-pike': { id: 'officer-pike', beats: {} } });
    expect(result.save.world.people['officer-pike']).toMatchObject({ role: 'officer', bank: 0 });
  });

  it('upgrades a v3 save: rent is stored, buildings intact, and the gang arrives a few days later', () => {
    const v4 = validSave();
    const market = tinStreetOnly(v4.world).markets['marta-shop'];
    const { rent: _r, wrecked: _w, ...v3Market } = market;
    const { gangs: _g, ...v3World } = tinStreetOnly(v4.world);
    const v3 = {
      ...v4,
      version: 3,
      world: { ...v3World, day: 40, markets: { 'marta-shop': v3Market }, events: [{ type: 'market-day', day: 39, old: true }] },
    };
    const result = parseSave(v3);
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.markets['marta-shop']).toEqual({
      ...market,
      rent: market.basePrice, // Set at twice the base price when rent was first stored, then halved in v23.
      wrecked: false,
      buildingId: 'tin-street/building-26-8',
    });
    expect(result.save.world.gangs['tin-street-crew'].rackets['marta-shop']).toMatchObject({ demand: 0, nextCollectionDay: 43 });
    expect(result.save.world.events).toEqual([]);
  });
  for (const [what, breakIt] of broken) {
    it(`rejects ${what}`, () => {
      const save = structuredClone(validSave()) as Record<string, any>;
      breakIt(save);
      expect(parseSave(save).ok).toBe(false);
    });
  }

  it('allows a market to be in debt', () => {
    const save = structuredClone(validSave());
    save.world.markets['marta-shop'].cash = -25;
    expect(parseSave(save)).toEqual({ ok: true, save });
  });

  it('upgrades a v2 save (old shop) to the food market, keeping the day and seed', () => {
    const { world: _, ...rest } = validSave();
    const oldWorld = {
      day: 9,
      msIntoDay: 1234,
      rngSeed: 555,
      shops: { 'marta-shop': { id: 'marta-shop', ownerId: 'marta', money: -20, stock: 3, price: 6 } },
      events: [{ type: 'shop-day', day: 8, shopId: 'marta-shop', ownerId: 'marta', sold: 2, turnedAway: 0, action: 'carry-on', amount: 0, money: -20 }],
    };
    const result = parseSave({ ...rest, version: 2, world: oldWorld });
    expect(result).toEqual({
      ok: true,
      save: { ...rest, version: SAVE_VERSION, world: withEveryTown({ ...tutorialWorld(555), day: 9, msIntoDay: 1234 }) },
    });
  });

  it('upgrades a v1 save (from before the world simulation) to a fresh world', () => {
    const { world: _, ...rest } = validSave();
    const result = parseSave({ ...rest, version: 1 });
    expect(result).toEqual({ ok: true, save: { ...rest, version: SAVE_VERSION, world: withEveryTown(tutorialWorld(MIGRATED_WORLD_SEED)) } });
  });

  it('upgrades a v23 save: a bank opens in an empty storefront in each suburb and city, and loans already running stay with the council', () => {
    const save = validSave();
    // A v23 world had no banks: take them out, with whoever ran them going back to being jobless, living elsewhere.
    const bankIds = Object.keys(save.world.markets).filter((id) => save.world.markets[id].kind === 'bank');
    const markets = Object.fromEntries(Object.entries(save.world.markets).filter(([id]) => !bankIds.includes(id)));
    const people = { ...save.world.people };
    for (const id of bankIds) {
      const ownerId = save.world.markets[id].ownerId;
      people[ownerId] = { ...people[ownerId], role: 'unemployed', homeId: null, homeless: true };
    }
    const { banks: _none, ...world } = save.world;
    const homeId = Object.keys(world.property).find((b) => world.property[b].ownerId in people);
    const property = homeId ? { [homeId]: { ownerId: world.property[homeId].ownerId, owed: 100, payment: 4, missed: 0 } } : {};
    const result = parseSave({ ...save, version: 23, world: { ...world, markets, people, property } });
    if (!result.ok) throw new Error(result.error);
    const after = result.save.world;
    const banks = Object.values(after.markets).filter((m) => m.kind === 'bank');
    expect(banks.length).toBeGreaterThan(0);
    for (const bank of banks) {
      expect(after.banks[bank.id]).toEqual({ vault: 0, accounts: {}, income: 0 });
      expect(after.people[bank.ownerId]).toMatchObject({ role: 'shop-owner', homeId: bank.buildingId });
      expect(Object.values(markets).some((m) => m.buildingId === bank.buildingId)).toBe(false);
    }
    if (homeId) expect(after.property[homeId].lenderId).toBeUndefined();
  });

  it('upgrades a v24 save: a mining town whose barn was still a farm, with its farmer living there, is generated afresh, with a mine in it; other towns stay as they were', () => {
    const save = validSave();
    const mine = Object.values(TOWNS).find((t) => t.type === 'rural' && t.industry)!;
    const head = buildingsIn(mine.id).find((b) => b.kind === 'mine')!;
    // A v24 world had a farm in that barn, run by someone who lived there.
    const farm = { ...createFoodMarket('old-farm', 'old-farmer', 10, head.id, 'farm'), stock: 0 };
    const farmer = { ...save.world.people.marta, name: 'Old Farmer', homeId: head.id, townId: mine.id, role: 'shop-owner' as const };
    const world = { ...save.world, towns: [...save.world.towns, mine.id], markets: { ...save.world.markets, 'old-farm': farm }, people: { ...save.world.people, 'old-farmer': farmer } };
    const v24 = { ...save, version: 24, world };
    const result = parseSave(v24);
    if (!result.ok) throw new Error(result.error);
    const after = result.save.world;
    expect(after.markets['old-farm']).toBeUndefined();
    expect(after.people['old-farmer']).toBeUndefined();
    for (const m of Object.values(after.markets)) if (buildingById(m.buildingId).kind === 'mine') expect(m).toMatchObject({ kind: 'mine', material: TOWNS[buildingById(m.buildingId).townId].industry });
    expect(after.people.marta).toEqual(save.world.people.marta);
    expect(after.towns).toContain(mine.id);
    expect(Object.values(after.people).some((p) => p.townId === mine.id)).toBe(true);
  });

  it('upgrades a v29 save: a farm town whose buildings moved (its ring of fields came out wider) keeps its people, in its buildings as they are now; other towns stay as they were', () => {
    const save = validSave();
    const farmTown = Object.values(TOWNS).find((t) => t.type === 'rural' && !t.industry && t.id !== 'tin-street')!;
    // A v29 home in that town, at a spot the town no longer has a building on.
    const gone = `${farmTown.id}/building-0-0`;
    expect(() => buildingById(gone)).toThrow();
    const settler = { ...save.world.people.marta, name: 'Old Settler', homeId: gone, townId: farmTown.id, role: 'worker' as const };
    const world = { ...save.world, towns: [...save.world.towns, farmTown.id], people: { ...save.world.people, 'old-settler': settler } };
    const result = parseSave({ ...save, version: 29, world });
    if (!result.ok) throw new Error(result.error);
    const after = result.save.world;
    expect(result.save.version).toBe(SAVE_VERSION);
    expect(buildingById(after.people['old-settler'].homeId!)).toMatchObject({ kind: 'home', townId: farmTown.id });
    expect(after.people.marta).toEqual(save.world.people.marta);
    expect(after.towns).toContain(farmTown.id);
    expect(Object.values(after.people).some((p) => p.townId === farmTown.id)).toBe(true);
  });

  it('upgrades a v16 save from the earlier board: towns no longer on the map go, with everyone in them, and the new towns are filled', () => {
    const save = validSave();
    const stranger = { ...save.world.people.marta, name: 'Old Board Person', homeId: null, homeless: true, townId: 'old-board-town', role: 'unemployed' as const };
    const v16 = {
      ...save,
      version: 16,
      world: {
        ...save.world,
        towns: [...save.world.towns, 'old-board-town'],
        people: { ...save.world.people, 'old-board-person': stranger },
        spending: { ...save.world.spending, 'old-board-town': 5 },
      },
    };
    const result = parseSave(v16);
    if (!result.ok) throw new Error(result.error);
    const after = result.save.world;
    expect(after.towns).toEqual(Object.keys(TOWNS).sort());
    expect(after.people['old-board-person']).toBeUndefined();
    expect(after.spending['old-board-town']).toBeUndefined();
    for (const [id, person] of Object.entries(save.world.people)) expect(after.people[id]).toEqual(person);
  });

  it('upgrades a v15 save: towns on the map that the world lacks are filled with people, and nobody already there changes', () => {
    const v15 = { ...validSave(), version: 15 };
    const result = parseSave(v15);
    if (!result.ok) throw new Error(result.error);
    const before = validSave().world;
    const after = result.save.world;
    expect(after.towns).toEqual(Object.keys(TOWNS).sort());
    for (const [id, person] of Object.entries(before.people)) expect(after.people[id]).toEqual(person);
    for (const [id, market] of Object.entries(before.markets)) expect(after.markets[id]).toEqual(market);
    const newcomers = Object.values(after.people).filter((p) => !before.towns.includes(p.townId));
    if (before.towns.length < Object.keys(TOWNS).length) expect(newcomers.length).toBeGreaterThan(0);
    expect(new Set(Object.values(after.people).map((p) => p.name)).size).toBe(Object.keys(after.people).length);
    // The upgrade adds no problems of its own (the sample save is a hand-made mix of situations).
    expect(checkWorld(after)).toEqual(checkWorld(before));
  });

  it('ignores unknown extra fields', () => {
    const result = parseSave({ ...validSave(), somethingNew: true });
    expect(result).toEqual({ ok: true, save: validSave() });
  });
});

describe('savedGrid', () => {
  const current = parseAsciiMap(WORLD_MAP);

  it('uses the saved map when it matches the current map', () => {
    const save = { ...validSave(), map: [...WORLD_MAP] };
    expect(savedGrid(save, 'test-map', current)).toEqual(current);
  });

  it('ignores the saved map if the map has changed size or is a different map', () => {
    expect(savedGrid(validSave(), 'test-map', current)).toBeNull();
    expect(savedGrid({ ...validSave(), map: [...WORLD_MAP] }, 'other-map', current)).toBeNull();
  });
});

describe('storage', () => {
  it('reports no save when there is none', () => {
    expect(loadGame(new MemoryStore())).toEqual({ status: 'none' });
  });

  it('saves and loads', () => {
    const store = new MemoryStore();
    expect(saveGame(store, validSave())).toBe(true);
    expect(loadGame(store)).toEqual({ status: 'loaded', save: validSave() });
  });

  it('keeps a corrupted save where it is, with a copy set aside', () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, '{not json');
    const result = loadGame(store);
    expect(result.status).toBe('broken');
    expect(store.getItem(SAVE_KEY)).toBe('{not json');
    expect(store.getItem(BROKEN_SAVE_KEY)).toBe('{not json');
  });

  it('moves an invalid save aside too', () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, JSON.stringify({ ...validSave(), version: 999 }));
    expect(loadGame(store).status).toBe('broken');
    expect(store.getItem(BROKEN_SAVE_KEY)).not.toBeNull();
  });

  it('reports failure instead of crashing when storage is full', () => {
    const full: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(saveGame(full, validSave())).toBe(false);
  });

  it('can delete the save', () => {
    const store = new MemoryStore();
    saveGame(store, validSave());
    deleteSave(store);
    expect(loadGame(store)).toEqual({ status: 'none' });
  });
});

describe('creatures in saves', () => {
  it("keeps everyone's creatures, with their experience, and needs no separate party", () => {
    const save = structuredClone(validSave());
    delete save.playerState;
    save.world.people.marta.creatures = [{ speciesId: 'rhino', level: 12, attack: 6, health: 9, exp: 7 }];
    expect(parseSave(save)).toEqual({ ok: true, save });
  });

  it('still reads the party kept apart in saves from before creatures lived in the world', () => {
    const parsed = parseSave(structuredClone(validSave()));
    expect(parsed.ok && parsed.save.playerState?.party).toHaveLength(2);
  });

  it('rejects creatures with too much experience, or above the top level', () => {
    const tooKeen = structuredClone(validSave());
    tooKeen.world.people.marta.creatures = [{ speciesId: 'rhino', level: 12, attack: 6, health: 9, exp: 12 }];
    expect(parseSave(tooKeen).ok).toBe(false);
    const tooHigh = structuredClone(validSave());
    tooHigh.world.people.marta.creatures = [{ speciesId: 'rhino', level: 100, attack: 6, health: 9 }];
    expect(parseSave(tooHigh).ok).toBe(false);
  });
});

describe('relationships in saves', () => {
  it('keep their pairs, and a save with a score out of range or a key that is not a sorted pair is refused', () => {
    const good = JSON.parse(JSON.stringify(validSave()));
    good.world.relationships = { 'marta|officer-pike': 40 };
    const kept = parseSave(good);
    expect(kept.ok).toBe(true);
    if (kept.ok) expect(kept.save.world.relationships).toEqual({ 'marta|officer-pike': 40 });

    const unsorted = JSON.parse(JSON.stringify(validSave()));
    unsorted.world.relationships = { 'officer-pike|marta': 40 };
    expect(parseSave(unsorted).ok).toBe(false);

    const tooHigh = JSON.parse(JSON.stringify(validSave()));
    tooHigh.world.relationships = { 'marta|officer-pike': 101 };
    expect(parseSave(tooHigh).ok).toBe(false);
  });
});

describe('a creature that knows different moves', () => {
  it('keeps its move list through a save', () => {
    const save = validSave();
    save.playerState = { party: [{ ...validSave().playerState!.party![0], moves: ['flamethrower', 'baby-nuke'] }] };
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, save });
  });

  it('refuses a move list that is unknown, repeated, or too long', () => {
    for (const moves of [['no-such-move'], ['baby-nuke', 'baby-nuke'], ['baby-nuke', 'flamethrower', 'fire-slice', 'ember-fang', 'cinder-dash']]) {
      const save = validSave();
      save.playerState = { party: [{ speciesId: 'dragon', level: 5, attack: 5, health: 3, moves }] };
      expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(false);
    }
  });
});

describe('upgrading a v30 save', () => {
  it('gives a pit owner with no creatures the house stable, and leaves one who has creatures alone', async () => {
    const { createPit, PIT_RULES } = await import('../simulation/pitSimulation');
    const save = validSave();
    // Two shops with different owners make way for pits, so the test never depends on what this world happened to open.
    const shops = Object.values(save.world!.markets).filter((m) => m.kind === 'shop' && m.ownerId !== PLAYER_ID);
    const two = [shops[0], shops.find((m) => m.ownerId !== shops[0].ownerId)!];
    const pits = two.map((m) => createPit(m.id, m.ownerId, m.basePrice, m.buildingId));
    const world = { ...save.world!, markets: { ...save.world!.markets, ...Object.fromEntries(pits.map((m) => [m.id, m])) } };
    const [bare, ...rest] = pits;
    const people = { ...world.people, [bare.ownerId]: { ...world.people[bare.ownerId], creatures: [] } };
    const kept = rest.find((m) => m.ownerId !== bare.ownerId);
    if (kept) people[kept.ownerId] = { ...people[kept.ownerId], creatures: [{ speciesId: 'rhino', level: 2, attack: 2, health: 2 }] };
    const parsed = parseSave(JSON.parse(JSON.stringify({ ...save, version: 30, world: { ...world, people } })));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const after = parsed.save.world!.people;
    expect(after[bare.ownerId].creatures!.map((c) => [c.speciesId, c.level, c.health])).toEqual(PIT_RULES.houseStable.map((h) => [h.speciesId, h.level, h.level]));
    if (kept) expect(after[kept.ownerId].creatures!.map((c) => c.speciesId)).toEqual(['rhino']);
  });
});
