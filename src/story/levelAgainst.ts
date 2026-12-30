/** How strong to make a fight that keeps pace with the player's team (campaign.ts). */

import type { Creature } from '../creatures/creature';

/** However weak the rest of the player's team, each of their best four counts for at least this much of the strongest. */
const LEAST_COUNTED = 0.85;

/** The level that's this many times the average of the player's best four (so bringing one giant and three babies fools nobody). */
export function levelAgainst(party: readonly Creature[], strength: number): number {
  const levels = party.map((c) => c.level).sort((a, b) => b - a);
  const strongest = levels[0] ?? 1;
  const best = [0, 1, 2, 3].map((i) => Math.max(levels[i] ?? 0, strongest * LEAST_COUNTED));
  return Math.max(3, Math.round((best.reduce((sum, n) => sum + n, 0) / best.length) * strength));
}
