import { describe, expect, it } from 'vitest';
import { STARTER_IDS } from '../creatures/creatures';
import type { Creature } from '../creatures/creature';
import {
  addToParty,
  chooseStarter,
  createPlayerState,
  fighterIndex,
  hasStarter,
  healParty,
  isPartyFull,
  MAX_PARTY_SIZE,
  partyNeedsHealing,
  updatePartyCreature,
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

describe('party', () => {
  const withDragon = chooseStarter(createPlayerState(), 'dragon');
  const rhino: Creature = { speciesId: 'rhino', level: 4, attack: 3, health: 2 };

  it('adds recruits to the end, keeping their current health', () => {
    const after = addToParty(withDragon, rhino);
    expect(after.party.map((c) => c.speciesId)).toEqual(['dragon', 'rhino']);
    expect(after.party[1].health).toBe(2);
    expect(withDragon.party).toHaveLength(1);
  });

  it(`holds at most ${MAX_PARTY_SIZE} creatures`, () => {
    let state = withDragon;
    while (!isPartyFull(state)) state = addToParty(state, rhino);
    expect(state.party).toHaveLength(MAX_PARTY_SIZE);
    expect(() => addToParty(state, rhino)).toThrow();
  });

  it('the first creature that can still fight is the fighter', () => {
    expect(fighterIndex(createPlayerState())).toBe(-1);
    const two = addToParty(withDragon, rhino);
    expect(fighterIndex(two)).toBe(0);
    const firstOut = updatePartyCreature(two, 0, { ...two.party[0], health: 0 });
    expect(fighterIndex(firstOut)).toBe(1);
    const bothOut = updatePartyCreature(firstOut, 1, { ...rhino, health: 0 });
    expect(fighterIndex(bothOut)).toBe(-1);
  });

  it('can replace one creature without touching the others', () => {
    const two = addToParty(withDragon, rhino);
    const after = updatePartyCreature(two, 1, { ...rhino, health: 4 });
    expect(after.party[0]).toEqual(two.party[0]);
    expect(after.party[1].health).toBe(4);
    expect(() => updatePartyCreature(two, 5, rhino)).toThrow();
  });

  it('knows when the party needs healing and heals everyone', () => {
    expect(partyNeedsHealing(withDragon)).toBe(false);
    const hurt = addToParty(withDragon, rhino);
    expect(partyNeedsHealing(hurt)).toBe(true);
    const healed = healParty(hurt);
    expect(healed.party.map((c) => c.health)).toEqual([5, 4]);
    expect(partyNeedsHealing(healed)).toBe(false);
  });
});
