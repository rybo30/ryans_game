import { describe, expect, it } from 'vitest';
import { ELECTION_RULES, electionsOn, isCycleDay, townCycleDay } from './elections';

const towns = (n: number) => Array.from({ length: n }, (_, i) => `town-${String(i).padStart(3, '0')}`);

describe('election days', () => {
  it('a town votes once every 50 days, on the same cycle day', () => {
    const list = towns(25);
    for (const town of list) {
      const days = Array.from({ length: 200 }, (_, i) => i + 1).filter((day) => electionsOn(day, list).towns.includes(town));
      expect(days).toHaveLength(4);
      expect(days[1] - days[0]).toBe(ELECTION_RULES.everyDays);
    }
  });

  it('spreads the towns so that no more than two vote on any one day, for up to 100 towns', () => {
    for (const count of [1, 25, 50, 100]) {
      const list = towns(count);
      for (let day = 1; day <= 50; day++) expect(electionsOn(day, list).towns.length).toBeLessThanOrEqual(2);
    }
  });

  it('a county with 25 towns holds its Federal election on a day when no town votes', () => {
    const list = towns(25);
    for (let day = 1; day <= 200; day++) {
      const { federal, towns: voting } = electionsOn(day, list);
      if (federal) expect(voting).toEqual([]);
    }
    expect(electionsOn(ELECTION_RULES.federalCycleDay, list).federal).toBe(true);
    expect(electionsOn(ELECTION_RULES.federalCycleDay + ELECTION_RULES.everyDays, list).federal).toBe(true);
  });

  it('the order the towns are given in does not change the schedule', () => {
    const list = towns(12);
    expect(electionsOn(7, list)).toEqual(electionsOn(7, [...list].reverse()));
  });

  it('a cycle day counts from day 1, and day 50 is cycle day 0', () => {
    expect(isCycleDay(0, 0)).toBe(false);
    expect(isCycleDay(50, 0)).toBe(true);
    expect(isCycleDay(1, 1)).toBe(true);
    expect(townCycleDay(50)).toBe(0);
  });
});
