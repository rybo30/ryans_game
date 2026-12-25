/**
 * How people come together for a scene without keeping the player waiting
 * (the user, 2026-12-24: it took over ten seconds for anyone to speak).
 * Whoever is off screen starts from just off it, and everyone walks fast
 * enough to be there in a moment. No Phaser code.
 */

type Tile = { x: number; y: number };

/** How long the longest walk to a scene should take. */
export const GATHER_MS = 1200;

/** The route, less the part nobody can see: it starts at the last tile off screen before they come into view. The first tile of `path` is where they stand. */
export function fromJustOffScreen(path: readonly Tile[], isSeen: (tile: Tile) => boolean): Tile[] {
  if (path.length === 0 || isSeen(path[0])) return [...path];
  let start = 0;
  while (start + 1 < path.length && !isSeen(path[start + 1])) start++;
  return path.slice(start);
}

/** How many times the usual walking speed gets someone along `steps` tiles in `GATHER_MS` (never slower than usual). */
export function gatherPace(steps: number, tilesPerSecond: number): number {
  return Math.max(1, steps / tilesPerSecond / (GATHER_MS / 1000));
}
