import type { SaveData } from './saveData';

/**
 * Splitting a save into parts (2026-12-09). Each collection in the world (people, property, banks and so on: the
 * entries that are objects keyed by id) is stored under its own key, so one that can't be read can be set aside
 * without losing the rest. The main save keeps everything else, and lists the parts it was split into.
 *
 * This file is pure data handling; storage.ts does the reading and writing.
 */

/** The key prefix for each part: `ryans-game/save-part/<collection name>`. */
export const PART_KEY_PREFIX = 'ryans-game/save-part/';
/** Where a part that couldn't be read is copied, so it isn't lost: `ryans-game/salvaged-part/<collection name>`. */
export const SALVAGED_PART_KEY_PREFIX = 'ryans-game/salvaged-part/';

export type Json = Record<string, unknown>;

export function isCollection(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The main save (without its parts) plus the parts, keyed by collection name. */
export interface SplitSave {
  meta: Json;
  parts: Record<string, Json>;
}

/** Splits a save's world into its collections and everything else. */
export function splitSave(save: SaveData): SplitSave {
  const parts: Record<string, Json> = {};
  const world: Json = {};
  for (const [key, value] of Object.entries(save.world)) {
    if (isCollection(value)) parts[key] = value;
    else world[key] = value;
  }
  return { meta: { ...save, world, parts: Object.keys(parts) }, parts };
}

/** True if a stored main save was split into parts. */
export function isSplitSave(raw: unknown): raw is Json & { parts: string[]; world: Json } {
  if (!isCollection(raw)) return false;
  return Array.isArray(raw.parts) && raw.parts.every((p) => typeof p === 'string') && isCollection(raw.world);
}

/** Rebuilds a save from its main part and its parts. `dropped` parts are replaced with empty collections. */
export function assembleSave(meta: Json & { parts: string[]; world: Json }, parts: Record<string, Json>, dropped: ReadonlySet<string>): unknown {
  const world: Json = { ...meta.world };
  for (const name of meta.parts) world[name] = dropped.has(name) ? {} : parts[name];
  return { ...meta, world };
}
