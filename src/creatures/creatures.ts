import type { ElementType } from './elements';

/**
 * A kind of creature: what every Dragon, Sharky, or Rhino has in common.
 * Individual creatures the player owns are `Creature`s (see creature.ts).
 *
 * To add a creature, copy one of the entries below, give it a new id, and
 * list four move ids from moves.ts. The tests will catch typos.
 */
export interface CreatureSpecies {
  /** Stable unique id, also used for save data. */
  id: string;
  name: string;
  type: ElementType;
  /** Ids of the moves this creature knows. See moves.ts. */
  moveIds: readonly string[];
  /** Level a new creature of this kind starts at. Level is also its max health. */
  startingLevel: number;
  /** Attack skill a new creature of this kind starts with. */
  startingAttack: number;
}

/** Every creature in the game, copied from the "Creatures" sheet of creatures.xlsx. */
export const CREATURES: readonly CreatureSpecies[] = [
  {
    id: 'dragon',
    name: 'Dragon',
    type: 'fire',
    moveIds: ['baby-nuke', 'flamethrower', 'fire-slice', 'flare-gun'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'sharky',
    name: 'Sharky',
    type: 'water',
    moveIds: ['tsunami', 'water-blast', 'bubble-bazooka', 'sudz'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'rhino',
    name: 'Rhino',
    type: 'earth',
    moveIds: ['earthquake', 'mud-blitz', 'ground-pound', 'takedown'],
    startingLevel: 5,
    startingAttack: 5,
  },
];

/** The creatures the player can choose from at the start of the game. */
export const STARTER_IDS: readonly string[] = ['dragon', 'sharky', 'rhino'];

/** Looks up a creature by id. Throws if it doesn't exist, which means a typo in the data. */
export function getSpecies(id: string): CreatureSpecies {
  const species = CREATURES.find((c) => c.id === id);
  if (!species) throw new Error(`Unknown creature: ${id}`);
  return species;
}
