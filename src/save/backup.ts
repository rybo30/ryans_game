import type { SaveData } from './saveData';

/**
 * Browser helpers for exporting a save as a file and importing one back.
 * Kept separate from the rest of the save code because they need the DOM.
 */

/** Downloads the save as a .json file the player can keep as a backup. */
export function downloadSave(save: SaveData): void {
  downloadText(JSON.stringify(save, null, 2), `ryans-game-save-${localDate(new Date(save.savedAt))}.json`);
}

/** Downloads text as a .json file. */
export function downloadText(text: string, fileName: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before freeing the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The date in the player's own time zone, e.g. "2026-11-29". */
function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Opens a file picker and returns the chosen file's text, or null if the
 * player cancelled.
 */
export function pickSaveFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      file.text().then(resolve, () => resolve(null));
    });
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
