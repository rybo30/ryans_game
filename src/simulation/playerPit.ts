/**
 * The player at a fighting pit (creatures step 7, part 2; the user, 2026-12-04;
 * see pitSimulation.ts and docs/CREATURES.md). No Phaser code.
 *
 * - **Bets on the card.** Each pit's card for its night (who fights whom) is
 *   made the night before. On fight night the player backs one fighter in a
 *   bout, for a stake they choose (`BET_RULES`: at least 10 coins, at most 75% of savings), taken when the night runs. The
 *   night's fights settle the bets (see world.ts): a winning backer shares the
 *   pool after the pit's cut, as anyone does.
 * - **A fight of their own.** On any day the player may fight with their
 *   whole team (every creature they carry that's on its feet). They pay the
 *   entry fee, and a challenger whose team is of similar strength (an owner
 *   from the town or the nearest towns, not on the card) pays theirs. The fight is a real battle on the battle screen, and
 *   the winner takes both fees. Backing down counts as a loss. The pit takes
 *   nothing from a bout the player fights; its cut is of the betting pools.
 */

import type { BattleOutcome } from '../battle/battle';
import type { Creature } from '../creatures/creature';
import { experienceFor, gainExperience } from '../creatures/experience';
import { strength } from '../creatures/fight';
import { savingsOf } from './bankSimulation';
import { isJailed } from './justiceSimulation';
import { nearestTowns } from './migrationSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { BET_RULES, isFightNight, maxStake, PIT_RULES, stakeProblem, type PitCard } from './pitSimulation';
import { intoPocket } from './playerActions';
import type { WorldState } from './world';

/** The pit in this town, if there is one open (at most one a town). */
export function pitIn(world: WorldState, townId: string | null): string | null {
  if (!townId) return null;
  return (
    Object.keys(world.markets)
      .sort()
      .find((id) => {
        const market = world.markets[id];
        return market.kind === 'pit' && !market.wrecked && townOfBuilding(market.buildingId) === townId;
      }) ?? null
  );
}

/** The card a pit fights tonight, if it has one (the card is made the night before). */
export function tonightsCard(world: WorldState, pitId: string): PitCard | null {
  const card = world.markets[pitId]?.card;
  return card && card.night === world.day ? card : null;
}

/** The next fight night at or after `day` (within a week, as every pit has one). */
export function nextFightNight(pitId: string, day: number): number {
  for (let d = day; d < day + 7; d++) if (isFightNight(pitId, d)) return d;
  return day + 7;
}

/** Why a bet or a fight didn't happen. */
export type PitRefusal = 'no-pit' | 'not-fight-night' | 'no-card' | 'no-such-bout' | 'no-creature' | 'cannot-afford' | 'no-challenger' | 'too-small' | 'too-big';

export type BetOutcome = { done: true; amount: number } | { done: false; reason: PitRefusal };

/**
 * The player backs fighter `side` in bout `bout` of tonight's card, for the
 * pit's bet. A second bet on the same bout replaces the first. The stake is
 * only taken when the night's fights run (as with everyone's bets), so it
 * must be affordable then; with savings short by the night, the bet is void.
 */
export function placeBet(world: WorldState, pitId: string, bout: number, side: 'a' | 'b', amount: number): { world: WorldState; outcome: BetOutcome } {
  const no = (reason: PitRefusal) => ({ world, outcome: { done: false as const, reason } });
  const market = world.markets[pitId];
  if (!market || market.kind !== 'pit' || market.wrecked) return no('no-pit');
  const card = tonightsCard(world, pitId);
  if (!card) return no('no-card');
  if (bout < 0 || bout >= card.bouts.length) return no('no-such-bout');
  const savings = savingsOf(world, PLAYER_ID);
  const problem = stakeProblem(savings, amount);
  if (problem) return no(problem);
  const bets = [...card.bets.filter((b) => b.bout !== bout), { bout, side, amount }];
  const next: WorldState = { ...world, markets: { ...world.markets, [pitId]: { ...market, card: { ...card, bets } } } };
  return { world: next, outcome: { done: true, amount } };
}

/**
 * The player's stake, moved up or down by `delta` coins (the panel's + and -),
 * kept within what they're allowed: at least the minimum, at most the cap on their savings.
 */
export function adjustStake(current: number, delta: number, savings: number): number {
  const top = Math.max(BET_RULES.minStake, maxStake(savings));
  return Math.max(BET_RULES.minStake, Math.min(top, current + delta));
}

/** One of a team's creatures: where it is in its owner's carried creatures, and the creature. */
export interface TeamMember {
  index: number;
  creature: Creature;
}

/** The player's fight at a pit: who they'll fight, their team (sent out in this order), and the fee each pays. */
export interface Challenge {
  pitId: string;
  fee: number;
  challenger: { personId: string; team: TeamMember[] };
}

export type ChallengeOutcome = { done: true; challenge: Challenge } | { done: false; reason: PitRefusal };

/** How strong a team is: its standing creatures' strength, added up. */
export function teamStrength(team: readonly Creature[]): number {
  return team.filter((c) => c.health > 0).reduce((sum, c) => sum + strength(c), 0);
}

/** Someone's creatures on their feet, in the order they carry them: the team they'd take into a pit. */
export function standingTeam(creatures: readonly Creature[] | undefined): TeamMember[] {
  return (creatures ?? []).map((creature, index) => ({ creature, index })).filter((c) => c.creature.health > 0);
}

/**
 * The house's team: of the pit owner's creatures on their feet, the group
 * whose strength is closest to the player's team (fewer creatures on a tie),
 * so the house sends out a fair fight rather than everything it has.
 */
function houseTeam(standing: readonly TeamMember[], target: number): TeamMember[] {
  let best: TeamMember[] = [];
  let bestGap = Infinity;
  const list = standing.slice(0, 6);
  for (let mask = 1; mask < 1 << list.length; mask++) {
    const team = list.filter((_, i) => mask & (1 << i));
    const gap = Math.abs(teamStrength(team.map((m) => m.creature)) - target);
    if (gap < bestGap || (gap === bestGap && team.length < best.length)) {
      best = team;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Who the player would fight at this pit, with their whole team `mine` (the
 * user, 2026-12-22: a pit fight uses every creature each side carries, not
 * just the strongest), on any day (the user, 2026-12-20: the player never
 * waits for fight night; the card of bouts and the betting stay weekly): an
 * owner from the pit's town or the nearest towns, with a creature on its
 * feet and the fee to hand, not on tonight's card, whose team is closest in
 * strength. With nobody like that about, the pit's owner sends out a team
 * of their own (the house stable), as close in strength as they can make it.
 */
export function challengeFor(world: WorldState, pitId: string, mine: readonly Creature[]): ChallengeOutcome {
  const no = (reason: PitRefusal) => ({ done: false as const, reason });
  const market = world.markets[pitId];
  if (!market || market.kind !== 'pit' || market.wrecked) return no('no-pit');
  if (!mine.some((c) => c.health > 0)) return no('no-creature');
  if (savingsOf(world, PLAYER_ID) < PIT_RULES.entryFee) return no('cannot-afford');
  const town = townOfBuilding(market.buildingId);
  const towns = [town, ...nearestTowns(town, world.towns).slice(0, PIT_RULES.nearbyTowns)];
  const onCard = new Set((tonightsCard(world, pitId)?.bouts ?? []).flatMap((b) => [b.a.personId, b.b.personId]));
  const target = teamStrength(mine);
  const candidates: { personId: string; team: TeamMember[] }[] = [];
  for (const id of Object.keys(world.people).sort()) {
    const person = world.people[id];
    // (The pit's owner isn't one of them: they fight only as the house, below.)
    if (id === PLAYER_ID || id === market.ownerId || !towns.includes(person.townId) || onCard.has(id) || isJailed(person)) continue;
    if (savingsOf(world, id) < PIT_RULES.entryFee) continue;
    const team = standingTeam(person.creatures);
    if (team.length > 0) candidates.push({ personId: id, team });
  }
  const gap = (c: { team: TeamMember[] }) => Math.abs(teamStrength(c.team.map((m) => m.creature)) - target);
  if (candidates.length === 0) {
    // The house stable: the owner's own creatures on their feet, if they can put up the fee.
    const owner = world.people[market.ownerId];
    if (owner && market.ownerId !== PLAYER_ID && !isJailed(owner) && savingsOf(world, market.ownerId) >= PIT_RULES.entryFee) {
      const team = houseTeam(standingTeam(owner.creatures), target);
      if (team.length > 0) candidates.push({ personId: market.ownerId, team });
    }
  }
  if (candidates.length === 0) return no('no-challenger');
  const closest = candidates.reduce((x, y) => (gap(y) < gap(x) ? y : x));
  return { done: true, challenge: { pitId, fee: PIT_RULES.entryFee, challenger: closest } };
}

/**
 * The fight is over: both pay the entry fee, the winner takes both (the
 * loser pays, as everywhere), and the challenger's creatures go back as they
 * ended the fight (`challengerTeam`, in the order of the challenge's team).
 * If the challenger won, their strongest creature still standing learns from
 * the health their team took off the player's (`playerHealthTaken`). (The
 * player's own creatures learn on the battle screen's side, as in any trainer fight.)
 */
export function settleChallenge(
  world: WorldState,
  challenge: Challenge,
  fight: { outcome: BattleOutcome; challengerTeam: readonly Creature[]; playerHealthTaken: number },
): { world: WorldState; challengerTeam: Creature[] } {
  const { fee, challenger } = challenge;
  const paidByPlayer = intoPocket(world, fee);
  const payer = { ...paidByPlayer, people: { ...paidByPlayer.people, [PLAYER_ID]: { ...paidByPlayer.people[PLAYER_ID], bank: paidByPlayer.people[PLAYER_ID].bank - fee } } };
  const readied = intoPocket(payer, fee, challenger.personId);
  const paid = { ...readied, people: { ...readied.people, [challenger.personId]: { ...readied.people[challenger.personId], bank: readied.people[challenger.personId].bank - fee } } };
  const playerWon = fight.outcome === 'won';
  const winnerId = playerWon ? PLAYER_ID : challenger.personId;
  const people = { ...paid.people, [winnerId]: { ...paid.people[winnerId], bank: paid.people[winnerId].bank + 2 * fee } };
  const after = challenger.team.map((m, i) => fight.challengerTeam[i] ?? m.creature);
  if (!playerWon) {
    const learner = strongestStanding(after);
    if (learner >= 0) after[learner] = gainExperience(after[learner], experienceFor(Math.max(0, fight.playerHealthTaken))).creature;
  }
  const byIndex = new Map(challenger.team.map((m, i) => [m.index, after[i]]));
  const creatures = (people[challenger.personId].creatures ?? []).map((c, i) => byIndex.get(i) ?? c);
  people[challenger.personId] = { ...people[challenger.personId], creatures };
  return { world: { ...paid, people }, challengerTeam: after };
}

/** The index of the player's strongest creature on its feet, or -1 if none is. */
export function strongestStanding(party: readonly Creature[]): number {
  let best = -1;
  party.forEach((c, i) => {
    if (c.health > 0 && (best < 0 || strength(c) > strength(party[best]))) best = i;
  });
  return best;
}
