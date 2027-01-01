import { parseSave, type SaveData } from './saveData';
import { assembleSave, isCollection, isSplitSave, PART_KEY_PREFIX, SALVAGED_PART_KEY_PREFIX, splitSave, type Json, type SplitSave } from './records';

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
  /** `salvaged` lists the parts that couldn't be read: they were replaced with empty ones and kept under SALVAGED_PART_KEY_PREFIX. */
  | { status: 'loaded'; save: SaveData; salvaged?: string[] }
  | { status: 'broken'; error: string };

/** The saved game exactly as it's stored, in one piece, before anything is upgraded; null if there is none, or it can't be read. */
export function storedSave(store: KeyValueStore): Json | null {
  try {
    const raw: unknown = JSON.parse(store.getItem(SAVE_KEY) ?? 'null');
    if (!isSplitSave(raw)) return raw as Json | null;
    const parts = Object.fromEntries(raw.parts.map((name) => [name, JSON.parse(store.getItem(PART_KEY_PREFIX + name) ?? 'null') as Json]));
    return assembleSave(raw, parts, new Set()) as Json;
  } catch {
    return null;
  }
}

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
  if (isSplitSave(raw)) return loadParts(store, raw, text);
  const result = parseSave(raw);
  return result.ok ? { status: 'loaded', save: result.save } : setAside(store, text, result.error);
}

/**
 * Loads a save that was split into parts (see records.ts). A part that can't be read is replaced with an empty
 * collection, and the game loads without it; the unreadable text is kept under SALVAGED_PART_KEY_PREFIX. If that
 * still fails, each readable part is tried on its own, so one bad part can be left out. If nothing works, the
 * main save is set aside as before.
 */
function loadParts(store: KeyValueStore, meta: Json & { parts: string[]; world: Json }, metaText: string): LoadResult {
  const parts: Record<string, Json> = {};
  const texts = new Map<string, string | null>();
  const unreadable = new Set<string>();
  for (const name of meta.parts) {
    const text = store.getItem(PART_KEY_PREFIX + name);
    texts.set(name, text);
    let value: unknown;
    try {
      value = text === null ? undefined : JSON.parse(text);
    } catch {
      value = undefined;
    }
    if (isCollection(value)) parts[name] = value;
    else unreadable.add(name);
  }

  const attempt = (dropped: Set<string>) => parseSave(assembleSave(meta, parts, dropped));
  let dropped = new Set(unreadable);
  let result = attempt(dropped);
  if (!result.ok) {
    for (const name of meta.parts) {
      if (unreadable.has(name)) continue;
      const trial = new Set([...unreadable, name]);
      const trialResult = attempt(trial);
      if (trialResult.ok) {
        dropped = trial;
        result = trialResult;
        break;
      }
    }
  }
  if (!result.ok) return setAside(store, metaText, result.error);

  for (const name of dropped) {
    const text = texts.get(name);
    if (text === null || text === undefined) continue;
    try {
      store.setItem(SALVAGED_PART_KEY_PREFIX + name, text);
    } catch {
      // Storage is full; the part stays where it was, and the next save will replace it.
    }
  }
  return dropped.size > 0 ? { status: 'loaded', save: result.save, salvaged: [...dropped] } : { status: 'loaded', save: result.save };
}

/** The stored save as one piece of text, whether or not it can be loaded; null if there is none. Parts that aren't readable text are kept as they are. */
export function rawSave(store: KeyValueStore): string | null {
  const text = store.getItem(SAVE_KEY);
  if (text === null) return null;
  let meta: unknown;
  try {
    meta = JSON.parse(text);
  } catch {
    return text;
  }
  if (!isSplitSave(meta)) return text;
  const parts: Record<string, Json> = {};
  const damaged: Record<string, string | null> = {};
  for (const name of meta.parts) {
    const part = store.getItem(PART_KEY_PREFIX + name);
    try {
      const value: unknown = JSON.parse(part ?? '');
      if (!isCollection(value)) throw new Error('Not a collection');
      parts[name] = value;
    } catch {
      damaged[name] = part;
    }
  }
  const { parts: _list, ...whole } = assembleSave(meta, parts, new Set(Object.keys(damaged))) as Json;
  return JSON.stringify(Object.keys(damaged).length > 0 ? { ...whole, damaged } : whole);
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

/**
 * Writes the save: the parts first, then the main save that lists them. If the browser refuses any write, the
 * parts already written are put back as they were, so the stored save never mixes old and new parts. Returns
 * false if the browser refused (e.g. storage full or disabled).
 */
export function saveGame(store: KeyValueStore, save: SaveData): boolean {
  const split: SplitSave = splitSave(save);
  const written = new Map<string, string | null>();
  const writes: [string, string][] = [
    ...Object.entries(split.parts).map(([name, value]) => [PART_KEY_PREFIX + name, JSON.stringify(value)] as [string, string]),
    [SAVE_KEY, JSON.stringify(split.meta)],
  ];
  try {
    for (const [key, value] of writes) {
      written.set(key, store.getItem(key));
      store.setItem(key, value);
    }
    return true;
  } catch {
    for (const [key, old] of written) {
      try {
        if (old === null) store.removeItem(key);
        else store.setItem(key, old);
      } catch {
        // Nothing more can be done if the browser refuses even the restore.
      }
    }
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

/** The key a saved game's contents are kept under. */
export const savedGameKey = (id: string): string => SAVED_GAME_PREFIX + id;

export interface SavedGameInfo {
  id: string;
  label: string;
  savedAt: string;
  /** Kept by the game itself as you play: only the newest few are. */
  auto?: true;
  /** A save that couldn't be loaded when it was kept. A later version may be able to. */
  unreadable?: true;
}

/** A short name for a snapshot, e.g. "Ryan · Day 12, 5/12/2026, 14:03" (no name for games from before the character screen). */
export function savedGameLabel(save: SaveData): string {
  const when = `Day ${save.world.day}, ${new Date(save.savedAt).toLocaleString()}`;
  return save.character ? `${save.character.name} · ${when}` : when;
}

/** Names a new saved game, with an id nothing in `taken` has. */
export function newSavedGame(save: SaveData, taken: ReadonlySet<string>): SavedGameInfo {
  let id = String(Date.now());
  while (taken.has(id)) id = `${id}-`;
  return { id, label: savedGameLabel(save), savedAt: save.savedAt };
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
  const info = newSavedGame(save, new Set(index.map((g) => g.id)));
  const { id } = info;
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
