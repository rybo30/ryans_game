import { createCreature, isKnockedOut, type Creature } from '../creatures/creature';
import { STARTER_IDS, getSpecies } from '../creatures/creatures';

/**
 * Everything the game tracks about the player apart from where they are on
 * the map. Contains no Phaser code so it can later be saved and shared with
 * a server.
 */
export interface PlayerState {
  /** The creatures travelling with the player, in order. */
  party: readonly Creature[];
}

export function createPlayerState(): PlayerState {
  return { party: [] };
}

export function hasStarter(state: PlayerState): boolean {
  return state.party.length > 0;
}

/** The player's state after picking their first creature. */
export function chooseStarter(state: PlayerState, speciesId: string): PlayerState {
  if (hasStarter(state)) throw new Error('The player already has a starter');
  if (!STARTER_IDS.includes(speciesId)) throw new Error(`${speciesId} is not a starter`);
  return { ...state, party: [createCreature(getSpecies(speciesId))] };
}

/** The player's state with another starter, after dying and coming back: it goes in front of any Legendaries they kept. */
export function anotherStarter(state: PlayerState, speciesId: string): PlayerState {
  if (isPartyFull(state)) throw new Error('The party is full');
  if (!STARTER_IDS.includes(speciesId)) throw new Error(`${speciesId} is not a starter`);
  return { ...state, party: [createCreature(getSpecies(speciesId)), ...state.party] };
}

/** The most creatures the player can have with them. */
export const MAX_PARTY_SIZE = 6;

export function isPartyFull(state: PlayerState): boolean {
  return state.party.length >= MAX_PARTY_SIZE;
}

/** The player's state with a new creature added to the end of the party. */
export function addToParty(state: PlayerState, creature: Creature): PlayerState {
  if (isPartyFull(state)) throw new Error('The party is full');
  return { ...state, party: [...state.party, creature] };
}

/**
 * Index of the creature that fights when a battle starts: the first one in
 * the party that isn't knocked out. -1 if none can fight.
 */
export function fighterIndex(state: PlayerState): number {
  return state.party.findIndex((c) => !isKnockedOut(c));
}

/** The player's state with one party creature replaced, e.g. after a battle. */
export function updatePartyCreature(state: PlayerState, index: number, creature: Creature): PlayerState {
  if (index < 0 || index >= state.party.length) throw new Error(`No party creature at ${index}`);
  return { ...state, party: state.party.map((c, i) => (i === index ? creature : c)) };
}

/** Whether any creature in the party is hurt. */
export function partyNeedsHealing(state: PlayerState): boolean {
  return state.party.some((c) => c.health < c.level);
}

/** Every creature in the party back to full health. */
export function healParty(state: PlayerState): PlayerState {
  return { ...state, party: state.party.map((c) => ({ ...c, health: c.level })) };
}
