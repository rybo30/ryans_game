import { describe, expect, it } from 'vitest';
import { COUNCIL_RULES, DEFAULT_POLICIES, type CouncilPolicies, type CouncilState } from './councilSimulation';
import type { PersonState } from './people';
import { ballotFor, platformFor, platformGap, preferencesOf, reserveTarget } from './platforms';

function person(ambition: number, ruthlessness: number, nerve: number): PersonState {
  return { name: 'x', role: 'worker', bank: 100, homeless: false, homeId: null, townId: 'town', traits: { ambition, ruthlessness, nerve }, notoriety: 0, jailedUntil: null };
}

function council(treasury: number, staffWages = 0): CouncilState {
  const staff = Array.from({ length: staffWages }, (_, i) => ({ personId: `s${i}`, wage: COUNCIL_RULES.wage, hiredDay: 1 }));
  return { treasury, staff, income: [] };
}

describe('what each trait wants', () => {
  it('ambition sets sales tax: ambitious people want it low, the rest high', () => {
    expect(preferencesOf(person(1, 0.5, 0.5)).salesTaxPercent).toBe(1);
    expect(preferencesOf(person(0, 0.5, 0.5)).salesTaxPercent).toBe(10);
    expect(preferencesOf(person(0.5, 0.5, 0.5)).salesTaxPercent).toBeGreaterThan(preferencesOf(person(0.9, 0.5, 0.5)).salesTaxPercent);
  });

  it('ruthlessness sets basic income: ruthless people want it low, gentler people high', () => {
    expect(preferencesOf(person(0.5, 1, 0.5)).allowancePerDay).toBe(0);
    expect(preferencesOf(person(0.5, 0, 0.5)).allowancePerDay).toBe(20);
  });

  it('nerve sets healthcare: people with nerve want it free, the rest do not', () => {
    expect(preferencesOf(person(0.5, 0.5, 0.8)).freeHealthcare).toBe(true);
    expect(preferencesOf(person(0.5, 0.5, 0.2)).freeHealthcare).toBe(false);
  });
});

describe('what a candidate campaigns on', () => {
  it("in a town with money, a candidate campaigns on their own preferences", () => {
    const rich = council(1000, 2);
    const c = person(0, 1, 1);
    expect(platformFor(c, rich)).toEqual(preferencesOf(c));
  });

  it('a town short of money: every candidate asks for the same higher tax, and nobody asks for free healthcare', () => {
    const target = reserveTarget(council(0, 2));
    expect(target).toBeGreaterThan(0);
    const short = council(0, 2);
    const a = platformFor(person(1, 0, 1), short);
    const b = platformFor(person(0, 1, 0), short);
    expect(a.salesTaxPercent).toBe(b.salesTaxPercent);
    expect(a.salesTaxPercent).toBe(10);
    expect(a.freeHealthcare).toBe(false);
    expect(b.freeHealthcare).toBe(false);
    // Their own basic income still differs.
    expect(a.allowancePerDay).not.toBe(b.allowancePerDay);
  });

  it('the emptier the treasury, the higher the shared tax', () => {
    const target = reserveTarget(council(0, 2));
    const nearly = platformFor(person(0, 0, 0), council(Math.floor(target * 0.9), 2)).salesTaxPercent;
    const empty = platformFor(person(0, 0, 0), council(0, 2)).salesTaxPercent;
    expect(empty).toBeGreaterThan(nearly);
  });

  it('a council that pays for healthcare keeps a bigger reserve, so it is short sooner', () => {
    const plain: CouncilState = { treasury: 0, staff: [], income: [], policies: { ...DEFAULT_POLICIES, freeHealthcare: false } };
    const clinic: CouncilState = { ...plain, policies: { ...DEFAULT_POLICIES, freeHealthcare: true } };
    expect(reserveTarget(clinic)).toBeGreaterThan(reserveTarget(plain));
  });
});

describe('voting for the closest platform', () => {
  const low: CouncilPolicies = { salesTaxPercent: 1, allowancePerDay: 0, freeHealthcare: false };
  const high: CouncilPolicies = { salesTaxPercent: 10, allowancePerDay: 20, freeHealthcare: true };

  it('a platform gap is zero for the same platform and grows with each policy that differs', () => {
    expect(platformGap(low, low)).toBe(0);
    expect(platformGap(low, { ...low, freeHealthcare: true })).toBe(1);
    expect(platformGap(low, high)).toBeGreaterThan(platformGap(low, { ...low, freeHealthcare: true }));
  });

  it('a voter backs the candidate whose platform matches theirs', () => {
    const voter = person(1, 1, 0.1); // Wants 1% tax, no basic income, no free healthcare: that is `low`.
    const candidates = [
      { id: 'high', platform: high, appeal: 1 },
      { id: 'low', platform: low, appeal: 1 },
    ];
    expect(ballotFor(voter, candidates, 0)).toBe('low');
    expect(ballotFor(voter, candidates, 0.999)).toBe('low');
  });

  it('equally close candidates share the vote by appeal, from the roll', () => {
    const voter = person(0.5, 0.5, 0.5);
    const candidates = [
      { id: 'a', platform: { ...preferencesOf(voter) }, appeal: 1 },
      { id: 'b', platform: { ...preferencesOf(voter) }, appeal: 3 },
    ];
    expect(ballotFor(voter, candidates, 0.1)).toBe('a');
    expect(ballotFor(voter, candidates, 0.9)).toBe('b');
  });

  it('a platform shared by every candidate makes the voters choose on their other policies', () => {
    const short = council(0, 2);
    const platforms = [person(1, 0, 0.9), person(0, 1, 0.1)].map((c) => platformFor(c, short));
    // Both candidates ask for the same tax and no healthcare, so their own basic income decides who is closest.
    const voter = person(1, 1, 0.1);
    const candidates = [
      { id: 'gentle', platform: platforms[0], appeal: 1 },
      { id: 'ruthless', platform: platforms[1], appeal: 1 },
    ];
    expect(ballotFor(voter, candidates, 0)).toBe('ruthless');
  });
});
