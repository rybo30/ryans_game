import { describe, expect, it } from 'vitest';
import { directionToward } from './direction';

describe('directionToward', () => {
  const origin = { x: 0, y: 0 };

  it('points along the axis with the larger distance', () => {
    expect(directionToward(origin, { x: 10, y: 2 })).toBe('right');
    expect(directionToward(origin, { x: -10, y: 2 })).toBe('left');
    expect(directionToward(origin, { x: 2, y: 10 })).toBe('down');
    expect(directionToward(origin, { x: 2, y: -10 })).toBe('up');
  });

  it('favours vertical on an exact diagonal', () => {
    expect(directionToward(origin, { x: 5, y: 5 })).toBe('down');
    expect(directionToward(origin, { x: 5, y: -5 })).toBe('up');
  });

  it('faces down when both points are the same', () => {
    expect(directionToward(origin, origin)).toBe('down');
  });
});
