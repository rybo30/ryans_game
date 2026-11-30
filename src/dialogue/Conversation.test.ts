import { describe, expect, it } from 'vitest';
import { Conversation } from './Conversation';

describe('Conversation', () => {
  it('starts on the first line', () => {
    const c = new Conversation(['Hello.', 'Goodbye.']);
    expect(c.line).toBe('Hello.');
    expect(c.hasMore).toBe(true);
  });

  it('advances through each line, then reports the end', () => {
    const c = new Conversation(['One', 'Two', 'Three']);
    expect(c.advance()).toBe(true);
    expect(c.line).toBe('Two');
    expect(c.advance()).toBe(true);
    expect(c.line).toBe('Three');
    expect(c.hasMore).toBe(false);
    expect(c.advance()).toBe(false);
    expect(c.line).toBe('Three');
  });

  it('handles a single-line conversation', () => {
    const c = new Conversation(['Hi.']);
    expect(c.hasMore).toBe(false);
    expect(c.advance()).toBe(false);
  });

  it('rejects an empty conversation', () => {
    expect(() => new Conversation([])).toThrow();
  });

  it('has no choice by default', () => {
    const c = new Conversation(['Hi.']);
    expect(c.isChoosing).toBe(false);
    expect(c.selectedChoice).toBeNull();
  });
});

describe('Conversation with a choice', () => {
  const options = [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B' },
    { id: 'c', label: 'C' },
  ];

  it('only asks for the choice on the last line', () => {
    const c = new Conversation(['Intro.', 'Pick one?'], options);
    expect(c.isChoosing).toBe(false);
    c.advance();
    expect(c.isChoosing).toBe(true);
    expect(c.advance()).toBe(false);
  });

  it('starts with the first option highlighted', () => {
    const c = new Conversation(['Pick one?'], options);
    expect(c.selectedIndex).toBe(0);
    expect(c.selectedChoice?.id).toBe('a');
  });

  it('moves the highlight and wraps around both ends', () => {
    const c = new Conversation(['Pick one?'], options);
    c.moveSelection(1);
    expect(c.selectedChoice?.id).toBe('b');
    c.moveSelection(1);
    c.moveSelection(1);
    expect(c.selectedChoice?.id).toBe('a');
    c.moveSelection(-1);
    expect(c.selectedChoice?.id).toBe('c');
  });
});
