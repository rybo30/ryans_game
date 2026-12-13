import { describe, expect, it } from 'vitest';
import type { SaveData } from './saveData';
import { archiveGame, deleteSavedGame, listSavedGames, readSavedGame, SAVED_GAME_INDEX_KEY, savedGameLabel, type KeyValueStore } from './storage';

/** An in-memory stand-in for localStorage. `full` makes every write fail, like a full browser store. */
function fakeStore(full = false): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      if (full) throw new Error('QuotaExceededError');
      data.set(key, value);
    },
    removeItem: (key) => void data.delete(key),
  };
}

/** Only the fields the saved-game list reads; readSavedGame needs a real save, so those tests use invalid data. */
const save = (day: number, savedAt: string) => ({ world: { day }, savedAt }) as unknown as SaveData;

describe('saved games', () => {
  it('keeps each copy and lists them newest first', () => {
    const store = fakeStore();
    const first = archiveGame(store, save(1, '2026-12-01T10:00:00.000Z'));
    const second = archiveGame(store, save(2, '2026-12-02T10:00:00.000Z'));
    expect(first && second && first.id !== second.id).toBe(true);
    expect(listSavedGames(store).map((g) => g.id)).toEqual([second!.id, first!.id]);
  });

  it('labels a copy by its day and when it was kept', () => {
    expect(savedGameLabel(save(12, '2026-12-05T14:03:00.000Z'))).toMatch(/^Day 12, /);
    const named = { ...save(12, '2026-12-05T14:03:00.000Z'), character: { name: 'Ryan' } } as unknown as SaveData;
    expect(savedGameLabel(named)).toMatch(/^Ryan · Day 12, /);
  });

  it('removes a deleted copy from the list and from storage', () => {
    const store = fakeStore();
    const kept = archiveGame(store, save(3, '2026-12-03T10:00:00.000Z'))!;
    deleteSavedGame(store, kept.id);
    expect(listSavedGames(store)).toEqual([]);
    expect(store.data.has(`ryans-game/saved-game/${kept.id}`)).toBe(false);
  });

  it('changes nothing and reports failure when the browser refuses to store a copy', () => {
    const store = fakeStore(true);
    expect(archiveGame(store, save(1, '2026-12-01T10:00:00.000Z'))).toBeNull();
    expect(listSavedGames(store)).toEqual([]);
    expect(store.data.has(SAVED_GAME_INDEX_KEY)).toBe(false);
  });

  it('reports a missing or unreadable copy rather than loading it', () => {
    const store = fakeStore();
    expect(readSavedGame(store, 'nope')).toEqual({ status: 'none' });
    store.setItem('ryans-game/saved-game/bad', 'not json');
    expect(readSavedGame(store, 'bad').status).toBe('broken');
  });
});
