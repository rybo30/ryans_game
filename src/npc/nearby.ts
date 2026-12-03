/**
 * Who is drawn on the map. The simulation runs everyone in every town every
 * day; only the people near the player are drawn as sprites, so a world of
 * many towns costs no more to draw than a world of one.
 *
 * Someone is drawn once the place they spend their day (their work, or a
 * spot they like) is within `showWithinTiles` of the player, and stops
 * being drawn once they're more than `hideBeyondTiles` away. The gap
 * between the two keeps people from popping in and out at the edge. Only
 * the people of towns near the player are looked at, so a world of a
 * thousand towns is no slower to check than a world of one.
 */

import { isPlayer } from '../simulation/people';
import type { WorldState } from '../simulation/world';
import { buildingById, WORLD_LAYOUT } from '../world/worldMap';
import { dayBuildingOf, haunt } from './townsfolk';

export const NEARBY_RULES = {
  /** A town is in view when the player is this close to it (in tiles). */
  showWithinTiles: 48,
  /** A townsperson stops being drawn this far from the player (in tiles). */
  hideBeyondTiles: 72,
} as const;

type Tile = { x: number; y: number };

/** How far a tile is from a rectangle (0 inside it), in tiles. */
function distanceToRect(tile: Tile, rect: { x: number; y: number; width: number; height: number }): number {
  const dx = Math.max(rect.x - tile.x, 0, tile.x - (rect.x + rect.width - 1));
  const dy = Math.max(rect.y - tile.y, 0, tile.y - (rect.y + rect.height - 1));
  return Math.hypot(dx, dy);
}

/** The world's towns that are in view from a tile, sorted. */
export function townsNear(tile: Tile, towns: readonly string[]): string[] {
  return towns
    .filter((id) => {
      const piece = WORLD_LAYOUT.find((p) => p.id === id);
      if (!piece) return false;
      const rect = { x: piece.at.x, y: piece.at.y, width: piece.rows[0]?.length ?? 0, height: piece.rows.length };
      return distanceToRect(tile, rect) <= NEARBY_RULES.showWithinTiles;
    })
    .sort();
}

/** Whether a sprite at `tile` is too far from the player to keep drawing. */
export function tooFarToDraw(player: Tile, tile: Tile): boolean {
  return Math.hypot(player.x - tile.x, player.y - tile.y) > NEARBY_RULES.hideBeyondTiles;
}

/** Where someone spends their day (the door they'd be drawn near): their workplace or haunt, or null if neither. */
export function dayDoorOf(id: string, world: WorldState): Tile | null {
  const person = world.people[id];
  const building = dayBuildingOf(id, world) ?? haunt(id, person.townId);
  return building ? buildingById(building).door : null;
}

/**
 * Everyone who should be drawn and isn't yet: people of the towns near the
 * player whose day is spent within view (leaving out the hand-written NPCs,
 * who are always drawn).
 */
export function peopleToShow(world: WorldState, player: Tile, shown: ReadonlySet<string>, authored: ReadonlySet<string>): string[] {
  // Only the people of towns near the player can be near them.
  const towns = new Set(townsNear(player, world.towns));
  return Object.keys(world.people)
    .sort()
    .filter((id) => {
      // The player is drawn as themselves, never as one of the townsfolk.
      if (shown.has(id) || authored.has(id) || isPlayer(id) || !towns.has(world.people[id].townId)) return false;
      const door = dayDoorOf(id, world);
      return door !== null && Math.hypot(door.x - player.x, door.y - player.y) <= NEARBY_RULES.showWithinTiles;
    });
}
