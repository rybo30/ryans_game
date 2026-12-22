import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { checkMoney } from './healthChecks';
import { isFightNight, PIT_RULES } from './pitSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { challengeFor, placeBet, settleChallenge, strongestStanding, teamStrength, tonightsCard } from './playerPit';
import { BET_RULES } from './pitSimulation';
import { withPlayer } from './playerActions';
import { findFighter, fighterOf } from './pitSimulation';
import { createWorldState, endDay, type WorldState } from './world';
import { savingsOf } from './bankSimulation';

const beast = (level: number, health = level, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health });

/** A world with the player, a pit in a shop's storefront, a fight night on the day it's set to, and two NPCs with creatures on a card for it. */
function setUp() {
  const base = withPlayer(createWorldState(1));
  const townPeople = (townId: string) => Object.keys(base.people).filter((id) => id !== PLAYER_ID && base.people[id].townId === townId);
  const shop = Object.values(base.markets)
    .sort((a, b) => a.id.localeCompare(b.id))
    .find((m) => m.kind === 'shop' && townPeople(townOfBuilding(m.buildingId)).length >= 3)!;
  const pitId = shop.id;
  const night = Array.from({ length: 14 }, (_, i) => i + 1).find((d) => isFightNight(pitId, d))!;
  const town = townOfBuilding(shop.buildingId);
  const [a, b, c] = Object.keys(base.people)
    .filter((id) => id !== PLAYER_ID && base.people[id].townId === town)
    .sort()
    .slice(0, 3);
  const world: WorldState = {
    ...base,
    day: night,
    markets: { ...base.markets, [pitId]: { ...shop, kind: 'pit', price: PIT_RULES.admission, card: undefined } },
    people: {
      ...base.people,
      [PLAYER_ID]: { ...base.people[PLAYER_ID], bank: 100, creatures: [beast(6)] },
      [a]: { ...base.people[a], bank: 500, creatures: [beast(5)] },
      [b]: { ...base.people[b], bank: 500, creatures: [beast(5, 5, 'dragon')] },
      [c]: { ...base.people[c], bank: 500, creatures: [beast(4, 4, 'sharky')] },
    },
  };
  const card = { night, bouts: [{ a: fighterOf({ personId: a, index: 0, creature: beast(5) }), b: fighterOf({ personId: b, index: 0, creature: beast(5, 5, 'dragon') }) }], bets: [] };
  return { world: { ...world, markets: { ...world.markets, [pitId]: { ...world.markets[pitId], card } } }, pitId, a, b, c, night, town };
}

describe('the player at a fighting pit', () => {
  it('bets a fixed stake from savings on a fighter in tonight\'s card', () => {
    const { world, pitId, night } = setUp();
    const bet = placeBet(world, pitId, 0, 'a', BET_RULES.minStake);
    expect(bet.outcome).toEqual({ done: true, amount: BET_RULES.minStake });
    expect(savingsOf(bet.world, PLAYER_ID)).toBe(100);
    expect(tonightsCard(bet.world, pitId)?.bets).toEqual([{ bout: 0, side: 'a', amount: BET_RULES.minStake }]);
    expect(night).toBe(world.day);
  });

  it('a second bet on the same bout replaces the first', () => {
    const { world, pitId } = setUp();
    const once = placeBet(world, pitId, 0, 'a', BET_RULES.minStake).world;
    const twice = placeBet(once, pitId, 0, 'b', BET_RULES.minStake);
    expect(savingsOf(twice.world, PLAYER_ID)).toBe(100);
    expect(tonightsCard(twice.world, pitId)?.bets).toEqual([{ bout: 0, side: 'b', amount: BET_RULES.minStake }]);
  });

  it('refuses without a card for tonight, a missing bout, or the money', () => {
    const { world, pitId, night } = setUp();
    expect(placeBet({ ...world, day: night + 1 }, pitId, 0, 'a', BET_RULES.minStake).outcome).toEqual({ done: false, reason: 'no-card' });
    expect(placeBet(world, pitId, 5, 'a', BET_RULES.minStake).outcome).toEqual({ done: false, reason: 'no-such-bout' });
    const broke = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 3 } } };
    expect(placeBet(broke, pitId, 0, 'a', BET_RULES.minStake).outcome).toEqual({ done: false, reason: 'too-big' });
  });

  it('brings the whole team on both sides: every standing creature the challenger carries', () => {
    const { world, pitId, c } = setUp();
    const teamWorld = { ...world, people: { ...world.people, [c]: { ...world.people[c], creatures: [beast(4, 4, 'sharky'), beast(3, 0, 'cragboar'), beast(2, 2, 'cinderfox')] } } };
    const found = challengeFor(teamWorld, pitId, [beast(6), beast(3)]);
    if (!found.done) throw new Error('no challenger');
    expect(found.challenge.challenger.personId).toBe(c);
    expect(found.challenge.challenger.team.map((m) => m.index)).toEqual([0, 2]);
    expect(teamStrength([beast(6), beast(3), beast(9, 0)])).toBe(6006 + 3003);
    // Settling puts each creature back in its own slot, the knocked-out one untouched.
    const settled = settleChallenge(teamWorld, found.challenge, { outcome: 'won', challengerTeam: [beast(4, 0, 'sharky'), beast(2, 0, 'cinderfox')], playerHealthTaken: 3 });
    expect(settled.world.people[c].creatures?.map((x) => x.health)).toEqual([0, 0, 0]);
    expect(settled.world.people[c].creatures?.map((x) => x.speciesId)).toEqual(['sharky', 'cragboar', 'cinderfox']);
  });

  it('fights a challenger who is not on the card, on any day', () => {
    const { world, pitId, a, b, c, night } = setUp();
    const mine = [beast(6)];
    const found = challengeFor(world, pitId, mine);
    expect(found.done).toBe(true);
    if (!found.done) return;
    expect(found.challenge.challenger.personId).not.toBe(PLAYER_ID);
    expect([a, b]).not.toContain(found.challenge.challenger.personId);
    expect(found.challenge.challenger.personId).toBe(c);
    // (Any day since 2026-12-20: the player never waits for fight night.)
    const another = challengeFor({ ...world, day: night + 1 }, pitId, mine);
    expect(another.done).toBe(true);
    expect(challengeFor(world, pitId, [beast(6, 0)])).toEqual({ done: false, reason: 'no-creature' });
  });

  it('settles a won fight: the winner takes both fees, and the money only moves between the two', () => {
    const { world, pitId } = setUp();
    const found = challengeFor(world, pitId, [beast(6)]);
    if (!found.done) throw new Error('no challenger');
    const { challenge } = found;
    const cid = challenge.challenger.personId;
    const before = savingsOf(world, PLAYER_ID) + savingsOf(world, cid);
    const settled = settleChallenge(world, challenge, { outcome: 'won', challengerTeam: [beast(4, 0, 'sharky')], playerHealthTaken: 2 });
    expect(savingsOf(settled.world, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) + PIT_RULES.entryFee);
    expect(savingsOf(settled.world, cid)).toBe(savingsOf(world, cid) - PIT_RULES.entryFee);
    expect(savingsOf(settled.world, PLAYER_ID) + savingsOf(settled.world, cid)).toBe(before);
    // The challenger's creatures go back as the fight left them.
    expect(settled.world.people[cid].creatures?.[0].health).toBe(0);
  });

  it('a lost fight, or backing down, pays the challenger', () => {
    const { world, pitId } = setUp();
    const found = challengeFor(world, pitId, [beast(6)]);
    if (!found.done) throw new Error('no challenger');
    const cid = found.challenge.challenger.personId;
    const settled = settleChallenge(world, found.challenge, { outcome: 'lost', challengerTeam: [beast(4, 2, 'sharky')], playerHealthTaken: 6 });
    expect(savingsOf(settled.world, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - PIT_RULES.entryFee);
    expect(savingsOf(settled.world, cid)).toBe(savingsOf(world, cid) + PIT_RULES.entryFee);
    // The winner learns from the health it took.
    expect(settled.world.people[cid].creatures?.[0].exp ?? 0).toBeGreaterThan(0);
    const fled = settleChallenge(world, found.challenge, { outcome: 'fled', challengerTeam: [beast(4, 4, 'sharky')], playerHealthTaken: 0 });
    expect(savingsOf(fled.world, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - PIT_RULES.entryFee);
  });

  it('keeps the strongest standing creature, and finds fighters again by species and level', () => {
    expect(strongestStanding([beast(3), beast(9, 0), beast(6)])).toBe(2);
    expect(strongestStanding([beast(3, 0)])).toBe(-1);
    const fighter = { personId: 'x', index: 1, speciesId: 'rhino', level: 5 };
    expect(findFighter([beast(7), beast(5)], fighter)).toBe(1);
    expect(findFighter([beast(7), beast(5, 0)], fighter)).toBe(-1);
    expect(findFighter([beast(5), beast(7)], fighter)).toBe(0);
  });

  it('puts the card on the night before, and runs the bets on the night', () => {
    const { world, pitId, night } = setUp();
    const withBet = placeBet(world, pitId, 0, 'a', BET_RULES.minStake).world;
    const fightDay = withBet;
    const ran = endDay(fightDay);
    const nightEvent = ran.events.find((e) => e.type === 'pit-night' && e.marketId === pitId);
    expect(nightEvent && nightEvent.type === 'pit-night' ? nightEvent.player?.staked : undefined).toBe(BET_RULES.minStake);
    expect(ran.world.markets[pitId].card?.night === night + 1 || ran.world.markets[pitId].card === undefined).toBe(true);
    expect(checkMoney(fightDay, ran.world, ran.money)).toBeNull();
  });
});

describe("a pit's house stable", () => {
  /** The pit's town and its neighbours emptied of creatures, so only the house is left to fight. */
  function nobodyAbout() {
    const { world, pitId } = setUp();
    const people = Object.fromEntries(Object.entries(world.people).map(([id, p]) => [id, id === PLAYER_ID ? p : { ...p, creatures: [] }]));
    const ownerId = world.markets[pitId].ownerId;
    const house = [beast(3, 3, 'cragboar'), beast(7, 7, 'cinderfox'), beast(12, 12, 'mosacroc')];
    return { world: { ...world, people: { ...people, [ownerId]: { ...people[ownerId], bank: 500, creatures: house } } }, pitId, ownerId };
  }

  it('fights the player when nobody else nearby will, with the creature closest in strength', () => {
    const { world, pitId, ownerId } = nobodyAbout();
    const found = challengeFor(world, pitId, [beast(6)]);
    expect(found.done).toBe(true);
    if (!found.done) return;
    expect(found.challenge.challenger.personId).toBe(ownerId);
    expect(found.challenge.challenger.team.map((m) => m.creature.speciesId)).toEqual(['cinderfox']);
  });

  it("sends out a team matched to the player's whole team", () => {
    const { world, pitId } = nobodyAbout();
    const found = challengeFor(world, pitId, [beast(6), beast(4)]);
    if (!found.done) throw new Error('no challenger');
    expect(found.challenge.challenger.team.map((m) => m.creature.speciesId)).toEqual(['cragboar', 'cinderfox']);
    expect(found.challenge.challenger.team.map((m) => m.index)).toEqual([0, 1]);
  });

  it('sends out only creatures on their feet, and nobody if they are all down', () => {
    const { world, pitId, ownerId } = nobodyAbout();
    const down = { ...world, people: { ...world.people, [ownerId]: { ...world.people[ownerId], creatures: world.people[ownerId].creatures!.map((c) => ({ ...c, health: 0 })) } } };
    expect(challengeFor(down, pitId, [beast(6)])).toEqual({ done: false, reason: 'no-challenger' });
  });
});
