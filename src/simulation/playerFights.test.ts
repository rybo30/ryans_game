import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { PLAYER_ID } from './people';
import { demandCut, extortionDemand, forceSale, withPlayer } from './playerActions';
import { afterDefence, defenderAgainst, seenOff, THREAT_NOTORIETY, threatStake } from './playerFights';
import { savingsOf } from './bankSimulation';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

/** A world with the player in it, and an NPC who owns a business. */
function setUp(): { world: WorldState; ownerId: string; marketId: string } {
  const world = withPlayer(createWorldState(1));
  const market = Object.values(world.markets)
    .sort((a, b) => a.id.localeCompare(b.id))
    .find((m) => m.ownerId !== PLAYER_ID && world.people[m.ownerId])!;
  return { world, ownerId: market.ownerId, marketId: market.id };
}

const withPets = (world: WorldState, id: string, creatures: Creature[]): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], creatures } } });

describe('who fights for someone the player threatens', () => {
  it("in the street: their strongest creature still standing", () => {
    const { world, ownerId } = setUp();
    const w = withPets(world, ownerId, [beast(3), { ...beast(9), health: 0 }, beast(6, 'dragon')]);
    expect(defenderAgainst(w, ownerId, null)).toEqual({ kind: 'carried', personId: ownerId, index: 2, creature: beast(6, 'dragon') });
    expect(defenderAgainst(withPets(world, ownerId, []), ownerId, null)).toBeNull();
  });

  it("at a business: its guard if it's on its feet, otherwise the owner's own", () => {
    const { world, ownerId, marketId } = setUp();
    const w = withPets(world, ownerId, [beast(6)]);
    const guarded = { ...w, markets: { ...w.markets, [marketId]: { ...w.markets[marketId], guard: beast(4, 'sharky') } } };
    expect(defenderAgainst(guarded, ownerId, marketId)).toEqual({ kind: 'guard', marketId, creature: beast(4, 'sharky') });
    const downed = { ...w, markets: { ...w.markets, [marketId]: { ...w.markets[marketId], guard: { ...beast(4, 'sharky'), health: 0 } } } };
    expect(defenderAgainst(downed, ownerId, marketId)).toMatchObject({ kind: 'carried', creature: beast(6) });
  });

  it('nothing ever fights for the player', () => {
    const { world } = setUp();
    expect(defenderAgainst(withPets(world, PLAYER_ID, [beast(5)]), PLAYER_ID, null)).toBeNull();
  });
});

describe('after the battle', () => {
  it("the defender goes back hurt, and learns from a win", () => {
    const { world, ownerId, marketId } = setUp();
    const w = withPets(world, ownerId, [beast(6)]);
    const pet = defenderAgainst(w, ownerId, null)!;
    expect(afterDefence(w, pet, { ...beast(6), health: 2 }, false, 0).people[ownerId].creatures).toEqual([{ ...beast(6), health: 2 }]);
    // Took 5 health off the player's creature: 30% of 5 rounds to 2 experience.
    expect(afterDefence(w, pet, beast(6), true, 5).people[ownerId].creatures?.[0].exp).toBe(2);
    const guarded = { ...w, markets: { ...w.markets, [marketId]: { ...w.markets[marketId], guard: beast(4) } } };
    const guard = defenderAgainst(guarded, ownerId, marketId)!;
    expect(afterDefence(guarded, guard, { ...beast(4), health: 0 }, false, 0).markets[marketId].guard?.health).toBe(0);
  });

  it('seen off: the player gets nothing, but they tried, and the news says so', () => {
    const { world, ownerId, marketId } = setUp();
    const before = world.people[PLAYER_ID];
    const { world: after, event } = seenOff(world, 'extorted', ownerId, marketId, beast(6, 'dragon'), 0);
    expect(after.people[PLAYER_ID].bank).toBe(before.bank);
    expect(after.people[PLAYER_ID].notoriety).toBe((before.notoriety ?? 0) + THREAT_NOTORIETY.extorted);
    expect(after.people[ownerId].threatenedDay).toBe(world.day);
    expect(event).toMatchObject({ act: 'extorted', amount: 0, seenOffBy: 'dragon' });
    const news = describeWorldEvent(event, (id) => (id === PLAYER_ID ? 'you' : 'Marta'));
    expect(news).toMatch(/^You tried to shake down Marta's \w+, but Marta's Dragon saw you off\.$/);
  });

  it('the loser pays: the player hands over the stake, as far as their savings go', () => {
    const { world, ownerId, marketId } = setUp();
    const rich: WorldState = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 500 } } };
    const savings = savingsOf(rich, PLAYER_ID);
    const ownerBank = rich.people[ownerId].bank;
    const lost = seenOff(rich, 'extorted', ownerId, marketId, beast(6), 40);
    expect(lost.paid).toBe(40);
    expect(savingsOf(lost.world, PLAYER_ID)).toBe(savings - 40);
    expect(lost.world.people[ownerId].bank).toBe(ownerBank + 40);
    expect(describeWorldEvent(lost.event, (id) => (id === PLAYER_ID ? 'you' : 'Marta'))).toMatch(/saw you off, and you paid Marta 40 coins for the trouble\.$/);
    // Broke: pays what they have, and no more.
    const broke: WorldState = { ...rich, people: { ...rich.people, [PLAYER_ID]: { ...rich.people[PLAYER_ID], bank: 7 } } };
    expect(seenOff(broke, 'extorted', ownerId, marketId, beast(6), 1000).paid).toBe(savingsOf(broke, PLAYER_ID));
  });
});

/** A world a month on, so businesses have been earning (shares and sales need that). */
function aMonthOn(): WorldState {
  let world = withPlayer(createWorldState(1));
  for (let day = 0; day < 30; day++) world = endDay(world).world;
  return world;
}

describe('the stake, and a beaten owner', () => {
  it("is what a robbery takes in the street, or a gang's demand at a business", () => {
    const { world, ownerId, marketId } = setUp();
    expect(threatStake(world, 'robbed', ownerId, null)).toBe(Math.max(0, world.people[ownerId].bank));
    for (const act of ['extorted', 'demanded-job', 'demanded-cut', 'forced-sale'] as const) {
      expect(threatStake(world, act, ownerId, marketId)).toBe(extortionDemand(world, marketId));
    }
  });

  it("an owner whose creature the player beat can't hold out against a demand for a cut", () => {
    const world = aMonthOn();
    // A business that earns, so a cut can be had.
    const market = Object.values(world.markets).find((m) => m.ownerId !== PLAYER_ID && world.people[m.ownerId] && !('refused' in demandCut(world, m.id).outcome));
    if (!market) throw new Error('No business to lean on');
    expect(demandCut(world, market.id, true).outcome).toEqual({ gaveIn: true, price: 0 });
  }, 120_000);

  it("nor against a forced sale, if the player can pay the price", () => {
    const world = aMonthOn();
    const rich: WorldState = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 1_000_000 } } };
    const market = Object.values(rich.markets).find((m) => m.ownerId !== PLAYER_ID && rich.people[m.ownerId] && !('refused' in forceSale(rich, m.id).outcome));
    if (!market) throw new Error('No business to force');
    expect(forceSale(rich, market.id, true).outcome).toMatchObject({ gaveIn: true });
  }, 120_000);
});
