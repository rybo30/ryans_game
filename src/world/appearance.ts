/**
 * Colours for a placeholder character sprite. Pure data so that both the
 * player and NPC definitions can describe how they look without depending
 * on the renderer.
 */
export interface CharacterAppearance {
  skin: number;
  hair: number;
  shirt: number;
  legs: number;
  /** A hat on top, if any (each style has its own colours; see entities/character.ts). */
  hat?: HatStyle;
}

/** The hats a character can wear. */
export const HAT_STYLES = ['cap', 'beanie', 'top-hat', 'straw-hat'] as const;
export type HatStyle = (typeof HAT_STYLES)[number];
