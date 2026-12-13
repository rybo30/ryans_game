import { describe, expect, it } from 'vitest';
import { CHAPTERS, choose, isDone, markDone, newStory, nextChapter, parseStory } from './storyState';

describe('the story record', () => {
  it('starts a new game at chapter 1 with nothing played or chosen', () => {
    expect(newStory()).toEqual({ chapter: 1, done: [], choices: {} });
  });

  it('marks beats played once, in order', () => {
    let story = markDone(newStory(), 'arrive');
    story = markDone(story, 'shop-wrecked');
    story = markDone(story, 'arrive');
    expect(story.done).toEqual(['arrive', 'shop-wrecked']);
    expect(isDone(story, 'shop-wrecked')).toBe(true);
    expect(isDone(story, 'cheap-offer')).toBe(false);
  });

  it('keeps the first choice made at a turning point', () => {
    let story = choose(newStory(), 'island', 'baby-nuke');
    story = choose(story, 'island', 'report-to-council');
    expect(story.choices).toEqual({ island: 'baby-nuke' });
  });

  it('moves through the chapters and stops at the last', () => {
    let story = newStory();
    for (let i = 0; i < CHAPTERS + 3; i++) story = nextChapter(story);
    expect(story.chapter).toBe(CHAPTERS);
  });

  it('never changes the record it was given', () => {
    const story = newStory();
    markDone(story, 'arrive');
    choose(story, 'island', 'baby-nuke');
    nextChapter(story);
    expect(story).toEqual(newStory());
  });

  it('reads a saved record, and a missing one as a new story', () => {
    const saved = { chapter: 4, done: ['arrive'], choices: { island: 'baby-nuke' } };
    expect(parseStory(saved)).toEqual(saved);
    expect(parseStory(undefined)).toEqual(newStory());
  });

  it('rejects a malformed record, saying what is wrong', () => {
    const bad: [unknown, RegExp][] = [
      [null, /not an object/],
      [{ chapter: 0, done: [], choices: {} }, /chapter/],
      [{ chapter: 2.5, done: [], choices: {} }, /chapter/],
      [{ chapter: 1, done: [7], choices: {} }, /done/],
      [{ chapter: 1, done: ['a', 'a'], choices: {} }, /twice/],
      [{ chapter: 1, done: [], choices: { island: 3 } }, /choices.island/],
    ];
    for (const [raw, error] of bad) expect(() => parseStory(raw)).toThrow(error);
  });
});

describe('the story sits on top of the simulation', () => {
  // The simulation and the world must never depend on the story, so the world runs the same with or without it.
  const SOURCES = import.meta.glob(
    ['../simulation/**/*.ts', '../world/**/*.ts', '../creatures/**/*.ts', '../economy/**/*.ts', '../battle/**/*.ts', '../config/**/*.ts'],
    { query: '?raw', import: 'default', eager: true },
  ) as Record<string, string>;

  it('nothing in the simulation imports the story', () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(100);
    const offenders = Object.entries(SOURCES)
      .filter(([, text]) => /from\s+['"][./]*\/?story\//.test(text))
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });
});
