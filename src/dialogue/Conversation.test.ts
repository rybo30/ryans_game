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
});
