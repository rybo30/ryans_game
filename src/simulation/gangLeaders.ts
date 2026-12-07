/**
 * Gang leaders (Phase F, step 3; the user's design, 2026-12-06). Members elect
 * the leader, and all votes are equal. Each member's score is the strength of
 * their creatures, plus their money, plus the businesses they own. The highest
 * scorer leads.
 *
 * The members' mood toward the leader rises while the gang grows in money and
 * members, and falls while it shrinks in both. When it has fallen far enough,
 * the members overthrow the leader: they kill them (see runPack in
 * world.ts), and elect a new one with a fresh mood.
 */

import type { PersonState } from './people';
import type { FoodMarketState } from './foodMarketSimulation';
import type { GangState } from './gangSimulation';

export const LEADER_RULES = {
  /** Savings worth one point of a member's leadership score. */
  coinsPerPoint: 100,
  /** Points for each business a member owns. */
  businessPoints: 10,
  /** The mood toward a leader runs from this far against them (the members overthrow them) to this far for them. */
  moodLimit: 10,
} as const;

/** A member's score: the attack of their creatures, plus their money, plus their businesses. */
export function leaderScore(personId: string, people: Readonly<Record<string, PersonState>>, markets: Readonly<Record<string, FoodMarketState>>): number {
  const person = people[personId];
  if (!person) return -Infinity;
  const creatures = (person.creatures ?? []).reduce((sum, c) => sum + c.attack, 0);
  const money = Math.floor(Math.max(0, person.bank) / LEADER_RULES.coinsPerPoint);
  const businesses = Object.values(markets).filter((m) => m.ownerId === personId).length * LEADER_RULES.businessPoints;
  return creatures + money + businesses;
}

/** The highest scorer among the members still in the world (ties go to the earlier id), or null if none is. */
export function electLeader(
  memberIds: readonly string[],
  people: Readonly<Record<string, PersonState>>,
  markets: Readonly<Record<string, FoodMarketState>>,
): string | null {
  const living = memberIds.filter((id) => people[id] !== undefined).sort();
  let best: string | null = null;
  let bestScore = -Infinity;
  for (const id of living) {
    const score = leaderScore(id, people, markets);
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}

/**
 * How the members' mood toward their leader moves in a day: up one while the
 * gang grows in money and members (or grows in one and holds the other), down
 * one while it shrinks in both (or shrinks in one and holds the other), and
 * unchanged otherwise.
 */
export function moodChange(
  before: { bank: number; members: number },
  after: { bank: number; members: number },
): number {
  const money = Math.sign(after.bank - before.bank);
  const people = Math.sign(after.members - before.members);
  if ((money > 0 && people >= 0) || (money >= 0 && people > 0)) return 1;
  if ((money < 0 && people <= 0) || (money <= 0 && people < 0)) return -1;
  return 0;
}

/** A mood, kept within the limits. */
export function clampMood(mood: number): number {
  return Math.min(LEADER_RULES.moodLimit, Math.max(-LEADER_RULES.moodLimit, mood));
}

/**
 * Gangs whose leader has left (to win a seat, say, or in the cells) are given
 * a new one at the end of the day: the highest scorer among those left, with a
 * fresh mood. (The leader's departure is news of its own.)
 */
export function replaceLostLeaders(
  gangs: Readonly<Record<string, GangState>>,
  people: Readonly<Record<string, PersonState>>,
  markets: Readonly<Record<string, FoodMarketState>>,
): Record<string, GangState> {
  const out: Record<string, GangState> = { ...gangs };
  for (const id of Object.keys(gangs)) {
    const gang = gangs[id];
    if (!gang.leaderId || gang.memberIds.includes(gang.leaderId)) continue;
    out[id] = { ...gang, leaderId: electLeader(gang.memberIds, people, markets), leaderMood: 0 };
  }
  return out;
}
