/**
 * The player's businesses frozen and put up at the pits (the user,
 * 2026-12-29; Chapter 9, story/pitLots.ts). They're split into lots, each
 * fought for at one town's pit. A frozen business trades on, but its
 * profit piles up in its till: it can't be run, sold or drawn on. Win the
 * fight and the lot is the player's again, tills and all. Lose, and it's
 * gone for good, to the politicians who arranged it. The crowd bets on the
 * fight like on any other, with their own money. No Phaser code here.
 */

import { FREEZE_RULES } from '../config/economy';
import type { Creature } from '../creatures/creature';
import { savingsOf } from './bankSimulation';
import { isJailed } from './justiceSimulation';
import { nearestTowns } from './migrationSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { attendChance, PIT_RULES, settlePool, stakeFor, stakeProblem, teamBackingChance, type Bet } from './pitSimulation';
import { businessesOwnedBy, clearLoan, intoPocket, record } from './playerActions';
import { pitIn } from './playerPit';
import { handOverBusiness, type FrozenAssetsEvent, type WorldState } from './world';

export { FREEZE_RULES };

/** Businesses fought for together, at one town's pit. */
export interface Lot {
  /** The town whose pit it was put up at. */
  townId: string;
  /** Where it's fought: that pit, or the nearest one open if it has closed since. */
  pitId: string;
  marketIds: string[];
}

/** The nearest open pit to a town, its own first. Null if there isn't one anywhere. */
export function nearestPit(world: WorldState, townId: string): string | null {
  for (const town of [townId, ...nearestTowns(townId, world.towns)]) {
    const pit = pitIn(world, town);
    if (pit) return pit;
  }
  return null;
}

/** The lots still to be fought for, the smallest first. */
export function lotsLeft(world: WorldState): Lot[] {
  const byTown = new Map<string, string[]>();
  for (const m of businessesOwnedBy(world, PLAYER_ID)) if (m.frozen) byTown.set(m.frozen, [...(byTown.get(m.frozen) ?? []), m.id]);
  return [...byTown]
    .flatMap(([townId, marketIds]) => {
      const pitId = nearestPit(world, townId);
      return pitId ? [{ townId, pitId, marketIds }] : [];
    })
    .sort((a, b) => a.marketIds.length - b.marketIds.length || a.townId.localeCompare(b.townId));
}

function frozenNews(world: WorldState, act: FrozenAssetsEvent['act'], businesses: number): WorldState {
  const event: FrozenAssetsEvent = { type: 'frozen-assets', day: world.day, marketId: null, ownerId: PLAYER_ID, act, businesses };
  return record(world, [event]);
}

/**
 * Everything the player owns is frozen and put up in lots at the pits
 * nearest each business: at most `mostLots`, the biggest, with the rest
 * added to whichever of those is nearest. (A bank can't be frozen: it's
 * the one doing it.) With no pit open anywhere, nothing is.
 */
export function freezeBusinesses(world: WorldState): WorldState {
  const byTown = new Map<string, string[]>();
  for (const m of businessesOwnedBy(world, PLAYER_ID)) {
    if (m.kind === 'bank') continue;
    const pit = nearestPit(world, townOfBuilding(m.buildingId));
    if (!pit) return world;
    const town = townOfBuilding(world.markets[pit].buildingId);
    byTown.set(town, [...(byTown.get(town) ?? []), m.id]);
  }
  if (byTown.size === 0) return world;
  const towns = [...byTown.keys()].sort((a, b) => byTown.get(b)!.length - byTown.get(a)!.length || a.localeCompare(b));
  const kept = towns.slice(0, FREEZE_RULES.mostLots);
  const markets = { ...world.markets };
  let count = 0;
  for (const [town, ids] of byTown) {
    const at = kept.includes(town) ? town : nearestTowns(town, kept)[0];
    for (const id of ids) {
      markets[id] = { ...markets[id], frozen: at };
      count++;
    }
  }
  return frozenNews({ ...world, markets }, 'frozen', count);
}

function thaw(world: WorldState, ids: readonly string[]): WorldState {
  const markets = { ...world.markets };
  for (const id of ids) {
    const { frozen: _thawed, ...market } = markets[id];
    markets[id] = market;
  }
  return { ...world, markets };
}

/** Whatever is still frozen is the player's again, with no fuss. */
export const thawAll = (world: WorldState) => thaw(world, Object.keys(world.markets).filter((id) => world.markets[id].frozen));

/** The fight for a lot is over: it's the player's again, or it's shared out among the other politicians, for nothing. (Any loan on it is settled, as when selling: see clearLoan.) */
export function settleLot(world: WorldState, townId: string, won: boolean): WorldState {
  const ids = businessesOwnedBy(world, PLAYER_ID).filter((m) => m.frozen === townId).map((m) => m.id);
  let next = world;
  if (won) {
    return frozenNews(thaw(world, ids), 'won', ids.length);
  }
  const friends = Object.keys(world.people)
    .filter((id) => !isPlayer(id) && world.people[id].role === 'politician' && !isJailed(world.people[id]))
    .sort((a, b) => savingsOf(world, b) - savingsOf(world, a) || a.localeCompare(b));
  if (friends.length === 0) return settleLot(world, townId, true);
  ids.forEach((id, i) => {
    const records = { people: { ...next.people }, markets: { ...next.markets }, gangs: { ...next.gangs }, officers: { ...next.officers }, councils: { ...next.councils } };
    // (The lot's own news covers all of these at once.)
    handOverBusiness(records, id, friends[i % friends.length], 0, world.day);
    next = clearLoan({ ...next, ...records }, id);
  });
  return frozenNews(next, 'lost', ids.length);
}

/** What the town puts on the fight: the player's team is `a`, the Council's champion `b`. */
export function crowdBets(world: WorldState, pitId: string, mine: readonly Creature[], theirs: readonly Creature[], random: () => number = Math.random): Bet[] {
  const town = townOfBuilding(world.markets[pitId].buildingId);
  const backMine = teamBackingChance(mine, theirs);
  const bets: Bet[] = [];
  for (const id of Object.keys(world.people).sort()) {
    const person = world.people[id];
    if (isPlayer(id) || person.townId !== town || isJailed(person) || bets.length >= FREEZE_RULES.crowd) continue;
    if (random() * 100 >= attendChance(person.traits.nerve)) continue;
    const amount = stakeFor(savingsOf(world, id), person.pitStreak ?? 0);
    if (amount !== null) bets.push({ personId: id, side: random() < backMine ? 'a' : 'b', amount });
  }
  return bets;
}

/** What the player may put on themselves, smallest first. */
export function ownStakes(world: WorldState): number[] {
  const savings = savingsOf(world, PLAYER_ID);
  const stakes = FREEZE_RULES.stakePercents.map((percent) => Math.floor((savings * percent) / 100)).filter((n) => stakeProblem(savings, n) === null);
  return [...new Set(stakes)];
}

/** The bets paid out: from everyone's savings into the pot, and from the pot to the winner's backers and the pit. `mine` is what came back to the player. */
export function settleBets(world: WorldState, pitId: string, bets: readonly Bet[], playerWon: boolean): { world: WorldState; mine: number } {
  let next = world;
  for (const { personId, amount } of bets) {
    const ready = intoPocket(next, amount, personId);
    next = { ...ready, people: { ...ready.people, [personId]: { ...ready.people[personId], bank: ready.people[personId].bank - amount } } };
  }
  const winner = playerWon ? 'a' : 'b';
  const pot = bets.reduce((sum, b) => sum + b.amount, 0);
  const against = bets.reduce((sum, b) => sum + (b.side === winner ? 0 : b.amount), 0);
  // (With next to nobody betting the other way, the pit waives its cut: a winning bet never pays back less than it cost.)
  const { payouts, house } = settlePool(bets, winner, against * 100 < pot * PIT_RULES.cutPercent ? 0 : PIT_RULES.cutPercent);
  const people = { ...next.people };
  for (const [id, coins] of Object.entries(payouts)) people[id] = { ...people[id], bank: people[id].bank + coins };
  const pit = next.markets[pitId];
  return { world: { ...next, people, markets: { ...next.markets, [pitId]: { ...pit, cash: pit.cash + house } } }, mine: payouts[PLAYER_ID] ?? 0 };
}
