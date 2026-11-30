import { describe, expect, it } from 'vitest';
import { TEST_MAP } from '../world/testMap';
import { parseAsciiMap } from '../world/tiles';
import { parseSave, SAVE_VERSION, savedGrid, type SaveData } from './saveData';
import { BROKEN_SAVE_KEY, deleteSave, loadGame, SAVE_KEY, saveGame, type KeyValueStore } from './storage';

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
  it('accepts a valid save unchanged', () => {
    expect(parseSave(validSave())).toEqual({ ok: true, save: validSave() });
  });

  it('survives a round trip through JSON', () => {
    expect(parseSave(JSON.parse(JSON.stringify(validSave())))).toEqual({ ok: true, save: validSave() });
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
  ];
  for (const [what, breakIt] of broken) {
    it(`rejects ${what}`, () => {
      const save = structuredClone(validSave()) as Record<string, any>;
      breakIt(save);
      expect(parseSave(save).ok).toBe(false);
    });
  }

  it('ignores unknown extra fields', () => {
    const result = parseSave({ ...validSave(), somethingNew: true });
    expect(result).toEqual({ ok: true, save: validSave() });
  });
});

describe('savedGrid', () => {
  const current = parseAsciiMap(TEST_MAP);

  it('uses the saved map when it matches the current map', () => {
    const save = { ...validSave(), map: [...TEST_MAP] };
    expect(savedGrid(save, 'test-map', current)).toEqual(current);
  });

  it('ignores the saved map if the map has changed size or is a different map', () => {
    expect(savedGrid(validSave(), 'test-map', current)).toBeNull();
    expect(savedGrid({ ...validSave(), map: [...TEST_MAP] }, 'other-map', current)).toBeNull();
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

  it('moves a corrupted save aside instead of deleting it', () => {
    const store = new MemoryStore();
    store.setItem(SAVE_KEY, '{not json');
    const result = loadGame(store);
    expect(result.status).toBe('broken');
    expect(store.getItem(SAVE_KEY)).toBeNull();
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
