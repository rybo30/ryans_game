import { afterEach, describe, expect, it } from 'vitest';
import { browserStore, loadGame, SAVE_KEY, saveGame, type KeyValueStore } from './storage';
import { SAVE_VERSION } from './saveData';

/** A store that is full: it can be read, but every write fails (as when the browser's quota is used up). */
class FullStore implements KeyValueStore {
  constructor(private items: Map<string, string>) {}
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(): void {
    throw new Error('QuotaExceededError');
  }
  removeItem(): void {
    throw new Error('QuotaExceededError');
  }
}

const globals = globalThis as { window?: unknown };
afterEach(() => {
  delete globals.window;
});

describe('a full browser store', () => {
  it('still loads the saved game, and reports the failed write when saving', () => {
    const items = new Map<string, string>();
    const save = { version: SAVE_VERSION, savedAt: '2026-12-09T00:00:00.000Z', mapId: 'm', map: ['.'], player: { x: 0, y: 0, facing: 'left' }, npcs: {}, world: {} };
    items.set(SAVE_KEY, JSON.stringify(save));
    const store = new FullStore(items);
    globals.window = { localStorage: store };
    expect(browserStore()).toBe(store);
    expect(loadGame(store).status).not.toBe('none');
    expect(saveGame(store, save as never)).toBe(false);
  });

  it('is treated as blocked only when the browser refuses to give storage at all', () => {
    globals.window = {
      get localStorage(): never {
        throw new Error('SecurityError');
      },
    };
    expect(browserStore()).toBeNull();
  });
});
