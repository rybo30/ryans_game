/**
 * Industry (the user's design, 2026-12-02): the raw materials the mines of
 * a county dig, each worked into fine goods by a factory in a small suburb
 * and sold by the luxury stores. Each county has one mining town and one
 * factory for each material.
 */

export const MATERIALS = ['gold', 'silver', 'gems'] as const;

export type Material = (typeof MATERIALS)[number];

/** What each material is called, e.g. in news. */
export const MATERIAL_NAMES: Readonly<Record<Material, string>> = { gold: 'gold', silver: 'silver', gems: 'gemstones' };
