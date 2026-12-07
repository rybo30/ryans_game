import { describe, expect, it } from 'vitest';
import { COUNCIL_RULES, transferTaxOn } from './councilSimulation';

describe('transfer tax on a sale of a building or business', () => {
  it('takes the rate, rounded down, and nothing on a gift or a bank takeover', () => {
    expect(transferTaxOn(1000)).toBe((1000 * COUNCIL_RULES.transferTaxPercent) / 100);
    expect(transferTaxOn(19)).toBe(0);
    expect(transferTaxOn(0)).toBe(0);
    expect(transferTaxOn(-5)).toBe(0);
  });
});
