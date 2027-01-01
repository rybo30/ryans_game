import { describe, expect, it } from 'vitest';
import { councilClinics } from '../simulation/clinicSimulation';
import { DEFAULT_POLICIES } from '../simulation/councilSimulation';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { AUTO_COPIES, DatabaseStore, type Database, type Table } from './gameStore';
import { PART_KEY_PREFIX } from './records';
import { replaceUnreadable, saveIsReady } from './recovery';
import { parseSave, SAVE_VERSION, type SaveData } from './saveData';
import { deleteSave, loadGame, rawSave, SAVE_KEY, saveGame } from './storage';

function fakeDatabase(): Database & { refuse: boolean } {
  const tables: Record<Table, Map<string, unknown>> = { game: new Map(), copyInfo: new Map(), copies: new Map() };
  return {
    refuse: false,
    getAll: async (table) => [...tables[table]],
    get: async (table, key) => tables[table].get(key),
    async write(changes) {
      if (this.refuse) throw new Error('QuotaExceededError');
      for (const { table, key, value } of changes) value === undefined ? tables[table].delete(key) : tables[table].set(key, value);
    },
  };
}

function saveOf(world: WorldState): SaveData {
  return { version: SAVE_VERSION, savedAt: '2026-12-25T10:00:00.000Z', mapId: 'test-map', map: ['.=_', '#%~'], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world };
}

const world = createWorldState(7);
/** A game that saves without complaint but can't be loaded: a business in a building that doesn't exist, as the clinic bug was. */
function unloadable(): SaveData {
  const [id, market] = Object.entries(world.markets)[0];
  return saveOf({ ...world, day: 9, markets: { ...world.markets, [id]: { ...market, buildingId: 'nowhere/building-1-1' } } });
}

describe('a save that cannot be loaded', () => {
  it('stops the game from starting, and is still there afterwards', async () => {
    const store = await DatabaseStore.open(fakeDatabase());
    expect(await saveIsReady(store)).toBe(true);
    saveGame(store, saveOf(world));
    expect(await saveIsReady(store)).toBe(true);
    saveGame(store, unloadable());
    const before = store.getItem(SAVE_KEY);
    expect(await saveIsReady(store)).toBe(false);
    expect(store.getItem(SAVE_KEY)).toBe(before);
  });

  it('is kept whole when a new game is started, and the new game is saved', async () => {
    const db = fakeDatabase();
    const store = await DatabaseStore.open(db);
    saveGame(store, unloadable());
    const raw = rawSave(store)!;
    expect(await replaceUnreadable(store, (s) => (deleteSave(s), true))).toBe(true);
    expect(await saveIsReady(store)).toBe(true);
    const [copy] = await store.listCopies();
    expect(copy.unreadable).toBe(true);
    expect((await store.readCopy(copy.id)).status).toBe('broken');
    expect(JSON.parse(raw)).toEqual(JSON.parse(JSON.stringify(unloadable())));
    saveGame(store, saveOf({ ...world, day: 2 }));
    await store.flush();
    expect(loadGame(await DatabaseStore.open(db))).toMatchObject({ status: 'loaded', save: { world: { day: 2 } } });
  });

  it('is not replaced if it cannot be kept', async () => {
    const db = fakeDatabase();
    const store = await DatabaseStore.open(db);
    saveGame(store, unloadable());
    await store.flush();
    db.refuse = true;
    const before = store.getItem(SAVE_KEY);
    expect(await replaceUnreadable(store, (s) => (deleteSave(s), true))).toBe(false);
    expect(store.getItem(SAVE_KEY)).toBe(before);
  });

  it('is kept, damaged text and all, before a game with a missing part plays on', async () => {
    const store = await DatabaseStore.open(fakeDatabase());
    saveGame(store, saveOf(world));
    store.setItem(`${PART_KEY_PREFIX}people`, '{cut off');
    expect(JSON.parse(rawSave(store)!).damaged).toEqual({ people: '{cut off' });
    if (loadGame(store).status === 'loaded') {
      expect(await saveIsReady(store)).toBe(true);
      expect((await store.listCopies())[0].unreadable).toBe(true);
    } else expect(await saveIsReady(store)).toBe(false);
  });
});

describe('automatic copies', () => {
  it('keep the newest few, never drop the ones the player kept, and can be loaded', async () => {
    const store = await DatabaseStore.open(fakeDatabase());
    await store.keepCopy(saveOf(world));
    for (let day = 2; day < 2 + AUTO_COPIES + 2; day++) expect(await store.autoCopy(saveOf({ ...world, day }))).toEqual({ kept: true });
    const copies = await store.listCopies();
    expect(copies.filter((c) => c.auto)).toHaveLength(AUTO_COPIES);
    expect(copies.filter((c) => !c.auto)).toHaveLength(1);
    expect(await store.readCopy(copies[0].id)).toMatchObject({ status: 'loaded', save: { world: { day: 1 + AUTO_COPIES + 2 } } });
  });

  it('notice a game that could not be loaded again, and leave the good copies alone', async () => {
    const store = await DatabaseStore.open(fakeDatabase());
    await store.autoCopy(saveOf(world));
    const result = await store.autoCopy(unloadable());
    expect(result.kept).toBe(false);
    expect(result.unreadable).toContain('not a building');
    expect(await store.listCopies()).toHaveLength(1);
  });
});

describe('every world the simulation makes', () => {
  it('loads even if a clinic closed with coins in its till, before that was recorded properly', () => {
    const closed = { type: 'shop-closed', day: 1, marketId: 'dunford-vet-council', ownerId: 'dell-rudd', debt: -254, buildingId: 'dunford/building-30-15' } as const;
    const result = parseSave(JSON.parse(JSON.stringify(saveOf({ ...world, events: [closed] }))));
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.events).toEqual([{ ...closed, debt: 0 }]);
  });

  it('can be saved and loaded, all through 90 days with council clinics open', () => {
    let now: WorldState = {
      ...world,
      councils: Object.fromEntries(Object.entries(world.councils).map(([id, c]) => [id, { ...c, treasury: 5000, policies: { ...DEFAULT_POLICIES, ...c.policies, freeHealthcare: true } }])),
    };
    now = councilClinics(now).world;
    expect(Object.keys(now.markets).some((id) => id.endsWith('-vet-council'))).toBe(true);
    for (let day = 0; day < 90; day++) {
      const result = parseSave(JSON.parse(JSON.stringify(saveOf(now))));
      expect(result.ok ? '' : `day ${now.day}: ${result.error}`).toBe('');
      now = endDay(now).world;
    }
  });
});
