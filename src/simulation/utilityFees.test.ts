import { describe, expect, it } from 'vitest';
import { utilityFeeOn } from './councilSimulation';
import { UTILITY_RULES } from '../config/economy';

describe('utility fees (the council bill for owning a building)', () => {
  it('charges a home a fixed coin a day, whatever the rent', () => {
    expect(utilityFeeOn('home', undefined)).toBe(UTILITY_RULES.homeCoinsPerDay);
    expect(utilityFeeOn('home', 500)).toBe(UTILITY_RULES.homeCoinsPerDay);
  });

  it('charges a building with a shop a quarter of the shop rent', () => {
    expect(utilityFeeOn('shop', 40)).toBe(10);
    expect(utilityFeeOn('shop', 100)).toBe(25);
  });

  it('charges at least a coin for a shop that pays a little rent', () => {
    expect(utilityFeeOn('shop', 1)).toBe(1);
    expect(utilityFeeOn('shop', 3)).toBe(1);
  });

  it('charges nothing for a building with no shop in it, or a shop paying no rent', () => {
    expect(utilityFeeOn('shop', undefined)).toBe(0);
    expect(utilityFeeOn('shop', 0)).toBe(0);
    expect(utilityFeeOn('farm', undefined)).toBe(0);
  });
});
