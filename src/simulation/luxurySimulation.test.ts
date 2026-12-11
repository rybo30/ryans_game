import { describe, expect, it } from 'vitest';
import { buyLuxuryChance, LUXURY_RULES, luxuryAppeal, luxurySpendPercent } from './luxurySimulation';

const timid = { ambition: 0, ruthlessness: 0.5, nerve: 0 };
const showy = { ambition: 1, ruthlessness: 0.5, nerve: 1 };

describe('luxury stores', () => {
  it('people spend 1% to 25% of their spare savings a day, more the more ambitious and bold they are', () => {
    expect(luxurySpendPercent(timid)).toBe(LUXURY_RULES.minSpendPercent);
    expect(luxurySpendPercent(showy)).toBe(LUXURY_RULES.maxSpendPercent);
    expect(luxurySpendPercent({ ambition: 0.5, ruthlessness: 0, nerve: 0.5 })).toBe(13);
  });

  it('only savings above the comfortable line are spent, and the showy buy far more often', () => {
    expect(buyLuxuryChance(LUXURY_RULES.comfortableSavings, 100, showy)).toBe(0);
    expect(buyLuxuryChance(1200, 100, timid)).toBeCloseTo(0.1);
    expect(buyLuxuryChance(1200, 100, showy)).toBe(1);
  });

  it('buyers lean towards the cheaper stores in reach', () => {
    expect(luxuryAppeal(80)).toBeGreaterThan(luxuryAppeal(100));
    expect(luxuryAppeal(50) / luxuryAppeal(100)).toBeCloseTo(4);
  });
});
