/**
 * How somebody leads the player somewhere (Chapter 3's councillor: the user,
 * 2026-12-29, was told "Follow me" by someone who then strolled off round
 * town for good). They walk just slower than the player, wait if the player
 * falls behind, and come and find them if they get lost. No Phaser code.
 */

type Tile = { x: number; y: number };

/** How fast they walk, as a share of the player's speed: never so fast they get away. */
export const LEADER_PACE = 0.9;
/** The player this far behind: they stop and wait... */
const WAITS_BEYOND_TILES = 7;
/** ...until the player is this near again. */
const GOES_ON_WITHIN_TILES = 5;
/** The player this far off has lost them: they come over. */
const LOST_BEYOND_TILES = 14;

export type LeadStep = 'lead' | 'wait' | 'come-over';

/** What the leader does now. `was`: what they were doing. */
export function leadStep(leader: Tile, player: Tile, goal: Tile, was: LeadStep): LeadStep {
  const apart = Math.hypot(leader.x - player.x, leader.y - player.y);
  if (was === 'come-over' && apart > GOES_ON_WITHIN_TILES) return 'come-over';
  // The player has gone on ahead: nothing to wait for.
  const ahead = Math.hypot(player.x - goal.x, player.y - goal.y) <= Math.hypot(leader.x - goal.x, leader.y - goal.y);
  if (ahead && apart <= LOST_BEYOND_TILES) return 'lead';
  if (apart > LOST_BEYOND_TILES) return 'come-over';
  return apart > (was === 'wait' ? GOES_ON_WITHIN_TILES : WAITS_BEYOND_TILES) ? 'wait' : 'lead';
}
