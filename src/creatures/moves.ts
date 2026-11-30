import type { ElementType } from './elements';

/**
 * A move a creature can use. Percentages are whole numbers (50 means 50%)
 * so damage math stays exact.
 */
export interface MoveDefinition {
  /** Stable unique id, used by creatures to list their moves. */
  id: string;
  name: string;
  type: ElementType;
  /** Chance the move hits, from 1 to 100. */
  accuracyPercent: number;
  /** How much of the attacker's attack skill becomes damage, from 1 to 100. */
  damagePercent: number;
  /** Whether the move can also be used out in the world, not just in battle. */
  usableOutsideBattle: boolean;
}

/** Every move in the game, copied from the "Types, Moves, & Ratings" sheet of creatures.xlsx. */
export const MOVES: readonly MoveDefinition[] = [
  // Fire
  { id: 'baby-nuke', name: 'Baby Nuke', type: 'fire', accuracyPercent: 50, damagePercent: 100, usableOutsideBattle: true },
  { id: 'flamethrower', name: 'Flamethrower', type: 'fire', accuracyPercent: 70, damagePercent: 60, usableOutsideBattle: false },
  { id: 'fire-slice', name: 'Fire Slice', type: 'fire', accuracyPercent: 75, damagePercent: 50, usableOutsideBattle: false },
  { id: 'flare-gun', name: 'Flare Gun', type: 'fire', accuracyPercent: 85, damagePercent: 20, usableOutsideBattle: false },

  // Water
  { id: 'tsunami', name: 'Tsunami', type: 'water', accuracyPercent: 50, damagePercent: 100, usableOutsideBattle: true },
  { id: 'water-blast', name: 'Water Blast', type: 'water', accuracyPercent: 70, damagePercent: 60, usableOutsideBattle: false },
  { id: 'bubble-bazooka', name: 'Bubble Bazooka', type: 'water', accuracyPercent: 75, damagePercent: 50, usableOutsideBattle: false },
  { id: 'sudz', name: 'Sudz', type: 'water', accuracyPercent: 85, damagePercent: 20, usableOutsideBattle: false },

  // Earth
  { id: 'earthquake', name: 'Earthquake', type: 'earth', accuracyPercent: 50, damagePercent: 100, usableOutsideBattle: true },
  { id: 'mud-blitz', name: 'Mud Blitz', type: 'earth', accuracyPercent: 70, damagePercent: 60, usableOutsideBattle: false },
  { id: 'ground-pound', name: 'Ground Pound', type: 'earth', accuracyPercent: 75, damagePercent: 50, usableOutsideBattle: false },
  { id: 'takedown', name: 'Takedown', type: 'earth', accuracyPercent: 85, damagePercent: 20, usableOutsideBattle: false },

  // Air (no Air creature yet)
  { id: 'tornado', name: 'Tornado', type: 'air', accuracyPercent: 50, damagePercent: 100, usableOutsideBattle: true },
  { id: 'speed-punch', name: 'Speed Punch', type: 'air', accuracyPercent: 70, damagePercent: 60, usableOutsideBattle: false },
  { id: 'air-slice', name: 'Air Slice', type: 'air', accuracyPercent: 75, damagePercent: 50, usableOutsideBattle: false },
  { id: 'frostbite', name: 'Frostbite', type: 'air', accuracyPercent: 85, damagePercent: 20, usableOutsideBattle: false },
];

/** Looks up a move by id. Throws if it doesn't exist, which means a typo in the data. */
export function getMove(id: string): MoveDefinition {
  const move = MOVES.find((m) => m.id === id);
  if (!move) throw new Error(`Unknown move: ${id}`);
  return move;
}
