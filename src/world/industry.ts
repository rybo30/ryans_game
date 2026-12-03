/**
 * Industry (the user's design, 2026-12-02): the raw materials the mines of
 * a county dig, each worked by a factory in a small suburb. Each county has
 * one mining town and one factory for each material. Gold, silver and gems
 * become fine goods for the luxury stores; stone, dug at a quarry, becomes
 * bricks at a brickworks, for the builders (the user's choice, 2026-12-02:
 * builders buy their materials from the mines and factories).
 */

export const MATERIALS = ['gold', 'silver', 'gems', 'stone'] as const;

export type Material = (typeof MATERIALS)[number];

/** The lines the luxury stores sell. */
export const LUXURY_LINES = ['gold', 'silver', 'gems'] as const satisfies readonly Material[];

export type LuxuryLine = (typeof LUXURY_LINES)[number];

/** The line the builders buy from: stone, made into bricks. */
export const BUILDING_LINE: Material = 'stone';

/** Whether a line is one the luxury stores sell. */
export function isLuxuryLine(material: Material): material is LuxuryLine {
  return (LUXURY_LINES as readonly Material[]).includes(material);
}

/** What each material is called, e.g. in news. */
export const MATERIAL_NAMES: Readonly<Record<Material, string>> = { gold: 'gold', silver: 'silver', gems: 'gemstones', stone: 'stone' };
