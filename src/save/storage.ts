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

/**
 * Copies an unreadable save to BROKEN_SAVE_KEY. The original stays where it was (2026-12-09), so a later version that
 * can read it still finds it. The game must not save over it (see WorldScene.create).
 */
function setAside(store: KeyValueStore, text: string, error: string): LoadResult {
  try {
    store.setItem(BROKEN_SAVE_KEY, text);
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

/**
 * Saved games: copies of the game kept under their own keys, so the player can
 * go back to an earlier point. The current game stays in SAVE_KEY; these are
 * only snapshots. The index lists them, newest first.
 */
export const SAVED_GAME_INDEX_KEY = 'ryans-game/saved-games';
const SAVED_GAME_PREFIX = 'ryans-game/saved-game/';

export interface SavedGameInfo {
  id: string;
  label: string;
  savedAt: string;
}

/** A short name for a snapshot, e.g. "Day 12, 5/12/2026, 14:03". */
export function savedGameLabel(save: SaveData): string {
  return `Day ${save.world.day}, ${new Date(save.savedAt).toLocaleString()}`;
}

function readIndex(store: KeyValueStore): SavedGameInfo[] {
  try {
    const parsed: unknown = JSON.parse(store.getItem(SAVED_GAME_INDEX_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as SavedGameInfo[]) : [];
  } catch {
    return [];
  }
}

/** The saved games, newest first. */
export function listSavedGames(store: KeyValueStore): SavedGameInfo[] {
  return readIndex(store);
}

/**
 * Keeps a copy of a game under a new id. Returns null if the browser refused
 * (e.g. storage full), in which case nothing was changed.
 */
export function archiveGame(store: KeyValueStore, save: SaveData): SavedGameInfo | null {
  const index = readIndex(store);
  let id = String(Date.now());
  while (index.some((g) => g.id === id)) id = `${id}-`;
  const info: SavedGameInfo = { id, label: savedGameLabel(save), savedAt: save.savedAt };
  try {
    store.setItem(SAVED_GAME_PREFIX + id, JSON.stringify(save));
    store.setItem(SAVED_GAME_INDEX_KEY, JSON.stringify([info, ...index]));
    return info;
  } catch {
    try {
      store.removeItem(SAVED_GAME_PREFIX + id);
    } catch {
      // Nothing more to tidy up.
    }
    return null;
  }
}

/** Reads a saved game back. Like loadGame, a copy that can't be read is left as it is and reported. */
export function readSavedGame(store: KeyValueStore, id: string): LoadResult {
  const text = store.getItem(SAVED_GAME_PREFIX + id);
  if (text === null) return { status: 'none' };
  try {
    const result = parseSave(JSON.parse(text));
    return result.ok ? { status: 'loaded', save: result.save } : { status: 'broken', error: result.error };
  } catch {
    return { status: 'broken', error: 'Saved game is not valid JSON' };
  }
}

/** Removes a saved game from the list and from storage. */
export function deleteSavedGame(store: KeyValueStore, id: string): void {
  try {
    store.removeItem(SAVED_GAME_PREFIX + id);
    store.setItem(SAVED_GAME_INDEX_KEY, JSON.stringify(readIndex(store).filter((g) => g.id !== id)));
  } catch {
    // Storage is unavailable; the list stays as it was.
  }
}

/**
 * The browser's localStorage, or null where it's blocked (some private-browsing modes). Only being unable to
 * read it counts as blocked. A full store can still be read, and the save in it must still load (2026-12-09:
 * a failed write probe used to hide the save and start a new game). A failed write is reported where it
 * happens (saveGame returns false).
 */
export function browserStore(): KeyValueStore | null {
  try {
    const store = window.localStorage;
    store.getItem(SAVE_KEY);
    return store;
  } catch {
    return null;
  }
}
