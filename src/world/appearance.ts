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
}
