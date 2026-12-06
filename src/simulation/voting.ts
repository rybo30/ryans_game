/**
 * How people vote (the rules, decided 2026-12-06; see the hierarchy notes).
 *
 * - Every vote counts the same. Anyone in town on election day votes.
 * - Without a supervisor, a voter picks a candidate at random, but people
 *   who look well off are more likely to be picked (a voter's pick is weighted
 *   by each candidate's savings).
 * - A politician can bribe a gang to supervise a town's vote. A gang backs
 *   its highest bidder. If rival gangs are each bribed, they fight, and the
 *   stronger gang (more members, tougher ones) supervises.
 * - A supervising gang fights voters: each member fights one voter who isn't
 *   in the gang. A voter who loses backs the briber. The bribe is paid to the
 *   gang.
 *
 * Who decides to bribe, and who decides to stand, is NPC logic for later. This
 * file only says what happens once a bid is made. Pure functions: rolls come
 * in as numbers in [0, 1), so the same rolls always give the same result.
 */

import type { PersonState } from './people';

export const VOTING_RULES = {
  /** A candidate's appeal to voters: 1, plus their savings in thousands, capped at this many thousands. */
  appealCapThousands: 10,
} as const;

/** How hard someone is to push around in a fight: from 0.5 to 1.5, by ruthlessness. */
export function fightStrength(person: PersonState): number {
  return 0.5 + person.traits.ruthlessness;
}

/** How much a candidate looks like a safe pick to voters: the more savings, the more appeal. */
export function appealOf(candidate: PersonState): number {
  return 1 + Math.min(Math.max(0, candidate.bank), VOTING_RULES.appealCapThousands * 1000) / 1000;
}

/** A voter's pick among the candidates, weighted by each one's appeal, from a roll in [0, 1). */
export function pickCandidate(candidates: readonly string[], appeal: readonly number[], roll: number): string {
  const total = appeal.reduce((sum, a) => sum + a, 0);
  let target = roll * total;
  for (let i = 0; i < candidates.length; i++) {
    target -= appeal[i];
    if (target < 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

/** Whether a voter beats a gang member in a fight, from a roll in [0, 1): the stronger one wins more often. */
export function winsFight(voterStrength: number, memberStrength: number, roll: number): boolean {
  return roll < voterStrength / (voterStrength + memberStrength);
}

/** A bribe: a candidate pays a gang to supervise the vote, offering `amount`. */
export interface SeatBid {
  gangId: string;
  candidateId: string;
  amount: number;
}

/** A gang that supervises a town's vote: whom it backs, what it was paid, and its members who are in the town. */
export interface Supervision {
  gangId: string;
  candidateId: string;
  amount: number;
}

/** A gang with members in the town, and their fight strengths. */
export interface TownGang {
  id: string;
  memberStrengths: number[];
}

/**
 * The gang that supervises the vote, if any bribe reaches one. Each gang backs
 * its highest bidder (ties go to the earlier candidate's name). If two or more
 * gangs back someone, they fight, and the chance that a gang wins is its share
 * of the total strength among them (the roll decides).
 */
export function pickSupervisor(bids: readonly SeatBid[], gangs: readonly TownGang[], roll: number): Supervision | null {
  const gangOf = new Map(gangs.map((g) => [g.id, g] as const));
  const backed: Supervision[] = [];
  for (const gang of [...gangs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
    const bidsHere = bids.filter((b) => b.gangId === gang.id && b.amount > 0);
    if (bidsHere.length === 0) continue;
    const best = [...bidsHere].sort((a, b) => b.amount - a.amount || (a.candidateId < b.candidateId ? -1 : a.candidateId > b.candidateId ? 1 : 0))[0];
    backed.push({ gangId: gang.id, candidateId: best.candidateId, amount: best.amount });
  }
  if (backed.length === 0) return null;
  if (backed.length === 1) return backed[0];
  const strengths = backed.map((s) => gangOf.get(s.gangId)!.memberStrengths.reduce((sum, x) => sum + x, 0));
  const total = strengths.reduce((sum, x) => sum + x, 0);
  let target = roll * total;
  for (let i = 0; i < backed.length; i++) {
    target -= strengths[i];
    if (target < 0) return backed[i];
  }
  return backed[backed.length - 1];
}
