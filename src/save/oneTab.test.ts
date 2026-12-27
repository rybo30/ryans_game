import { describe, expect, it } from 'vitest';
import { becomeOnlyTab, type TabLocks } from './oneTab';

/** Locks as the browser keeps them: one holder at a time, the rest in a queue. `closeTab` ends the holder's tab. */
function fakeLocks(): TabLocks & { closeTab: () => void } {
  const queue: (() => Promise<void>)[] = [];
  let busy = false;
  const next = () => {
    busy = queue.length > 0;
    void queue.shift()?.();
  };
  return {
    request: (_name, held) => {
      queue.push(held);
      if (!busy) next();
      return new Promise(() => {});
    },
    closeTab: next,
  };
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('one tab at a time', () => {
  it('lets the first tab straight in', async () => {
    let told = false;
    expect(await becomeOnlyTab(fakeLocks(), () => (told = true), 20)).toBe(false);
    await pause(40);
    expect(told).toBe(false);
  });

  it('keeps a second tab out, and says so, until the first closes', async () => {
    const locks = fakeLocks();
    await becomeOnlyTab(locks, () => {}, 20);
    let told = false;
    let playing = false;
    const second = becomeOnlyTab(locks, () => (told = true), 20).then((waited) => ((playing = true), waited));
    await pause(60);
    expect([told, playing]).toEqual([true, false]);
    locks.closeTab();
    expect(await second).toBe(true);
  });

  it('says nothing when a reload hands over quickly', async () => {
    const locks = fakeLocks();
    await becomeOnlyTab(locks, () => {}, 20);
    const reloaded = becomeOnlyTab(locks, () => {}, 200);
    locks.closeTab();
    expect(await reloaded).toBe(false);
  });

  it('plays anyway in a browser without locks, or one that refuses', async () => {
    expect(await becomeOnlyTab(undefined, () => {}, 20)).toBe(false);
    expect(await becomeOnlyTab({ request: () => Promise.reject(new Error('no')) }, () => {}, 20)).toBe(false);
  });
});
