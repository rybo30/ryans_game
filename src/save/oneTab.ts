/**
 * Only one tab plays the game at a time (2026-12-27). Every open game saves every few seconds, so a tab left open with
 * older progress would write it over the newer game in another tab.
 *
 * The playing tab holds a lock, which the browser lets go of when the tab closes, reloads or crashes.
 */

export const TAB_LOCK = 'ryans-game/playing';
/** A page being reloaded can take a moment to let go of the lock. */
const PATIENCE_MS = 1500;

/** The part of the browser's lock manager this needs (tests use one in memory). */
export interface TabLocks {
  request(name: string, held: () => Promise<void>): Promise<unknown>;
}

/**
 * Waits until this is the only tab playing, then keeps the others waiting until it closes. `onWaiting` is called if
 * another tab has the game. True if it had to be said: that tab may have saved since this page opened.
 */
export async function becomeOnlyTab(locks: TabLocks | undefined, onWaiting: () => void, patienceMs = PATIENCE_MS): Promise<boolean> {
  // (A browser without locks plays as before.)
  if (!locks) return false;
  let waited = false;
  const timer = setTimeout(() => {
    waited = true;
    onWaiting();
  }, patienceMs);
  await new Promise<void>((ready) => {
    // The lock is held for as long as this promise is unsettled: for ever.
    locks.request(TAB_LOCK, () => (ready(), new Promise<void>(() => {}))).catch(() => ready());
  });
  clearTimeout(timer);
  return waited;
}
