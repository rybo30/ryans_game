import { describe, expect, it } from 'vitest';
import { ELECTION_RULES, electionsOn, isCycleDay, townCycleDay } from './elections';

const towns = (n: number) => Array.from({ length: n }, (_, i) => `town-${String(i).padStart(3, '0')}`);

describe('election days', () => {
  it('a town votes once every 50 days, on the same cycle day, from day 50 on', () => {
    const list = towns(25);
    for (const town of list) {
      const days = Array.from({ length: 300 }, (_, i) => i + 1).filter((day) => electionsOn(day, list).towns.includes(town));
      expect(days.length).toBeGreaterThanOrEqual(5);
      expect(days[0]).toBeGreaterThanOrEqual(ELECTION_RULES.everyDays);
      expect(days[1] - days[0]).toBe(ELECTION_RULES.everyDays);
    }
  });

  it('no town votes before day 50', () => {
    for (const count of [1, 25, 100]) {
      const list = towns(count);
      for (let day = 1; day < ELECTION_RULES.everyDays; day++) {
        expect(electionsOn(day, list)).toEqual({ federal: false, towns: [] });
      }
    }
  });

  it('spreads the towns so that no more than two vote on any one day, for up to 100 towns', () => {
    for (const count of [1, 25, 50, 100]) {
      const list = towns(count);
      for (let day = 50; day <= 150; day++) expect(electionsOn(day, list).towns.length).toBeLessThanOrEqual(2);
    }
  });

  it('a county with 25 towns holds its Federal election on a day when no town votes', () => {
    const list = towns(25);
    for (let day = 1; day <= 300; day++) {
      const { federal, towns: voting } = electionsOn(day, list);
      if (federal) expect(voting).toEqual([]);
    }
    const first = ELECTION_RULES.everyDays + ELECTION_RULES.federalCycleDay;
    expect(electionsOn(first, list).federal).toBe(true);
    expect(electionsOn(first + ELECTION_RULES.everyDays, list).federal).toBe(true);
  });

  it('the order the towns are given in does not change the schedule', () => {
    const list = towns(12);
    expect(electionsOn(57, list)).toEqual(electionsOn(57, [...list].reverse()));
  });

  it('a cycle day counts from day 50, which is cycle day 0', () => {
    expect(isCycleDay(0, 0)).toBe(false);
    expect(isCycleDay(50, 0)).toBe(true);
    expect(isCycleDay(51, 1)).toBe(true);
    expect(isCycleDay(1, 1)).toBe(false);
    expect(townCycleDay(50)).toBe(0);
  });
});
