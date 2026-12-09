/**
 * The game's one text font: Nunito, a rounded sans-serif (SIL Open Font
 * License), served from public/fonts. Every piece of text uses GAME_FONT so
 * the font can be changed in one place.
 */
export const GAME_FONT = "'Game Font', sans-serif";

/**
 * Loads the font before the game draws any text, so the first frames don't
 * show a fallback font. If the file can't load, the game still starts with
 * the fallback.
 */
export function loadGameFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return document.fonts
    .load(`16px 'Game Font'`)
    .then(() => undefined)
    .catch(() => undefined);
}
