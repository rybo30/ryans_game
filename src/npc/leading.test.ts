import { describe, expect, it } from 'vitest';
import { leadStep } from './leading';

const goal = { x: 100, y: 0 };
const at = (x: number) => ({ x, y: 0 });

describe('leading the player somewhere', () => {
  it('walks on while the player keeps up, waits when they fall behind, and goes on once they are near again', () => {
    expect(leadStep(at(10), at(6), goal, 'lead')).toBe('lead');
    expect(leadStep(at(18), at(10), goal, 'lead')).toBe('wait');
    expect(leadStep(at(18), at(12), goal, 'wait')).toBe('wait');
    expect(leadStep(at(18), at(14), goal, 'wait')).toBe('lead');
  });

  it("doesn't wait for a player who is ahead", () => {
    expect(leadStep(at(10), at(20), goal, 'lead')).toBe('lead');
  });

  it('comes to find a player who is lost, all the way', () => {
    expect(leadStep(at(40), at(10), goal, 'wait')).toBe('come-over');
    expect(leadStep(at(20), at(10), goal, 'come-over')).toBe('come-over');
    expect(leadStep(at(14), at(10), goal, 'come-over')).toBe('lead');
  });
});
