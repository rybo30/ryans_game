import { describe, expect, it } from 'vitest';
import { inflateRect, interactionPoint, rectContains } from './interaction';

describe('interactionPoint', () => {
  it('projects the point in the facing direction', () => {
    const c = { x: 100, y: 50 };
    expect(interactionPoint(c, 'up', 8)).toEqual({ x: 100, y: 42 });
    expect(interactionPoint(c, 'down', 8)).toEqual({ x: 100, y: 58 });
    expect(interactionPoint(c, 'left', 8)).toEqual({ x: 92, y: 50 });
    expect(interactionPoint(c, 'right', 8)).toEqual({ x: 108, y: 50 });
  });
});

describe('rectContains', () => {
  const rect = { x: 10, y: 20, width: 10, height: 6 };

  it('includes points inside and on the edges', () => {
    expect(rectContains(rect, { x: 15, y: 23 })).toBe(true);
    expect(rectContains(rect, { x: 10, y: 20 })).toBe(true);
    expect(rectContains(rect, { x: 20, y: 26 })).toBe(true);
  });

  it('excludes points outside', () => {
    expect(rectContains(rect, { x: 9, y: 23 })).toBe(false);
    expect(rectContains(rect, { x: 21, y: 23 })).toBe(false);
    expect(rectContains(rect, { x: 15, y: 19 })).toBe(false);
    expect(rectContains(rect, { x: 15, y: 27 })).toBe(false);
  });
});

describe('inflateRect', () => {
  it('grows the rectangle equally on every side', () => {
    expect(inflateRect({ x: 10, y: 20, width: 10, height: 6 }, 4)).toEqual({
      x: 6,
      y: 16,
      width: 18,
      height: 14,
    });
  });
});
