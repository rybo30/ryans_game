/**
 * Adverts in elections (the user's design, 2026-12-23): in any election, a
 * candidate can pay a media company to make people think they get on with
 * them better than they do.
 *
 * - Each voter may or may not see a candidate's adverts: the more is spent
 *   for each voter, the more of them do, with less gained by each extra coin.
 * - A voter who saw them votes as if their feelings for that candidate were
 *   much warmer. It lasts for the vote only: nobody's real feelings change.
 * - Opponents' adverts offset: a voter who saw both sides' feels no
 *   different between them.
 * - Unlike a bribe, adverts are paid for win or lose, on election day. The
 *   money is the media company's takings. A candidate who owns a media
 *   company uses their own.
 *
 * NPC candidates with money to spare and the ambition buy them too (the
 * ruthless bribe gangs; see electionDecisions.ts). Pure functions.
 */

import { ELECTION_AD_RULES as RULES } from '../config/economy';
import type { FoodMarketState } from './foodMarketSimulation';
import { nearestTowns } from './migrationSimulation';
import { townOfBuilding, type PersonState } from './people';
import { SeededRandom } from './random';
import { pairKey, scoreBetween, type Relationships } from './relationships';
export { ELECTION_AD_RULES } from '../config/economy';

/** One candidate's adverts in one election: what they spent, and at which media company. */
export interface ElectionAds {
  candidateId: string;
  companyId: string;
  coins: number;
}

/** The share of voters, from 0 to 1, who see adverts costing this much, in an election with this many voters. */
export function adReach(coins: number, voters: number): number {
  if (coins <= 0 || voters <= 0) return 0;
  return ((RULES.mostReachPercent / 100) * coins) / (coins + voters * RULES.coinsPerVoterForHalf);
}

/** How the voters feel about the candidates as far as this vote goes: their real feelings, and what the adverts did to them. */
export function feelingsAfterAds(relationships: Relationships, ads: readonly ElectionAds[], voters: readonly string[], seed: number): Relationships {
  const running = ads.filter((a) => a.coins > 0);
  if (running.length === 0) return relationships;
  const random = new SeededRandom((seed ^ 0xad5) >>> 0);
  const seen: Record<string, number> = {};
  for (const ad of [...running].sort((a, b) => (a.candidateId < b.candidateId ? -1 : 1))) {
    const reach = adReach(ad.coins, voters.length);
    for (const voter of voters) {
      if (random.next() >= reach || voter === ad.candidateId) continue;
      seen[pairKey(voter, ad.candidateId)] = scoreBetween(relationships, voter, ad.candidateId) + RULES.warmth;
    }
  }
  return { ...relationships, ...seen };
}

/** What an NPC candidate spends on adverts out of `wealth`: nothing unless they're ambitious and have some to spare. */
export function adBudget(candidate: PersonState, wealth: number): number {
  if (candidate.traits.ambition < RULES.ambition || wealth < RULES.leastWealth) return 0;
  return Math.floor((wealth * (RULES.sharePercent + RULES.shareAmbitiousPercent * candidate.traits.ambition)) / 100);
}

/** The media company a candidate living in this town would use: their own, or else the nearest that's open. Null if there is none. */
export function adCompanyFor(candidateId: string, townId: string, markets: Readonly<Record<string, FoodMarketState>>, towns: readonly string[]): string | null {
  const open = Object.values(markets)
    .filter((m) => m.kind === 'media' && !m.wrecked)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const own = open.find((m) => m.ownerId === candidateId);
  if (own || open.length === 0) return own?.id ?? null;
  const order = [townId, ...nearestTowns(townId, towns)];
  const distance = (m: FoodMarketState) => {
    const at = order.indexOf(townOfBuilding(m.buildingId));
    return at === -1 ? order.length : at;
  };
  return open.reduce((best, m) => (distance(m) < distance(best) ? m : best)).id;
}

/** A media company paid for a candidate's adverts: into its till, and part of the day's profit. */
export function paidForAds(company: FoodMarketState, coins: number): FoodMarketState {
  const last = company.profitHistory.at(-1) ?? 0;
  return { ...company, cash: company.cash + coins, profitHistory: [...company.profitHistory.slice(0, -1), last + coins] };
}

/** "about 33% of voters see it": how the menus say a reach. */
export const reachWords = (coins: number, voters: number): string => `about ${Math.round(adReach(coins, voters) * 100)}% of voters see it`;

/** What the player can choose to spend on adverts. */
export const AD_AMOUNTS = [50, 100, 250, 500, 1000, 2500, 5000] as const;
