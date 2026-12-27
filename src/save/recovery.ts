import { downloadText, pickSaveFile } from './backup';
import type { GameStore } from './gameStore';
import { parseSave } from './saveData';
import { deleteSave, loadGame, rawSave, saveGame } from './storage';

/**
 * Looks at the save before the game starts (2026-12-25: a save that couldn't be loaded used to start a new game that
 * was never saved, and the player lost it). If the save can't be loaded, the game doesn't start: this page says so and
 * asks what to do. Whatever is chosen, the unreadable save is kept first, so a later version can still load it.
 *
 * True if the game can start.
 */
export async function saveIsReady(store: GameStore | null): Promise<boolean> {
  if (!store) return true;
  const raw = rawSave(store);
  const loaded = loadGame(store);
  // Loaded, but with parts missing: the next save would replace the whole one, so it's kept first.
  if (loaded.status === 'loaded' && loaded.salvaged && raw !== null) return store.keepUnreadable(raw);
  return loaded.status !== 'broken';
}

/** Keeps the unreadable save, then puts another game (or none, for a new one) in its place. False if nothing was changed. */
export async function replaceUnreadable(store: GameStore, put: (store: GameStore) => boolean): Promise<boolean> {
  const raw = rawSave(store);
  if (raw !== null && !(await store.keepUnreadable(raw))) return false;
  return put(store) && (await store.flush());
}

export async function showRecoveryPage(store: GameStore, parent: HTMLElement): Promise<void> {
  const loaded = loadGame(store);
  const error = loaded.status === 'broken' ? loaded.error : 'Part of the save is unreadable, and there is no room to keep a copy of it';
  const page = document.createElement('div');
  page.id = 'save-recovery';
  page.style.cssText = 'color:#fff;font:18px sans-serif;max-width:34em;margin:8vh auto;padding:0 1em;max-height:84vh;overflow:auto';
  const say = (tag: 'h1' | 'p', text: string) => {
    const line = document.createElement(tag);
    line.textContent = text;
    if (tag === 'h1') line.style.fontSize = '26px';
    page.append(line);
    return line;
  };
  const button = (label: string, act: () => Promise<string | null>) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'display:block;width:100%;margin:.5em 0;padding:.7em;font:inherit;text-align:left;cursor:pointer';
    b.addEventListener('click', () => {
      for (const other of page.querySelectorAll('button')) other.disabled = true;
      void act()
        .catch((e: unknown) => `That didn't work: ${e instanceof Error ? e.message : String(e)}`)
        .then((problem) => {
          reply.textContent = problem ?? '';
          for (const other of page.querySelectorAll('button')) other.disabled = false;
        });
    });
    page.append(b);
  };
  const NO_ROOM = "The browser wouldn't store it, so nothing was changed.";
  const swap = async (put: (s: GameStore) => boolean) => {
    if (!(await replaceUnreadable(store, put))) return NO_ROOM;
    window.location.reload();
    return null;
  };

  say('h1', "Your saved game couldn't be loaded");
  say('p', "It hasn't been deleted or changed, and it will be kept whatever you choose here. The game hasn't started, so you can't lose any progress.");
  say('p', `What went wrong: ${error}`);
  button('Download the save as a file', async () => {
    const raw = rawSave(store);
    if (raw === null) return 'There is nothing to download.';
    downloadText(raw, 'ryans-game-save-unreadable.json');
    return 'Downloaded.';
  });
  for (const copy of await store.listCopies().catch(() => [])) {
    if (copy.unreadable) continue;
    button(`Load: ${copy.label}`, async () => {
      const picked = await store.readCopy(copy.id);
      return picked.status === 'loaded' ? swap((s) => saveGame(s, picked.save)) : "That copy can't be loaded either.";
    });
  }
  button('Import a backup file', async () => {
    const text = await pickSaveFile();
    if (text === null) return null;
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return "That file isn't a save file.";
    }
    const result = parseSave(raw);
    return result.ok ? swap((s) => saveGame(s, result.save)) : `That backup can't be loaded: ${result.error}`;
  });
  button('Start a new game', () => swap((s) => (deleteSave(s), true)));
  const reply = say('p', '');
  parent.replaceChildren(page);
}
