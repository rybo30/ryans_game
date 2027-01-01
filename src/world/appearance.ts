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
  /** How they wear their hair, which shows their gender at a glance (the user, 2026-12-27). Missing: short. */
  hairStyle?: HairStyle;
  /** A mask of this colour, with a hooded cloak (in the shirt's colour) over everything else: the ranch's and the island's guests. */
  mask?: number;
  /** Not a person at all: one of the little Grays, or Bigfoot (story/graysLines.ts). Missing: a person. */
  kind?: 'gray' | 'bigfoot';
}

/** Hair that isn't short: women wear it long, and non-binary people wear a mohawk. Men's is short. */
export const HAIR_STYLES = ['long', 'mohawk'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

/** The hats a character can wear. */
export const HAT_STYLES = ['cap', 'beanie', 'top-hat', 'straw-hat'] as const;
export type HatStyle = (typeof HAT_STYLES)[number];
