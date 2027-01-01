/**
 * Where the game keeps its saves in the browser (2026-12-24): IndexedDB, which holds hundreds of megabytes, because a
 * county a few years old outgrew localStorage's 5 or so.
 *
 * The game being played is read into memory once, when the page opens, so the rest of the game can go on reading and
 * writing it without waiting (`KeyValueStore`). Writes made together go to the database together, all or nothing, a
 * moment later; `flush` waits for them. Kept copies are read only when asked for, and are stored compressed. The game
 * being played is not, because compressing takes time a closing tab doesn't have.
 *
 * Saves from before are copied over from localStorage the first time, and the originals are left there. Where IndexedDB
 * can't be used at all, the game saves in localStorage as it used to.
 */

import { parseSave, SAVE_VERSION, type SaveData } from './saveData';
import {
  archiveGame,
  browserStore,
  deleteSavedGame,
  listSavedGames,
  newSavedGame,
  readSavedGame,
  savedGameKey,
  storedSave,
  SAVED_GAME_INDEX_KEY,
  type KeyValueStore,
  type LoadResult,
  type SavedGameInfo,
} from './storage';

export interface GameStore extends KeyValueStore {
  /** Waits for everything written so far. False if the browser refused any of it since the last flush. */
  flush(): Promise<boolean>;
  /** Called when a write made in the background is refused. */
  onWriteFailed: (() => void) | null;
  /** The kept copies, newest first. */
  listCopies(): Promise<SavedGameInfo[]>;
  /** Keeps a copy of a game. Null if the browser refused, in which case nothing was changed. */
  keepCopy(save: SaveData): Promise<SavedGameInfo | null>;
  /**
   * Keeps an automatic copy, once it's sure the copy can be loaded again, and drops the oldest automatic ones. Copies
   * the player kept are never dropped. If this game couldn't be loaded again, nothing changes and `unreadable` says why.
   */
  autoCopy(save: SaveData): Promise<AutoCopyResult>;
  /** Keeps a save that can't be loaded, as text. False if the browser refused. */
  keepUnreadable(text: string): Promise<boolean>;
  readCopy(id: string): Promise<LoadResult>;
  /** False if the browser refused. */
  deleteCopy(id: string): Promise<boolean>;
}

export type AutoCopyResult = { kept: boolean; unreadable?: string };

/** How many automatic copies are kept. */
export const AUTO_COPIES = 5;

/** Why a game about to be stored couldn't be loaded again, or null if it could. */
function whyUnreadable(text: string): string | null {
  const result = parseSave(JSON.parse(text));
  return result.ok ? null : result.error;
}

// --- the database, as little of it as the game needs (tests use one in memory) ---

/** `game`: the game being played, by key. `copyInfo` and `copies`: the kept copies' names and contents, by id. */
export type Table = 'game' | 'copyInfo' | 'copies';
const TABLES: readonly Table[] = ['game', 'copyInfo', 'copies'];

export interface Change {
  table: Table;
  key: string;
  /** What to store; undefined deletes the key. */
  value: unknown;
}

export interface Database {
  getAll(table: Table): Promise<[string, unknown][]>;
  get(table: Table, key: string): Promise<unknown>;
  /** Makes all the changes, or (rejecting) none of them. Must start before it returns, so a closing tab still saves. */
  write(changes: readonly Change[]): Promise<void>;
}

// --- compression ---

async function through(data: BlobPart, stream: CompressionStream | DecompressionStream): Promise<Response> {
  return new Response(new Blob([data]).stream().pipeThrough(stream));
}

/** Text squeezed to about an eighth of its size, or the text itself in a browser that can't. */
export async function packed(text: string): Promise<ArrayBuffer | string> {
  if (typeof CompressionStream === 'undefined') return text;
  return (await through(text, new CompressionStream('gzip'))).arrayBuffer();
}

export async function unpacked(value: unknown): Promise<string> {
  if (typeof value === 'string') return value;
  if (value instanceof ArrayBuffer) return (await through(value, new DecompressionStream('gzip'))).text();
  throw new Error('Not a stored save');
}

// --- the store on a database ---

/** Marks that the old saves have been copied over: in the database, and in localStorage so a database that won't open isn't mistaken for a new player's. */
export const MOVED_KEY = 'ryans-game/moved-to-database';
const KEY_PREFIX = 'ryans-game/';

export class DatabaseStore implements GameStore {
  onWriteFailed: (() => void) | null = null;
  private pending = new Map<string, string | undefined>();
  private lastWrite: Promise<void> = Promise.resolve();
  private failed = false;

  private constructor(
    private readonly db: Database,
    private readonly game: Map<string, string>,
  ) {}

  static async open(db: Database): Promise<DatabaseStore> {
    const entries = await db.getAll('game');
    return new DatabaseStore(db, new Map(entries.filter((e): e is [string, string] => typeof e[1] === 'string')));
  }

  getItem(key: string): string | null {
    return this.game.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.game.set(key, value);
    this.queue(key, value);
  }

  removeItem(key: string): void {
    this.game.delete(key);
    this.queue(key, undefined);
  }

  /** Changes made in one go are written together, as soon as the code making them is done. */
  private queue(key: string, value: string | undefined): void {
    if (this.pending.size === 0) queueMicrotask(() => this.writePending());
    this.pending.set(key, value);
  }

  private writePending(): void {
    if (this.pending.size === 0) return;
    const changes = [...this.pending].map(([key, value]): Change => ({ table: 'game', key, value }));
    this.pending = new Map();
    const written = this.db.write(changes).catch(() => {
      this.failed = true;
      this.onWriteFailed?.();
    });
    this.lastWrite = Promise.all([this.lastWrite, written]).then(() => undefined);
  }

  async flush(): Promise<boolean> {
    this.writePending();
    await this.lastWrite;
    const ok = !this.failed;
    this.failed = false;
    return ok;
  }

  async listCopies(): Promise<SavedGameInfo[]> {
    const infos = (await this.db.getAll('copyInfo')).map(([, info]) => info as SavedGameInfo);
    return infos.sort((a, b) => (a.id < b.id ? 1 : -1));
  }

  async keepCopy(save: SaveData): Promise<SavedGameInfo | null> {
    try {
      const text = JSON.stringify(save);
      const info = newSavedGame(save, new Set((await this.db.getAll('copyInfo')).map(([id]) => id)));
      await this.db.write(copyChanges(info, await packed(text)));
      return info;
    } catch {
      return null;
    }
  }

  async autoCopy(save: SaveData): Promise<AutoCopyResult> {
    const text = JSON.stringify(save);
    const unreadable = whyUnreadable(text);
    if (unreadable !== null) return { kept: false, unreadable };
    try {
      const copies = await this.listCopies();
      const named = newSavedGame(save, new Set(copies.map((c) => c.id)));
      const info: SavedGameInfo = { ...named, label: `Automatic: ${named.label}`, auto: true };
      const old = copies.filter((c) => c.auto).slice(AUTO_COPIES - 1);
      await this.db.write([...copyChanges(info, await packed(text)), ...old.flatMap((c) => copyChanges(c, undefined))]);
      return { kept: true };
    } catch {
      return { kept: false };
    }
  }

  /**
   * Keeps an untouched copy of a game from an older version of the save file, before loading it upgrades it: an upgrade
   * can move a whole town (v34), and can't be undone. Once for each such game. Returns whether it kept one.
   */
  async keepBeforeUpgrade(): Promise<boolean> {
    const old = storedSave(this);
    if (!old || typeof old.version !== 'number' || old.version >= SAVE_VERSION) return false;
    try {
      const savedAt = typeof old.savedAt === 'string' ? old.savedAt : new Date().toISOString();
      const id = `${Date.parse(savedAt) || 0}-before-v${SAVE_VERSION}`;
      if ((await this.db.get('copyInfo', id)) !== undefined) return false;
      const info: SavedGameInfo = { id, label: `Before the update, ${new Date(savedAt).toLocaleString()}`, savedAt };
      await this.db.write(copyChanges(info, await packed(JSON.stringify(old))));
      return true;
    } catch {
      return false;
    }
  }

  async keepUnreadable(text: string): Promise<boolean> {
    try {
      const savedAt = new Date();
      const id = `${savedAt.getTime()}-unreadable`;
      const info: SavedGameInfo = { id, label: `Couldn't be loaded, kept ${savedAt.toLocaleString()}`, savedAt: savedAt.toISOString(), unreadable: true };
      await this.db.write(copyChanges(info, await packed(text)));
      return true;
    } catch {
      return false;
    }
  }

  async readCopy(id: string): Promise<LoadResult> {
    try {
      const stored = await this.db.get('copies', id);
      if (stored === undefined) return { status: 'none' };
      const result = parseSave(JSON.parse(await unpacked(stored)));
      return result.ok ? { status: 'loaded', save: result.save } : { status: 'broken', error: result.error };
    } catch {
      return { status: 'broken', error: "Saved game can't be read" };
    }
  }

  async deleteCopy(id: string): Promise<boolean> {
    try {
      await this.db.write(copyChanges({ id }, undefined));
      return true;
    } catch {
      return false;
    }
  }
}

function copyChanges(info: SavedGameInfo | { id: string }, contents: unknown): Change[] {
  return [
    { table: 'copyInfo', key: info.id, value: contents === undefined ? undefined : info },
    { table: 'copies', key: info.id, value: contents },
  ];
}

/**
 * Copies the saves an older version of the game left in localStorage into the database, once: all of them or none. The
 * originals stay where they are.
 */
export async function moveOldSaves(db: Database, old: KeyValueStore & { keys(): string[] }): Promise<void> {
  if ((await db.get('game', MOVED_KEY)) === undefined) {
    const changes: Change[] = [{ table: 'game', key: MOVED_KEY, value: 'yes' }];
    const copies = listSavedGames(old);
    const copyKeys = new Set([SAVED_GAME_INDEX_KEY, ...copies.map((c) => savedGameKey(c.id))]);
    for (const info of copies) {
      const text = old.getItem(savedGameKey(info.id));
      if (text !== null) changes.push(...copyChanges(info, await packed(text)));
    }
    for (const key of old.keys()) {
      const text = old.getItem(key);
      if (key.startsWith(KEY_PREFIX) && key !== MOVED_KEY && !copyKeys.has(key) && text !== null) changes.push({ table: 'game', key, value: text });
    }
    await db.write(changes);
  }
  try {
    if (old.getItem(MOVED_KEY) === null) old.setItem(MOVED_KEY, 'yes');
  } catch {
    // localStorage is full. The mark only matters if the database ever fails to open.
  }
}

// --- localStorage, for browsers without IndexedDB ---

export class LocalStore implements GameStore {
  onWriteFailed: (() => void) | null = null;
  constructor(private readonly store: KeyValueStore) {}
  getItem = (key: string) => this.store.getItem(key);
  setItem = (key: string, value: string) => this.store.setItem(key, value);
  removeItem = (key: string) => this.store.removeItem(key);
  flush = async () => true;
  listCopies = async () => listSavedGames(this.store);
  keepCopy = async (save: SaveData) => archiveGame(this.store, save);
  // (There's no room for automatic copies here, but the game is still checked.)
  autoCopy = async (save: SaveData) => {
    const unreadable = whyUnreadable(JSON.stringify(save));
    return { kept: false, ...(unreadable !== null ? { unreadable } : {}) };
  };
  keepUnreadable = async (text: string) => {
    try {
      this.store.setItem(`${KEY_PREFIX}unreadable-save/${Date.now()}`, text);
      return true;
    } catch {
      return false;
    }
  };
  readCopy = async (id: string) => readSavedGame(this.store, id);
  deleteCopy = async (id: string) => {
    deleteSavedGame(this.store, id);
    return this.store.getItem(savedGameKey(id)) === null;
  };
}

// --- IndexedDB itself ---

const DATABASE_NAME = 'ryans-game';
/** A database that hasn't opened by now isn't going to. */
const OPEN_TIMEOUT_MS = 8000;

function answer<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function openIndexedDb(): Promise<Database> {
  const opening = indexedDB.open(DATABASE_NAME, 1);
  opening.onupgradeneeded = () => {
    for (const table of TABLES) opening.result.createObjectStore(table);
  };
  const db = await Promise.race([
    answer(opening),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('The database took too long to open')), OPEN_TIMEOUT_MS)),
  ]);
  return {
    async getAll(table) {
      const store = db.transaction(table).objectStore(table);
      const [keys, values] = await Promise.all([answer(store.getAllKeys()), answer(store.getAll())]);
      return keys.map((key, i) => [String(key), values[i]]);
    },
    get: async (table, key) => answer(db.transaction(table).objectStore(table).get(key)),
    write: (changes) =>
      new Promise((resolve, reject) => {
        const work = db.transaction([...new Set(changes.map((c) => c.table))], 'readwrite');
        work.oncomplete = () => resolve();
        work.onabort = () => reject(work.error);
        for (const { table, key, value } of changes) {
          if (value === undefined) work.objectStore(table).delete(key);
          else work.objectStore(table).put(value, key);
        }
        // Don't wait to be asked: the tab may be closing.
        work.commit?.();
      }),
  };
}

let opened: GameStore | null = null;
let savesUnreachable = false;

/** Opens the browser's storage. Called once, before the game starts. */
export async function openGameStore(): Promise<void> {
  const local = browserStore();
  try {
    const db = await openIndexedDb();
    if (local) await moveOldSaves(db, { getItem: (k) => local.getItem(k), setItem: (k, v) => local.setItem(k, v), removeItem: (k) => local.removeItem(k), keys: () => Object.keys(window.localStorage) });
    const store = await DatabaseStore.open(db);
    await store.keepBeforeUpgrade();
    opened = store;
  } catch {
    // Once the saves have moved, those left in localStorage are old ones: loading them would look like lost progress.
    savesUnreachable = local?.getItem(MOVED_KEY) != null;
    opened = local && !savesUnreachable ? new LocalStore(local) : null;
  }
}

/** Where the game is saved, once `openGameStore` has finished; null if the browser blocks storage. */
export function gameStore(): GameStore | null {
  return opened;
}

/** True if this player has saves, but the browser wouldn't open them this time. */
export function areSavesUnreachable(): boolean {
  return savesUnreachable;
}
