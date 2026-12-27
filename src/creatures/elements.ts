/** The elemental type of a creature or move. */
export type ElementType = 'fire' | 'water' | 'earth' | 'air';

export const ELEMENT_TYPES: readonly ElementType[] = ['fire', 'water', 'earth', 'air'];

/**
 * Which type each type is strong against. A move is super effective against
 * the type it beats and not very effective against the type that beats it.
 *
 * Water puts out Fire, Fire scorches Earth, Earth soaks up Water.
 * Air has no matchups: it's neutral against everything, but harder to hit (see AIR_EVASION_POINTS).
 */
export const STRONG_AGAINST: Readonly<Record<ElementType, readonly ElementType[]>> = {
  water: ['fire'],
  fire: ['earth'],
  earth: ['water'],
  air: [],
};

/**
 * Air's evasion: attacks against an Air creature miss this many more
 * percentage points often (the user's design, 2026-12-05). Air has no
 * matchups: it's neutral against everything, but harder to hit.
 */
export const AIR_EVASION_POINTS = 15;

/**
 * A hybrid's mystical glow (the user, 2026-12-23): while it's lit, attacks
 * do only this much of their damage. Like a candle, a gust puts it out: the
 * first Air move that hits.
 */
export const GLOW_PERCENT = 25;

/** Damage multiplier, as a percentage, for super effective moves. (It was 200, and 50 the other way, until 2026-12-28: one hit could knock out a Legendary.) */
export const SUPER_EFFECTIVE_PERCENT = 150;
/** Damage multiplier, as a percentage, for not very effective moves. */
export const NOT_VERY_EFFECTIVE_PERCENT = 75;

/**
 * How much of a move's damage lands, as a percentage, when a move of one
 * type hits a creature of another. 100 means normal damage.
 */
export function typeEffectivenessPercent(moveType: ElementType, defenderType: ElementType): number {
  if (STRONG_AGAINST[moveType].includes(defenderType)) return SUPER_EFFECTIVE_PERCENT;
  if (STRONG_AGAINST[defenderType].includes(moveType)) return NOT_VERY_EFFECTIVE_PERCENT;
  return 100;
}
