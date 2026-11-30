import { parseSave, type SaveData } from './saveData';

/** The parts of `localStorage` the game uses. Passed in so tests can use a fake. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'ryans-game/save';
/** Where a save that couldn't be loaded is moved, so it isn't lost. */
export const BROKEN_SAVE_KEY = 'ryans-game/broken-save';

export type LoadResult =
  | { status: 'none' }
  | { status: 'loaded'; save: SaveData }
  | { status: 'broken'; error: string };

/**
 * Loads the saved game, if there is one. A save that can't be read is
 * moved aside to BROKEN_SAVE_KEY rather than deleted, and the game starts
 * fresh.
 */
export function loadGame(store: KeyValueStore): LoadResult {
  const text = store.getItem(SAVE_KEY);
  if (text === null) return { status: 'none' };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return setAside(store, text, 'Save file is not valid JSON');
  }
  const result = parseSave(raw);
  return result.ok ? { status: 'loaded', save: result.save } : setAside(store, text, result.error);
}

function setAside(store: KeyValueStore, text: string, error: string): LoadResult {
  try {
    store.setItem(BROKEN_SAVE_KEY, text);
    store.removeItem(SAVE_KEY);
  } catch {
    // Storage is unavailable or full; there's nothing more we can do.
  }
  return { status: 'broken', error };
}

/** Writes the save. Returns false if the browser refused (e.g. storage full or disabled). */
export function saveGame(store: KeyValueStore, save: SaveData): boolean {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export function deleteSave(store: KeyValueStore): void {
  try {
    store.removeItem(SAVE_KEY);
  } catch {
    // Nothing to do.
  }
}

/** The browser's localStorage, or null where it's blocked (some private-browsing modes). */
export function browserStore(): KeyValueStore | null {
  try {
    const store = window.localStorage;
    const probe = `${SAVE_KEY}/probe`;
    store.setItem(probe, '1');
    store.removeItem(probe);
    return store;
  } catch {
    return null;
  }
}
