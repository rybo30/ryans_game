/**
 * Buildings, found in a map's text. A building is a block of wall (`#`)
 * with exactly one door, and the door's letter says what kind of building
 * it is:
 *
 *   s  storefront door (a business that can trade)
 *   h  home door (where people live)
 *   b  barn door (a farm, which works the town's fields)
 *   w  warehouse door (a distributor, which moves food from farms to shops)
 *   d  depot door (a city block's depot, which takes in the trucks and supplies the shops nearby)
 *   m  mine head (a mining town's mine, which digs its raw material)
 *   k  factory door (a small suburb's factory, which makes fine goods from a material)
 *   c  municipal building door (the town's council hall: owned by the council, never for sale)
 *
 * Doors look and walk like path. Keeping buildings in the map text means a
 * town is edited in one place: draw the walls, put a door letter in them,
 * and the game works out the rest.
 */

export type BuildingKind = 'home' | 'storefront' | 'farm' | 'warehouse' | 'depot' | 'mine' | 'factory' | 'arena' | 'council' | 'municipal';

/** Map letters for doors, and the kind of building each one marks. */
export const DOOR_CHARS: Readonly<Record<string, BuildingKind>> = {
  s: 'storefront',
  h: 'home',
  b: 'farm',
  w: 'warehouse',
  d: 'depot',
  m: 'mine',
  k: 'factory',
  a: 'arena',
  p: 'council',
  c: 'municipal',
};

export interface Building {
  /** Stable while the door stays put, e.g. "building-26-8". */
  id: string;
  kind: BuildingKind;
  /** The door tile, in tile coordinates. */
  door: { x: number; y: number };
  /** The smallest rectangle (in tiles) covering the building's walls and door. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The town-planning rules every town must follow. */
export const TOWN_RULES = {
  /** At least one storefront for every this many buildings (rounded down). */
  buildingsPerStorefront: 4,
} as const;

/**
 * Finds every building in a map's text rows. Throws with the tile position
 * if a door isn't set in a wall, a building has two doors, or a block of
 * wall has no door, so mistakes in a hand-edited map fail loudly.
 */
export function findBuildings(rows: readonly string[]): Building[] {
  const at = (x: number, y: number) => rows[y]?.[x];
  const isDoor = (ch: string | undefined) => ch !== undefined && DOOR_CHARS[ch] !== undefined;
  const isPart = (ch: string | undefined) => ch === '#' || isDoor(ch);
  const seen = new Set<string>();
  const buildings: Building[] = [];

  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      if (!isPart(at(x, y)) || seen.has(`${x},${y}`)) continue;

      // Everything joined to this tile (up, down, left, right) is the same building.
      const cells: { x: number; y: number }[] = [];
      const stack = [{ x, y }];
      seen.add(`${x},${y}`);
      while (stack.length > 0) {
        const cell = stack.pop()!;
        cells.push(cell);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = { x: cell.x + dx, y: cell.y + dy };
          const key = `${next.x},${next.y}`;
          if (!seen.has(key) && isPart(at(next.x, next.y))) {
            seen.add(key);
            stack.push(next);
          }
        }
      }

      const doors = cells.filter((c) => isDoor(at(c.x, c.y)));
      const doorList = doors.map((d) => `(${d.x}, ${d.y})`).join(' and ');
      if (doors.length === 0) throw new Error(`The building at (${x}, ${y}) has no door. Put an 's' or 'h' in its wall.`);
      if (doors.length > 1) throw new Error(`One building has ${doors.length} doors, at ${doorList}. A building needs exactly one.`);
      const door = doors[0];
      if (cells.length === 1) throw new Error(`The door at (${door.x}, ${door.y}) isn't set in a wall.`);

      const xs = cells.map((c) => c.x);
      const ys = cells.map((c) => c.y);
      const left = Math.min(...xs);
      const top = Math.min(...ys);
      buildings.push({
        id: `building-${door.x}-${door.y}`,
        kind: DOOR_CHARS[at(door.x, door.y)!],
        door: { x: door.x, y: door.y },
        x: left,
        y: top,
        width: Math.max(...xs) - left + 1,
        height: Math.max(...ys) - top + 1,
      });
    }
  }
  return buildings;
}

/** How many storefronts a town with this many buildings must have, at least. */
export function storefrontsRequired(buildingCount: number): number {
  return Math.floor(buildingCount / TOWN_RULES.buildingsPerStorefront);
}

/** Whether a set of buildings has enough storefronts. */
export function hasEnoughStorefronts(buildings: readonly Building[]): boolean {
  const storefronts = buildings.filter((b) => b.kind === 'storefront').length;
  return storefronts >= storefrontsRequired(buildings.length);
}
