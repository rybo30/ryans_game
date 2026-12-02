import { describe, expect, it } from 'vitest';
import { buyLuxuryChance, LUXURY_RULES, luxuryAppeal, luxurySpendPercent, nextLuxuryPrice } from './luxurySimulation';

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

  it("owners set the next day's price by how today went: sold out, outsold by a cheaper rival, or nothing sold off full shelves", () => {
    const list = 100;
    const cost = 50;
    const step = LUXURY_RULES.priceStepPercent;
    const day = { sold: 3, unsold: 5, rival: null };
    expect(nextLuxuryPrice(90, list, cost, day)).toBe(90);
    // Sold out: up a step, but never over list.
    expect(nextLuxuryPrice(80, list, cost, { ...day, unsold: 0 })).toBe(Math.round(80 * (1 + step / 100)));
    expect(nextLuxuryPrice(list, list, cost, { ...day, unsold: 0 })).toBe(list);
    // Outsold by a cheaper store in town: down to its price.
    expect(nextLuxuryPrice(90, list, cost, { ...day, rival: { price: 75, sold: 6 } })).toBe(75);
    expect(nextLuxuryPrice(90, list, cost, { ...day, rival: { price: 75, sold: 2 } })).toBe(90);
    // Nothing sold with goods on the shelves: down a step; empty shelves aren't the price's fault.
    expect(nextLuxuryPrice(90, list, cost, { sold: 0, unsold: 5, rival: null })).toBe(Math.round(90 * (1 - step / 100)));
    expect(nextLuxuryPrice(90, list, cost, { sold: 0, unsold: 0, rival: null })).toBe(90);
    // Never below cost plus the margin, even to match a rival.
    const floor = Math.ceil((cost * (100 + LUXURY_RULES.minMarginPercent)) / 100);
    expect(nextLuxuryPrice(90, list, cost, { ...day, rival: { price: 40, sold: 9 } })).toBe(floor);
  });
});
