import { describe, expect, it } from 'vitest';
import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { checkWorld } from './healthChecks';
import { affordableBoard, arranged, cheapestKennel, createKennel, KENNEL_RULES, openKennels, reviewedFee } from './kennelSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { boardCreature, fetchCreature, playerKennel, sendToKennel } from './playerKennel';
import { withPlayer } from './playerActions';
import { createWorldState, endDay, type WorldState } from './world';

const beast = (level: number, speciesId = 'rhino'): Creature => ({ speciesId, level, attack: level, health: level });

describe('kennels, on paper', () => {
  it('everyone carries their strongest 6 and boards the rest', () => {
    const all = [3, 9, 1, 7, 5, 2, 8, 4].map((l) => beast(l));
    const { carried, boarded } = arranged(all);
    expect(carried.map((c) => c.level)).toEqual([9, 8, 7, 5, 4, 3]);
    expect(boarded.map((c) => c.level)).toEqual([2, 1]);
  });

  it("can't pay the board: the weakest are turned out until the rest can be paid for", () => {
    const boarded = [beast(2), beast(9), beast(5)];
    expect(affordableBoard(boarded, 2, 100).turnedOut).toEqual([]);
    expect(affordableBoard(boarded, 2, 5)).toEqual({ kept: [beast(9), beast(5)], turnedOut: [beast(2)] });
    expect(affordableBoard(boarded, 2, 1).kept).toEqual([]);
  });

  it('an NPC owner raises the fee when busy, lowers it when nearly empty, within bounds', () => {
    expect(reviewedFee(1, KENNEL_RULES.boardersPerHand + 1)).toBe(2);
    expect(reviewedFee(KENNEL_RULES.maxFee, 500)).toBe(KENNEL_RULES.maxFee);
    expect(reviewedFee(3, 0)).toBe(2);
    expect(reviewedFee(1, 0)).toBe(1);
    expect(reviewedFee(3, KENNEL_RULES.boardersPerHand / 2)).toBe(3);
  });

  it('people pick the cheapest kennel in reach, the nearer on a tie', () => {
    const k = (id: string, town: string, price: number) => ({ ...createKennel(id, 'o', 8, `${town}/b`), price });
    const markets = { a: k('a', 'far', 1), b: k('b', 'home', 2), c: k('c', 'near', 2) };
    const townOf = (b: string) => b.split('/')[0];
    expect(cheapestKennel(markets, openKennels(markets), ['home', 'near', 'far'], townOf)).toBe('a');
    expect(cheapestKennel(markets, openKennels(markets), ['home', 'near'], townOf)).toBe('b');
    expect(cheapestKennel(markets, openKennels(markets), ['nowhere'], townOf)).toBeNull();
    const wrecked = { ...markets, a: { ...markets.a, wrecked: true } };
    expect(cheapestKennel(wrecked, openKennels(wrecked), ['far'], townOf)).toBeNull();
  });
});

/** A world with the player, and a kennel in the player's town (one of its shops, turned into a kennel). */
function withKennel(): { world: WorldState; kennelId: string } {
  const start = createWorldState(3);
  const shop = Object.values(start.markets)
    .sort((a, b) => a.id.localeCompare(b.id))
    .find((m) => m.kind === 'shop' && m.workers.length === 0)!;
  const town = townOfBuilding(shop.buildingId);
  const world = withPlayer(start, town);
  const kennelId = `${town}-kennel-1`;
  const { [shop.id]: _replaced, ...others } = world.markets;
  return { world: { ...world, markets: { ...others, [kennelId]: { ...createKennel(kennelId, shop.ownerId, 8, shop.buildingId), cash: 50 } } }, kennelId };
}

const withParty = (world: WorldState, creatures: Creature[]): WorldState => ({ ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], creatures } } });

describe("the player's kennel", () => {
  it('sends a creature there and fetches it back, never the last one, never past 6', () => {
    const { world, kennelId } = withKennel();
    expect(playerKennel(world)).toBe(kennelId);
    const two = withParty(world, [beast(5), beast(3, 'dragon')]);
    const sent = boardCreature(two, 1);
    expect(sent.outcome).toEqual({ done: true, kennelId });
    expect(sent.world.people[PLAYER_ID].creatures).toEqual([beast(5)]);
    expect(sent.world.people[PLAYER_ID].kennel).toEqual({ at: kennelId, creatures: [beast(3, 'dragon')] });
    expect(boardCreature(sent.world, 0).outcome).toEqual({ done: false, reason: 'last-one' });
    const back = fetchCreature(sent.world, 0);
    expect(back.world.people[PLAYER_ID].creatures).toEqual([beast(5), beast(3, 'dragon')]);
    expect(back.world.people[PLAYER_ID].kennel).toBeUndefined();
    const full = withParty(sent.world, Array.from({ length: MAX_PARTY_SIZE }, () => beast(4)));
    expect(fetchCreature(full, 0).outcome).toEqual({ done: false, reason: 'party-full' });
  });

  it('a creature caught with a full party goes straight there; with no kennel anywhere, nowhere', () => {
    const { world, kennelId } = withKennel();
    const full = withParty(world, Array.from({ length: MAX_PARTY_SIZE }, () => beast(4)));
    expect(sendToKennel(full, beast(2))?.people[PLAYER_ID].kennel).toEqual({ at: kennelId, creatures: [beast(2)] });
    const none = withPlayer(createWorldState(3));
    const noKennels = { ...none, markets: Object.fromEntries(Object.entries(none.markets).filter(([, m]) => m.kind !== 'kennel')) };
    expect(sendToKennel(noKennels, beast(2))).toBeNull();
    expect(boardCreature(withParty(noKennels, [beast(5), beast(3)]), 1).outcome).toEqual({ done: false, reason: 'no-kennel' });
  });

  it('the board is paid each day to the kennel, and the kennel books it', () => {
    const { world, kennelId } = withKennel();
    const boarded: WorldState = {
      ...world,
      people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100, creatures: [beast(5)], kennel: { at: kennelId, creatures: [beast(3), beast(2)] } } },
    };
    const { world: after } = endDay(boarded);
    expect(after.people[PLAYER_ID].kennel?.creatures).toHaveLength(2);
    expect(after.markets[kennelId].regulars).toBeGreaterThanOrEqual(2);
    expect(checkWorld(after)).toEqual([]);
  }, 120_000);
});

describe('kennels in the world', () => {
  it('an NPC with more than 6 boards the rest at the kennel and pays for it; with no money for it, they go back to the wild', () => {
    const { world, kennelId } = withKennel();
    const npc = Object.keys(world.people)
      .sort()
      .find((id) => !isPlayer(id) && world.people[id].townId === world.people[PLAYER_ID].townId && world.people[id].role === 'worker')!;
    const nine = Array.from({ length: 9 }, (_, i) => beast(i + 1));
    const rich: WorldState = { ...world, people: { ...world.people, [npc]: { ...world.people[npc], bank: 1000, creatures: nine } } };
    // Tonight the extras are boarded; tomorrow the board is paid.
    let w = endDay(rich).world;
    expect(w.people[npc].creatures).toHaveLength(MAX_PARTY_SIZE);
    expect(w.people[npc].kennel).toMatchObject({ at: kennelId });
    expect(w.people[npc].kennel!.creatures.map((c) => c.level).sort()).toEqual([1, 2, 3]);
    expect(checkWorld(w)).toEqual([]);
    w = endDay(w).world;
    expect(w.people[npc].kennel?.creatures.length).toBeGreaterThan(0);
    expect(checkWorld(w)).toEqual([]);
    // A board they can't pay: everything boarded is turned out.
    const dear: WorldState = { ...w, markets: { ...w.markets, [kennelId]: { ...w.markets[kennelId], price: 1_000_000, setPrice: 1_000_000 } } };
    const ended = endDay(dear);
    expect(ended.world.people[npc].kennel).toBeUndefined();
    expect(ended.events.some((e) => e.type === 'kennel' && e.ownerId === npc && e.marketId === kennelId)).toBe(true);
    expect(checkWorld(ended.world)).toEqual([]);
  }, 120_000);
});
