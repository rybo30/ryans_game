import { CREATURES } from '../creatures/creatures';
import { RESERVES } from './reserves';
import { CHAMBERS } from './chambers';
import { inTown } from './worldMap';
import { ROAMING_AREAS, spreadPoints, seededRandom, wildLevel, zoneArea, type Cell, type RoamingArea } from './wildRoaming';

/**
 * A group of wild creatures: one creature at each of its tiles at a time.
 * Each time one is beaten, a new one appears on the free tile farthest from
 * the player, after `respawnSeconds`.
 */
export interface WildSpawn {
  /** Stable unique id. */
  id: string;
  /** The tiles creatures are put down on. */
  tiles: readonly Cell[];
  /** The area they wander in, or null to stay on their tile. */
  area: RoamingArea | null;
  /** The share of creatures (0 to 1) that go into deep water (only in areas with deep water). */
  swimShare: number;
  /** Kinds of creature that can appear here. See creatures.ts. */
  speciesIds: readonly string[];
  /** Level range of creatures that appear here; each is picked at random within it. */
  level: { min: number; max: number };
  /** Attack skill: a fixed number, or 'level' to match the creature's level. */
  attack: number | 'level';
  /** Seconds after being beaten before a new creature appears. */
  respawnSeconds: number;
}

/** The levels of wild creatures in the reserves (the user's rule: 5 to 20; training can go higher). */
export const WILD_LEVELS = { min: 5, max: 20 } as const;

/** Seconds before a beaten creature in a reserve is replaced (at least 10, per the user, unless a reserve sets its own). */
const RESERVE_RESPAWN_SECONDS = 10;

/** The kinds of creature in an element's reserve (every kind, for the Great Forest). */
function speciesFor(element: 'fire' | 'water' | 'earth' | 'air' | 'all'): string[] {
  return CREATURES.filter((c) => element === 'all' || c.type === element).map((c) => c.id);
}

/**
 * Each reserve's creatures: its own element across the whole reserve, and
 * any zones' creatures (another element each), kept to their spot. A zone's
 * creatures come out of the reserve's count; the reserve's own have the rest.
 */
const reserveSpawns: WildSpawn[] = RESERVES.flatMap((reserve) => {
  const area = ROAMING_AREAS[reserve.id];
  const zones = reserve.zones ?? [];
  const respawnSeconds = reserve.respawnSeconds ?? RESERVE_RESPAWN_SECONDS;
  const own = reserve.spawnPoints - zones.reduce((sum, z) => sum + z.spawnPoints, 0);
  const zoneSpawns = zones.map((zone): WildSpawn => {
    const zoned = zoneArea(area, zone.id, (c) => zone.contains(c.x - reserve.at.x, c.y - reserve.at.y));
    return {
      id: zone.id,
      tiles: spreadPoints(zoned.land, zone.spawnPoints, seededRandom(`${zone.id}-spawns`)),
      area: zoned,
      swimShare: 0,
      speciesIds: speciesFor(zone.element),
      level: WILD_LEVELS,
      attack: 'level',
      respawnSeconds,
    };
  });
  // The reserve's own creatures start away from the zones' spots, so each spot shows its own kind.
  const taken = new Set(zoneSpawns.flatMap((z) => z.area!.land.map((c) => `${c.x},${c.y}`)));
  const open = area.land.filter((c) => !taken.has(`${c.x},${c.y}`));
  return [
    {
      id: reserve.id,
      tiles: spreadPoints(open.length > 0 ? open : area.land, own, seededRandom(`${reserve.id}-spawns`)),
      area,
      swimShare: area.deep.length > 0 ? 0.5 : 0,
      speciesIds: speciesFor(reserve.element),
      level: WILD_LEVELS,
      attack: 'level',
      respawnSeconds,
    },
    ...zoneSpawns,
  ];
});

/** The caves, ledges and mine levels: their own creatures, kept to their chamber (chambers.ts). */
const chamberSpawns: WildSpawn[] = CHAMBERS.map((chamber) => {
  const area = ROAMING_AREAS[chamber.id];
  return {
    id: chamber.id,
    tiles: spreadPoints(area.land, chamber.spawnPoints, seededRandom(`${chamber.id}-spawns`)),
    area,
    swimShare: 0,
    speciesIds: speciesFor(chamber.element),
    level: chamber.level,
    attack: 'level',
    respawnSeconds: RESERVE_RESPAWN_SECONDS,
  };
});

export const WILD_SPAWNS: readonly WildSpawn[] = [
  {
    // The empty lot beside Marta's shop, where her eggs were found. A simple start: it stays put.
    id: 'empty-lot',
    tiles: [inTown('tin-street', 35, 6)],
    area: null,
    swimShare: 0,
    speciesIds: ['dragon', 'sharky', 'rhino'],
    level: { min: 4, max: 4 },
    attack: 3,
    respawnSeconds: 10,
  },
  ...reserveSpawns,
  ...chamberSpawns,
];

/**
 * How near, in tiles, a wild creature must be for the player to see it
 * (the user's choice, 2026-12-13). Farther off it still roams, unseen.
 */
export const WILD_SIGHT_TILES = 6;

/** Whether the player can see a wild creature: within WILD_SIGHT_TILES of it, as the crow flies, in tiles. */
export function canSeeWild(creature: Cell, player: Cell): boolean {
  return Math.hypot(creature.x - player.x, creature.y - player.y) <= WILD_SIGHT_TILES;
}

/** Picks which kind of creature appears at a spawn. */
export function pickWildSpecies(spawn: Pick<WildSpawn, 'speciesIds'>, random: () => number = Math.random): string {
  const { speciesIds } = spawn;
  return speciesIds[Math.min(Math.floor(random() * speciesIds.length), speciesIds.length - 1)];
}

/** The level and attack of a new creature at a spawn. */
export function wildStats(spawn: Pick<WildSpawn, 'level' | 'attack'>, random: () => number = Math.random): { level: number; attack: number } {
  const level = wildLevel(spawn.level, random);
  return { level, attack: spawn.attack === 'level' ? level : spawn.attack };
}
