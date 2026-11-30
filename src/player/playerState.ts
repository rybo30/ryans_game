import { createCreature, type Creature } from '../creatures/creature';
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

/** The creature that fights when a battle starts: the first one in the party. */
export function leadCreature(state: PlayerState): Creature | null {
  return state.party[0] ?? null;
}

/** The player's state with the lead creature replaced, e.g. after a battle. */
export function updateLeadCreature(state: PlayerState, creature: Creature): PlayerState {
  if (!hasStarter(state)) throw new Error('The player has no creatures');
  return { ...state, party: [creature, ...state.party.slice(1)] };
}

/** Whether any creature in the party is hurt. */
export function partyNeedsHealing(state: PlayerState): boolean {
  return state.party.some((c) => c.health < c.level);
}

/** Every creature in the party back to full health. */
export function healParty(state: PlayerState): PlayerState {
  return { ...state, party: state.party.map((c) => ({ ...c, health: c.level })) };
}
