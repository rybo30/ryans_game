import { describe, expect, it } from 'vitest';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { DatabaseStore, LocalStore, MOVED_KEY, moveOldSaves, packed, unpacked, type Database, type Table } from './gameStore';
import { parseSave, SAVE_VERSION, type SaveData } from './saveData';
import { archiveGame, deleteSave, loadGame, SAVE_KEY, saveGame, type KeyValueStore } from './storage';

/** An in-memory database. `refuse` makes every write fail, changing nothing, as a full disk does. */
function fakeDatabase(): Database & { refuse: boolean; writes: number; tables: Record<Table, Map<string, unknown>> } {
  const tables = { game: new Map<string, unknown>(), copyInfo: new Map<string, unknown>(), copies: new Map<string, unknown>() };
  return {
    refuse: false,
    writes: 0,
    tables,
    getAll: async (table) => [...tables[table]],
    get: async (table, key) => tables[table].get(key),
    async write(changes) {
      this.writes++;
      if (this.refuse) throw new Error('QuotaExceededError');
      for (const { table, key, value } of changes) {
        if (value === undefined) tables[table].delete(key);
        else tables[table].set(key, value);
      }
    },
  };
}

function oldStore(): KeyValueStore & { keys(): string[]; data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, keys: () => [...data.keys()], getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

function sampleSave(day = 1): SaveData {
  const parsed = parseSave({
    version: SAVE_VERSION,
    savedAt: '2026-12-24T10:00:00.000Z',
    mapId: WORLD_MAP_ID,
    map: [...WORLD_MAP],
    player: { x: 0, y: 0, facing: 'down' },
    npcs: {},
    world: { ...tutorialWorld(7), day },
  });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.save;
}

describe('the game store', () => {
  it('saves the whole game in one write, and loads it back the next time the page opens', async () => {
    const db = fakeDatabase();
    const store = await DatabaseStore.open(db);
    expect(loadGame(store).status).toBe('none');
    const save = sampleSave();
    expect(saveGame(store, save)).toBe(true);
    expect(await store.flush()).toBe(true);
    expect(db.writes).toBe(1);
    expect(loadGame(await DatabaseStore.open(db))).toEqual({ status: 'loaded', save });
    deleteSave(store);
    await store.flush();
    expect(loadGame(await DatabaseStore.open(db)).status).toBe('none');
  });

  it('leaves the last good save alone when a write is refused, says so, and recovers', async () => {
    const db = fakeDatabase();
    const store = await DatabaseStore.open(db);
    saveGame(store, sampleSave(5));
    await store.flush();
    let warnings = 0;
    store.onWriteFailed = () => warnings++;
    db.refuse = true;
    saveGame(store, sampleSave(6));
    expect(await store.flush()).toBe(false);
    expect(warnings).toBe(1);
    expect(loadGame(await DatabaseStore.open(db))).toMatchObject({ status: 'loaded', save: { world: { day: 5 } } });
    db.refuse = false;
    saveGame(store, sampleSave(7));
    expect(await store.flush()).toBe(true);
    expect(loadGame(await DatabaseStore.open(db))).toMatchObject({ status: 'loaded', save: { world: { day: 7 } } });
  });

  it('keeps copies much smaller than the game, lists them newest first, reads them back and deletes them', async () => {
    const db = fakeDatabase();
    const store = await DatabaseStore.open(db);
    const save = sampleSave(3);
    const first = (await store.keepCopy(save))!;
    const second = (await store.keepCopy(sampleSave(4)))!;
    expect((await store.listCopies()).map((c) => c.id)).toEqual([second.id, first.id]);
    expect((db.tables.copies.get(first.id) as ArrayBuffer).byteLength).toBeLessThan(JSON.stringify(save).length / 4);
    expect(await store.readCopy(first.id)).toEqual({ status: 'loaded', save });
    expect(await store.deleteCopy(first.id)).toBe(true);
    expect(await store.listCopies()).toEqual([second]);
    expect(await store.readCopy(first.id)).toEqual({ status: 'none' });
    db.refuse = true;
    expect(await store.keepCopy(save)).toBeNull();
    expect(await store.deleteCopy(second.id)).toBe(false);
  });

  it('packs and unpacks any text', async () => {
    const text = 'Granny Poppy’s café, 100 coins. '.repeat(50);
    expect(await unpacked(await packed(text))).toBe(text);
    expect(await unpacked(text)).toBe(text);
  });
});

describe('saves from before', () => {
  it('are kept as they were, once, before an upgrade changes them; a game of today is not', async () => {
    const db = fakeDatabase();
    const store = await DatabaseStore.open(db);
    saveGame(store, sampleSave(5));
    expect(await store.keepBeforeUpgrade()).toBe(false);
    const meta = JSON.parse(store.getItem(SAVE_KEY)!);
    store.setItem(SAVE_KEY, JSON.stringify({ ...meta, version: 33 }));
    await store.flush();
    expect(await store.keepBeforeUpgrade()).toBe(true);
    expect(await store.keepBeforeUpgrade()).toBe(false);
    const [copy, ...others] = await store.listCopies();
    expect(others).toEqual([]);
    expect(copy.label).toMatch(/^Before the update/);
    expect(copy.auto).toBeUndefined();
    const kept = JSON.parse(await unpacked(db.tables.copies.get(copy.id)));
    expect(kept.version).toBe(33);
    expect(Object.keys(kept.world.people)).toEqual(Object.keys(sampleSave(5).world.people));
    expect(await store.readCopy(copy.id)).toMatchObject({ status: 'loaded', save: { version: SAVE_VERSION, world: { day: 5 } } });
  });

  it('are copied over once, game and copies alike, and the originals stay', async () => {
    const old = oldStore();
    saveGame(old, sampleSave(40));
    const copy = archiveGame(old, sampleSave(12))!;
    old.setItem('something-else', 'not ours');
    const before = new Map(old.data);
    const db = fakeDatabase();
    await moveOldSaves(db, old);
    const store = await DatabaseStore.open(db);
    expect(loadGame(store)).toEqual({ status: 'loaded', save: sampleSave(40) });
    expect(await store.listCopies()).toEqual([copy]);
    expect(await store.readCopy(copy.id)).toEqual({ status: 'loaded', save: sampleSave(12) });
    expect(store.getItem('something-else')).toBeNull();
    for (const [key, value] of before) expect(old.getItem(key)).toBe(value);
    expect(old.getItem(MOVED_KEY)).not.toBeNull();

    // Played on since: opening the page again must not bring the old game back.
    saveGame(store, sampleSave(41));
    await store.flush();
    await moveOldSaves(db, old);
    expect(loadGame(await DatabaseStore.open(db))).toMatchObject({ save: { world: { day: 41 } } });
  });

  it('are not marked as moved if the database refuses them', async () => {
    const old = oldStore();
    saveGame(old, sampleSave(40));
    const db = fakeDatabase();
    db.refuse = true;
    await expect(moveOldSaves(db, old)).rejects.toThrow();
    expect(old.getItem(MOVED_KEY)).toBeNull();
    db.refuse = false;
    await moveOldSaves(db, old);
    expect(loadGame(await DatabaseStore.open(db))).toMatchObject({ save: { world: { day: 40 } } });
  });
});

describe('without a database', () => {
  it('saves and keeps copies in localStorage', async () => {
    const store = new LocalStore(oldStore());
    saveGame(store, sampleSave(8));
    expect(await store.flush()).toBe(true);
    expect(loadGame(store)).toMatchObject({ save: { world: { day: 8 } } });
    const copy = (await store.keepCopy(sampleSave(9)))!;
    expect(await store.readCopy(copy.id)).toMatchObject({ save: { world: { day: 9 } } });
    expect(await store.deleteCopy(copy.id)).toBe(true);
    expect(await store.listCopies()).toEqual([]);
  });
});
