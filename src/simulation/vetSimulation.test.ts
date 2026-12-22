import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { buildingsInWorld } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { healAtVet, healerFor, MARTA_ID, nearestVet, townsAway, vetFee, vetIn } from './playerVet';
import { nearestTowns } from './migrationSimulation';
import { createVet, healedAll, isHurt, needsVet, rested, VET_RULES } from './vetSimulation';
import { createWorldState, endDay, type WorldEvent, type WorldState } from './world';
import { DEFAULT_POLICIES } from './councilSimulation';

const hurt = (level: number, health: number): Creature => ({ speciesId: 'rhino', level, attack: level, health });

describe('vets, on paper', () => {
  it('heal every creature fully', () => {
    expect(healedAll([hurt(5, 0), hurt(9, 4)]).map((c) => c.health)).toEqual([5, 9]);
    expect(isHurt(hurt(5, 5))).toBe(false);
  });

  it('without a vet, a creature heals a tenth of its health a day, at least 1, knocked out or not', () => {
    expect(rested(hurt(5, 0)).health).toBe(1);
    expect(rested(hurt(40, 10)).health).toBe(14);
    expect(rested(hurt(40, 39)).health).toBe(40);
    expect(rested(hurt(5, 5))).toEqual(hurt(5, 5));
  });

  it('a new vet charges the fee', () => {
    expect(createVet('crestview-vet-1', 'x', 8, 'crestview/b')).toMatchObject({ kind: 'vet', price: VET_RULES.fee });
  });
});

/** A world with a vet in a town, and someone there with a hurt creature (and the player, with one too). */
function worldWithVet(): { world: WorldState; vetId: string; townId: string; patient: string } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  for (const townId of start.towns) {
    const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
    const locals = Object.keys(start.people)
      .sort()
      .filter((id) => id !== PLAYER_ID && start.people[id].townId === townId && start.people[id].role === 'unemployed');
    if (!front || locals.length < 2) continue;
    const [ownerId, patient] = locals;
    const vetId = `${townId}-vet-1`;
    const people = {
      ...start.people,
      [ownerId]: { ...start.people[ownerId], role: 'shop-owner' as const, bank: start.people[ownerId].bank + 500 },
      [patient]: { ...start.people[patient], bank: start.people[patient].bank + 50, creatures: [hurt(6, 1), hurt(4, 4)] },
      [PLAYER_ID]: { ...start.people[PLAYER_ID], bank: 20, creatures: [hurt(5, 2)] },
    };
    return { world: { ...start, people, markets: { ...start.markets, [vetId]: { ...createVet(vetId, ownerId, 8, front.id), cash: 100 } } }, vetId, townId, patient };
  }
  throw new Error('no town with an empty storefront and two people out of work');
}

describe('vets in the world', () => {
  it('see to anyone in town with a hurt creature for the fee, and the money only changes hands', () => {
    const { world, vetId, patient } = worldWithVet();
    expect(checkWorld(world)).toEqual([]);
    const ended = endDay(world);
    expect(checkMoney(world, ended.world, ended.money)).toBeNull();
    expect(checkWorld(ended.world)).toEqual([]);
    expect(ended.world.people[patient].creatures!.every((c) => c.health === c.level)).toBe(true);
    expect(ended.world.markets[vetId].regulars).toBe(1);
  });

  it("leave the player's creatures to rest: the player goes by hand", () => {
    const { world } = worldWithVet();
    const ended = endDay(world);
    expect(ended.world.people[PLAYER_ID].creatures![0].health).toBe(3);
  });

  it('open in a town that has none', () => {
    let world = withPlayer(createWorldState(5));
    const without = () => world.towns.filter((t) => !Object.values(world.markets).some((m) => m.kind === 'vet' && townOfBuilding(m.buildingId) === t));
    const before = without().length;
    const events: WorldEvent[] = [];
    // (60 days: the municipal building's plot moved the first opening in this county to day 37.)
    for (let day = 0; day < 60; day++) {
      const ended = endDay(world);
      events.push(...ended.events);
      world = ended.world;
    }
    expect(events.some((e) => e.type === 'shop-opened' && e.marketId?.includes('-vet-'))).toBe(true);
    expect(without().length).toBeLessThan(before);
    // Never two in one town.
    const vetTowns = Object.values(world.markets).filter((m) => m.kind === 'vet').map((m) => townOfBuilding(m.buildingId));
    expect(new Set(vetTowns).size).toBe(vetTowns.length);
  });
});

describe('the player at the vet', () => {
  it('pays the fee in town, and the whole party is healed', () => {
    const { world, vetId, townId } = worldWithVet();
    expect(vetIn(world, townId)).toBe(vetId);
    const { world: after, outcome } = healAtVet(world, townId);
    expect(outcome).toMatchObject({ done: true, healer: { kind: 'vet', vetId }, fee: VET_RULES.fee, healed: 1, away: 0 });
    expect(after.people[PLAYER_ID].creatures![0].health).toBe(5);
    expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - VET_RULES.fee);
    expect(after.markets[vetId].cash).toBe(world.markets[vetId].cash + VET_RULES.fee);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
  });

  it('from any town, at the nearest vet, for the fee times how many towns away it is', () => {
    const { world, townId, vetId } = worldWithVet();
    // (Only this one vet, so the distance is to it.)
    const markets = Object.fromEntries(Object.entries(world.markets).filter(([id, m]) => m.kind !== 'vet' || id === vetId));
    const one = { ...world, markets };
    const byDistance = nearestTowns(townId, one.towns);
    const third = byDistance[2];
    expect(townsAway(one, third, townId)).toBe(nearestTowns(third, one.towns).indexOf(townId) + 1);
    const away = townsAway(one, third, townId);
    expect(nearestVet(one, third)).toEqual({ vetId, away, fee: VET_RULES.fee * (away + 1) });
    const { world: after, outcome } = healAtVet(one, third);
    expect(outcome).toMatchObject({ done: true, healer: { kind: 'vet', vetId }, fee: VET_RULES.fee * (away + 1), healed: 1, away });
    expect(after.markets[vetId].cash).toBe(one.markets[vetId].cash + VET_RULES.fee * (away + 1));
    expect(totalMoney(after)).toBe(totalMoney(one));
  });

  it('costs the plain fee in its own town, twice it the next town over, and 4 times it 3 towns away', () => {
    expect(vetFee(0)).toBe(VET_RULES.fee);
    expect(vetFee(1)).toBe(VET_RULES.fee * 2);
    expect(vetFee(3)).toBe(VET_RULES.fee * 4);
  });

  it('with no vet open anywhere, Marta heals them, for what a vet in her town would cost, and is paid', () => {
    const { world } = worldWithVet();
    const noVets = { ...world, markets: Object.fromEntries(Object.entries(world.markets).map(([id, m]) => [id, m.kind === 'vet' ? { ...m, wrecked: true } : m])) };
    expect(noVets.people[MARTA_ID]).toBeDefined();
    const martaTown = noVets.people[MARTA_ID].townId;
    const from = nearestTowns(martaTown, noVets.towns)[2];
    const away = townsAway(noVets, from, martaTown);
    expect(healerFor(noVets, from)).toEqual({ kind: 'marta', townId: martaTown, away, fee: vetFee(away) });
    const { world: after, outcome } = healAtVet(noVets, from);
    expect(outcome).toMatchObject({ done: true, healer: { kind: 'marta' }, fee: vetFee(away), healed: 1 });
    expect(after.people[PLAYER_ID].creatures![0].health).toBe(5);
    expect(after.people[MARTA_ID].bank).toBe(noVets.people[MARTA_ID].bank + vetFee(away));
    expect(totalMoney(after)).toBe(totalMoney(noVets));
  });

  it("is always there: in a world without Marta, her healing goes on, and the fee goes to Tin Street's council", () => {
    const { world } = worldWithVet();
    const { [MARTA_ID]: _gone, ...people } = world.people;
    const noMarta = { ...world, people, markets: Object.fromEntries(Object.entries(world.markets).filter(([, m]) => m.kind !== 'vet')) };
    const { world: after, outcome } = healAtVet(noMarta, 'tin-street');
    expect(outcome).toMatchObject({ done: true, healer: { kind: 'marta', townId: 'tin-street' }, fee: VET_RULES.fee });
    expect(after.councils['tin-street'].treasury).toBe((noMarta.councils['tin-street']?.treasury ?? 0) + VET_RULES.fee);
    expect(totalMoney(after)).toBe(totalMoney(noMarta));
  });

  it("can't with no town to count from, nothing hurt, or without the fee", () => {
    const { world, townId, vetId } = worldWithVet();
    expect(healAtVet(world, null).outcome).toEqual({ done: false, reason: 'out-of-town' });
    const well = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], creatures: [hurt(5, 5)] } } };
    expect(healAtVet(well, townId).outcome).toEqual({ done: false, reason: 'all-well' });
    const broke = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 1 } } };
    expect(healAtVet(broke, townId).outcome).toEqual({ done: false, reason: 'cannot-afford', fee: VET_RULES.fee });
    expect(nearestVet(world, townId)?.vetId).toBe(vetId);
  });

  it('a patient with a hurt creature and no vet in town just rests', () => {
    const { world, vetId, patient } = worldWithVet();
    const { [vetId]: _gone, ...markets } = world.markets;
    const ended = endDay({ ...world, markets });
    expect(needsVet(ended.world.people[patient])).toBe(true);
    expect(ended.world.people[patient].creatures![0].health).toBe(2);
  });
});

describe('a council that pays for healthcare', () => {
  /** The same world, with the town's council on the given treasury, and free healthcare or not. */
  function withCouncil(world: WorldState, townId: string, treasury: number, freeHealthcare: boolean): WorldState {
    const policies = { ...DEFAULT_POLICIES, freeHealthcare };
    return { ...world, councils: { ...world.councils, [townId]: { treasury, staff: [], income: [], policies } } };
  }

  it("pays the town's vet the subsidy, and the patient pays nothing, while the treasury can pay it", () => {
    const { world, townId, patient } = worldWithVet();
    const paying = endDay(withCouncil(world, townId, 1000, true));
    const charged = endDay(withCouncil(world, townId, 1000, false));
    expect(paying.world.people[patient].creatures!.every((c) => c.health === c.level)).toBe(true);
    // The patient keeps the fee that the charged run takes from them.
    // (Within a coin of the dividend rounding, as above; 2026-12-08.)
    expect(Math.abs(savingsOf(paying.world, patient) - (savingsOf(charged.world, patient) + VET_RULES.fee))).toBeLessThanOrEqual(1);
    // The council pays the subsidy, and nothing else differs.
    // The subsidy leaves the treasury, but the daily dividend (a share of the surplus) moves with it, so the treasury gap is not the
    // subsidy alone. The council never ends up with more when it pays (2026-12-08).
    expect(paying.world.councils[townId].treasury).toBeLessThanOrEqual(charged.world.councils[townId].treasury);
    expect(checkMoney(withCouncil(world, townId, 1000, true), paying.world, paying.money)).toBeNull();
    expect(checkWorld(paying.world)).toEqual([]);
  });

  it("pays only from the treasury's money: over several days with nothing to start on, it never goes below nothing", () => {
    const { world, townId } = worldWithVet();
    let now = withCouncil(world, townId, 0, true);
    for (let day = 0; day < 5; day++) {
      const ended = endDay(now);
      expect(ended.world.councils[townId].treasury).toBeGreaterThanOrEqual(0);
      expect(checkWorld(ended.world)).toEqual([]);
      now = ended.world;
    }
  });
});
