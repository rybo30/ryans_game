import { describe, expect, it } from 'vitest';
import { STARTER_IDS } from '../creatures/creatures';
import {
  chooseStarter,
  createPlayerState,
  hasStarter,
  healParty,
  leadCreature,
  partyNeedsHealing,
  updateLeadCreature,
} from './playerState';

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

describe('party health', () => {
  const withDragon = chooseStarter(createPlayerState(), 'dragon');

  it('the lead creature is the first in the party', () => {
    expect(leadCreature(createPlayerState())).toBeNull();
    expect(leadCreature(withDragon)?.speciesId).toBe('dragon');
  });

  it('can replace the lead creature after a battle', () => {
    const hurt = { ...withDragon.party[0], health: 2 };
    const after = updateLeadCreature(withDragon, hurt);
    expect(after.party[0].health).toBe(2);
    expect(withDragon.party[0].health).toBe(5);
  });

  it('knows when the party needs healing and heals it', () => {
    expect(partyNeedsHealing(withDragon)).toBe(false);
    const hurt = updateLeadCreature(withDragon, { ...withDragon.party[0], health: 0 });
    expect(partyNeedsHealing(hurt)).toBe(true);
    const healed = healParty(hurt);
    expect(healed.party[0].health).toBe(healed.party[0].level);
    expect(partyNeedsHealing(healed)).toBe(false);
  });
});
