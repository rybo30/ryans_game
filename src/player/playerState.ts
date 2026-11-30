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
