/**
 * Council platforms (the user's design, 2026-12-06). A council has three
 * policies a candidate can campaign on: sales tax (1% to 10%), universal basic
 * income (0 to 20 coins a day) and subsidised healthcare (yes or no).
 *
 * Each person's own traits give them a preferred level for each policy:
 *  - ambition sets sales tax: ambitious people want it low (1%), the rest high (10%);
 *  - ruthlessness sets basic income: ruthless people want it low (0), gentler people high (20);
 *  - nerve sets healthcare: people with nerve want free healthcare, the rest don't.
 *
 * A candidate campaigns on their own preferences, except when the town is
 * short of money: then every candidate campaigns on the same higher tax and
 * against free healthcare, because all of them can see the town can't go on
 * without the money. Voters pick the candidate whose platform is closest to
 * their own preferences, ties broken by appeal (see voting.ts).
 */

import type { PersonState } from './people';
import { COUNCIL_RULES, POLICY_RANGES, councilWages, policiesOf, type CouncilPolicies, type CouncilState } from './councilSimulation';
import { pickCandidate } from './voting';
import { scoreBetween, voteGapAdjustment, type Relationships } from './relationships';

export const PLATFORM_RULES = {
  /** Sales tax every candidate campaigns on when the town is short of money: this at a treasury of 0, falling to half of it at its reserve target. */
  shortTaxAtEmpty: 10,
  shortTaxAtTarget: 5,
} as const;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** What a council wants to keep in its treasury: its reserve of wages, plus the reserve of the clinic's subsidy if it pays one. */
export function reserveTarget(council: CouncilState): number {
  const subsidy = policiesOf(council).freeHealthcare ? COUNCIL_RULES.vetSubsidyPerDay : 0;
  return (councilWages(council) + subsidy) * COUNCIL_RULES.reserveDays;
}

/** Where a person's own traits put them on each policy. */
export function preferencesOf(person: PersonState): CouncilPolicies {
  const { ambition, ruthlessness, nerve } = person.traits;
  const tax = POLICY_RANGES.salesTaxPercent;
  const allowance = POLICY_RANGES.allowancePerDay;
  return {
    salesTaxPercent: clamp(Math.round(tax.max - (tax.max - tax.min) * ambition), tax.min, tax.max),
    allowancePerDay: clamp(Math.round(allowance.max * (1 - ruthlessness)), allowance.min, allowance.max),
    freeHealthcare: nerve >= 0.5,
  };
}

/**
 * The platform a candidate campaigns on: their own preferences, unless the
 * town is short of money (its treasury below its reserve target). Then every
 * candidate asks for the same sales tax, which rises the emptier the treasury
 * is, and nobody asks for free healthcare.
 */
export function platformFor(candidate: PersonState, council: CouncilState): CouncilPolicies {
  const own = preferencesOf(candidate);
  const target = reserveTarget(council);
  if (target === 0 || council.treasury >= target) return own;
  const ratio = Math.max(0, council.treasury) / target;
  const tax = Math.round(PLATFORM_RULES.shortTaxAtTarget + (PLATFORM_RULES.shortTaxAtEmpty - PLATFORM_RULES.shortTaxAtTarget) * (1 - ratio));
  return { ...own, salesTaxPercent: clamp(tax, POLICY_RANGES.salesTaxPercent.min, POLICY_RANGES.salesTaxPercent.max), freeHealthcare: false };
}

/** How far apart a voter's preferences and a platform are: each policy's gap as a share of its range, healthcare counting as a whole gap. */
export function platformGap(preferred: CouncilPolicies, platform: CouncilPolicies): number {
  const tax = POLICY_RANGES.salesTaxPercent;
  const allowance = POLICY_RANGES.allowancePerDay;
  const gap =
    Math.abs(preferred.salesTaxPercent - platform.salesTaxPercent) / (tax.max - tax.min) +
    Math.abs(preferred.allowancePerDay - platform.allowancePerDay) / (allowance.max - allowance.min) +
    (preferred.freeHealthcare === platform.freeHealthcare ? 0 : 1);
  return Math.round(gap * 1e9) / 1e9;
}

/**
 * The candidate a voter backs: the one whose platform is closest to the
 * voter's preferences. Equally close candidates share it out by appeal, from a roll in [0, 1).
 */
export function ballotFor(
  voter: PersonState,
  candidates: readonly { id: string; platform: CouncilPolicies; appeal: number }[],
  roll: number,
  voterId?: string,
  relationships: Relationships = {},
): string {
  const preferred = preferencesOf(voter);
  // A voter's feelings for a candidate move how close their platform seems (see relationships.ts).
  const gaps = candidates.map((c) => platformGap(preferred, c.platform) + (voterId === undefined ? 0 : voteGapAdjustment(scoreBetween(relationships, voterId, c.id))));
  const best = Math.min(...gaps);
  const tied = candidates.filter((_, i) => gaps[i] === best);
  return pickCandidate(
    tied.map((c) => c.id),
    tied.map((c) => c.appeal),
    roll,
  );
}
