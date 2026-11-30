import { describe, expect, it } from 'vitest';
import { STARTER_IDS } from '../creatures/creatures';
import { chooseStarter, createPlayerState, hasStarter } from './playerState';

describe('player state', () => {
  it('starts with an empty party', () => {
    const state = createPlayerState();
    expect(state.party).toEqual([]);
    expect(hasStarter(state)).toBe(false);
  });

  for (const id of STARTER_IDS) {
    it(`can choose ${id} as a starter`, () => {
      const state = chooseStarter(createPlayerState(), id);
      expect(state.party).toHaveLength(1);
      expect(state.party[0].speciesId).toBe(id);
      expect(state.party[0].health).toBe(state.party[0].level);
      expect(hasStarter(state)).toBe(true);
    });
  }

  it("doesn't change the previous state", () => {
    const before = createPlayerState();
    chooseStarter(before, 'dragon');
    expect(before.party).toEqual([]);
  });

  it('only allows one starter', () => {
    const state = chooseStarter(createPlayerState(), 'dragon');
    expect(() => chooseStarter(state, 'sharky')).toThrow();
  });

  it('rejects creatures that are not starters', () => {
    expect(() => chooseStarter(createPlayerState(), 'not-a-creature')).toThrow();
  });
});
