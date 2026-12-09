import { describe, expect, it } from 'vitest';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { parseSave, SAVE_VERSION, type SaveData } from './saveData';
import { PART_KEY_PREFIX, SALVAGED_PART_KEY_PREFIX, isSplitSave, splitSave } from './records';
import { loadGame, saveGame, type KeyValueStore } from './storage';

function fakeStore(failAfterWrites = Infinity): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  let writes = 0;
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (writes++ >= failAfterWrites) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
    removeItem: (key) => void data.delete(key),
  };
}

function sampleSave(): SaveData {
  const parsed = parseSave({
    version: SAVE_VERSION,
    savedAt: '2026-12-09T10:00:00.000Z',
    mapId: WORLD_MAP_ID,
    map: [...WORLD_MAP],
    player: { x: 0, y: 0, facing: 'down' },
    npcs: {},
    world: tutorialWorld(7),
  });
  if (!parsed.ok) throw new Error(`sample save is invalid: ${parsed.error}`);
  return parsed.save;
}

describe('split saves', () => {
  it('stores each world collection under its own key and the rest in the main save', () => {
    const save = sampleSave();
    const { meta, parts } = splitSave(save);
    expect(parts.people).toBeDefined();
    expect(meta.world).not.toHaveProperty('people');
    expect(meta.world).toHaveProperty('day');
    expect(isSplitSave(meta)).toBe(true);
    expect(Object.keys(parts)).toEqual(expect.arrayContaining(['people', 'gangs', 'property']));
  });

  it('loads back exactly what was saved', () => {
    const store = fakeStore();
    const save = sampleSave();
    expect(saveGame(store, save)).toBe(true);
    const loaded = loadGame(store);
    expect(loaded.status).toBe('loaded');
    if (loaded.status !== 'loaded') return;
    expect(loaded.salvaged).toBeUndefined();
    expect(JSON.stringify(loaded.save)).toBe(JSON.stringify(save));
  });

  it('leaves out an unreadable part, keeps its text, and loads the rest', () => {
    const store = fakeStore();
    saveGame(store, sampleSave());
    store.setItem(PART_KEY_PREFIX + 'banks', 'not json');
    const loaded = loadGame(store);
    expect(loaded.status).toBe('loaded');
    if (loaded.status !== 'loaded') return;
    // Food markets refer to banks, so the validator also rejects the save without them: markets are left out too
    // (kept under their salvaged key). Slice 2's cleanup pass should repair such links instead.
    expect(loaded.salvaged).toEqual(['banks', 'markets']);
    expect(loaded.save.world.banks).toEqual({});
    expect(loaded.save.world.people).toBeDefined();
    expect(store.getItem(SALVAGED_PART_KEY_PREFIX + 'banks')).toBe('not json');
    expect(store.getItem(SALVAGED_PART_KEY_PREFIX + 'markets')).not.toBeNull();
  });

  it('treats a part of the wrong shape as unreadable', () => {
    const store = fakeStore();
    saveGame(store, sampleSave());
    store.setItem(PART_KEY_PREFIX + 'gangs', JSON.stringify([1, 2, 3]));
    const loaded = loadGame(store);
    expect(loaded.status === 'loaded' && loaded.salvaged).toEqual(['gangs']);
  });

  it('puts the previous parts back when the browser refuses a write', () => {
    const store = fakeStore();
    saveGame(store, sampleSave());
    const before = new Map(store.data);
    const failing = fakeStore(3);
    failing.data.clear();
    for (const [k, v] of before) failing.data.set(k, v);
    expect(saveGame(failing, sampleSave())).toBe(false);
    expect(failing.data).toEqual(before);
  });
});
