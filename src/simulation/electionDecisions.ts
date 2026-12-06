/**
 * NPC decisions in council elections: who runs, and who bribes a gang to
 * supervise the vote. The rules for what a bid does are in voting.ts; this
 * file decides whether people use them.
 *
 * Who runs (the "ways out" from the design notes): an ordinary adult stands
 * with a small chance, more with ambition. People with less than their
 * town's median savings are more likely to stand, and so are gang members
 * and police, who may want out. The player never stands by this rule; they
 * stand only by their own choice (see councilElections.ts).
 *
 * Who bribes: a candidate who is ruthless enough and has savings to spare
 * bids to the strongest gang in the town. The bid is a share of their savings,
 * bigger for the ruthless. Only one bid per candidate, and the gang backs the
 * highest bidder (voting.ts).
 *
 * Pure functions. Rolls come in as numbers in [0, 1).
 */

import type { PersonState } from './people';
import type { SeatBid, TownGang } from './voting';
import { fightStrength } from './voting';

export const DECISION_RULES = {
  /** The chance, in percent, that an ordinary adult with average ambition stands in a town's election. Ambition scales it: runPercent times (0.5 + ambition). */
  runPercent: 5,
  /** People with less than the town's median savings are this many times as likely to stand. */
  poorRunFactor: 1.5,
  /** Gang members and police are this many times as likely to stand: winning is a way out. */
  wayOutRunFactor: 2,
  /** A candidate bids only if they are at least this ruthless (0 to 1). */
  bribeRuthlessness: 0.4,
  /** A candidate bids only with at least this much savings, in coins. */
  minBribe: 100,
  /** A bid is this share of savings, plus this much per unit of ruthlessness. */
  bidShareBase: 0.1,
  bidShareRuthless: 0.3,
} as const;

/** The chance, from 0 to 1, that someone stands in this election. */
export function runChance(person: PersonState, medianSavings: number): number {
  const factors =
    (person.bank < medianSavings ? DECISION_RULES.poorRunFactor : 1) *
    (person.role === 'gang-member' || person.role === 'officer' ? DECISION_RULES.wayOutRunFactor : 1);
  return ((DECISION_RULES.runPercent / 100) * (0.5 + person.traits.ambition) * factors);
}

/** Whether someone stands, from a roll in [0, 1). */
export function decidesToRun(person: PersonState, medianSavings: number, roll: number): boolean {
  return roll < runChance(person, medianSavings);
}

/** How much a candidate bids for supervision: a share of their savings, more if they are ruthless. Never more than they have. */
export function bidAmount(candidate: PersonState): number {
  const share = DECISION_RULES.bidShareBase + DECISION_RULES.bidShareRuthless * candidate.traits.ruthlessness;
  return Math.min(Math.max(0, candidate.bank), Math.round(Math.max(0, candidate.bank) * share));
}

/**
 * The bids the town's candidates make, without anyone asking them to: each
 * ruthless candidate with savings to spare bids to the strongest gang in the
 * town (the most fight strength among its members; ties go to the earlier id).
 */
export function candidateBids(candidates: readonly string[], people: Readonly<Record<string, PersonState>>, townGangs: readonly TownGang[], isPlayerId: (id: string) => boolean): SeatBid[] {
  if (townGangs.length === 0) return [];
  const strongest = [...townGangs].sort((a, b) => {
    const sa = a.memberStrengths.reduce((s, x) => s + x, 0);
    const sb = b.memberStrengths.reduce((s, x) => s + x, 0);
    return sb - sa || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  })[0];
  const bids: SeatBid[] = [];
  for (const id of candidates) {
    const person = people[id];
    if (!person || isPlayerId(id)) continue;
    if (person.traits.ruthlessness < DECISION_RULES.bribeRuthlessness || person.bank < DECISION_RULES.minBribe) continue;
    const amount = bidAmount(person);
    if (amount > 0) bids.push({ gangId: strongest.id, candidateId: id, amount });
  }
  return bids;
}

/** The fight strength of a gang's members in town, as voting.ts counts it. */
export function strengthsOf(memberIds: readonly string[], people: Readonly<Record<string, PersonState>>): number[] {
  return memberIds.map((id) => fightStrength(people[id]));
}
