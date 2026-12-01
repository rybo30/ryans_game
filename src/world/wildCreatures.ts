import { inTown } from './worldMap';

/**
 * Places in the world where a wild creature can be found. Each time one
 * appears, its kind is picked at random from `speciesIds`.
 */
export interface WildSpawn {
  /** Stable unique id. */
  id: string;
  /** Tile the creature stands on. */
  tile: { x: number; y: number };
  /** Kinds of creature that can appear here. See creatures.ts. */
  speciesIds: readonly string[];
  /** Level (max health) and attack skill of creatures that appear here. */
  level: number;
  attack: number;
  /** Seconds after being beaten before a new creature appears. */
  respawnSeconds: number;
}

export const WILD_SPAWNS: readonly WildSpawn[] = [
  {
    // The empty lot beside Marta's shop, where her eggs were found.
    id: 'empty-lot',
    tile: inTown('tin-street', 35, 6),
    speciesIds: ['dragon', 'sharky', 'rhino'],
    level: 4,
    attack: 3,
    respawnSeconds: 10,
  },
];

/** Picks which kind of creature appears at a spawn. */
export function pickWildSpecies(spawn: WildSpawn, random: () => number = Math.random): string {
  const { speciesIds } = spawn;
  return speciesIds[Math.min(Math.floor(random() * speciesIds.length), speciesIds.length - 1)];
}
