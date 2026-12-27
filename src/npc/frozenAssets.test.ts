import { beforeAll, describe, expect, it } from 'vitest';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { crowdBets, FREEZE_RULES, freezeBusinesses, lotsLeft, ownStakes, settleBets, settleLot, thawAll } from '../simulation/frozenAssets';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { setWage } from '../simulation/management';
import { PLAYER_ID } from '../simulation/people';
import { businessesOwnedBy, playerStake, withPlayer } from '../simulation/playerActions';
import { portfolioOf } from '../simulation/portfolio';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from '../simulation/world';
import { creatureAt } from '../story/hybridBattle.testkit';
import { seededRandom } from '../world/wildRoaming';

const problems = (world: WorldState) => checkWorld(world).map((p) => JSON.stringify(p)).sort();
const mine = (world: WorldState) => businessesOwnedBy(world, PLAYER_ID);
let base: WorldState;
beforeAll(() => {
  // Every eighth business in the world is the player's.
  const world = withPlayer(createWorldState(7));
  const ids = Object.keys(world.markets).filter((id) => world.markets[id].kind !== 'bank').sort().filter((_, i) => i % 8 === 0);
  base = {
    ...world,
    people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 5000 } },
    markets: { ...world.markets, ...Object.fromEntries(ids.map((id) => [id, { ...world.markets[id], ownerId: PLAYER_ID }])) },
  };
});

describe('frozen businesses', () => {
  it('puts everything the player owns into a few lots, each at a pit', () => {
    const frozen = freezeBusinesses(base);
    const lots = lotsLeft(frozen);
    expect(lots.length).toBeGreaterThan(1);
    expect(lots.length).toBeLessThanOrEqual(FREEZE_RULES.mostLots);
    expect(lots.flatMap((l) => l.marketIds).sort()).toEqual(mine(base).map((m) => m.id).sort());
    for (const l of lots) expect(frozen.markets[l.pitId].kind).toBe('pit');
    expect(totalMoney(frozen)).toBe(totalMoney(base));
    expect(lotsLeft(freezeBusinesses(withPlayer(createWorldState(7))))).toEqual([]);
  });

  it("can't be run or sold, and keeps its profit in the till", () => {
    let frozen = freezeBusinesses(base);
    const { id } = mine(frozen)[0];
    expect(playerStake(frozen, id)).toBe(0);
    expect(setWage(frozen, id, 20).outcome).toMatchObject({ done: false });
    expect(portfolioOf(frozen).owned.every((h) => h.toPlayer === 0)).toBe(true);
    const tills = () => mine(frozen).reduce((sum, m) => sum + Math.max(0, m.cash), 0);
    const before = tills();
    for (let i = 0; i < 6; i++) frozen = endDay(frozen).world;
    expect(tills()).toBeGreaterThan(before);
    const full = tills();
    frozen = endDay(thawAll(frozen)).world;
    expect(tills()).toBeLessThan(full);
  });

  it('comes back when won, and goes to politicians for good when lost, with every coin accounted for', () => {
    const frozen = freezeBusinesses(base);
    const [lot, other] = lotsLeft(frozen);
    const won = settleLot(frozen, lot.townId, true);
    expect(mine(won)).toHaveLength(mine(base).length);
    expect(lot.marketIds.some((id) => won.markets[id].frozen)).toBe(false);
    // (The player may well be a politician too: they don't get their own back.)
    const seated = { ...won, people: { ...won.people, [PLAYER_ID]: { ...won.people[PLAYER_ID], role: 'politician' as const } } };
    const lost = settleLot(seated, other.townId, false);
    expect(mine(lost)).toHaveLength(mine(base).length - other.marketIds.length);
    for (const id of other.marketIds) {
      expect(lost.people[lost.markets[id].ownerId].role).toBe('politician');
      expect(lost.markets[id].frozen).toBeUndefined();
    }
    expect(lotsLeft(lost)).toHaveLength(lotsLeft(frozen).length - 2);
    expect(totalMoney(lost)).toBe(totalMoney(base));
    expect(problems(lost)).toEqual(problems(seated));
    for (const e of [...frozen.events, ...lost.events].filter((x) => x.type === 'frozen-assets')) expect(describeWorldEvent(e, (id) => id)).toMatch(/^[A-Z].*\.$/);
  });

  it('is still frozen after saving and loading', () => {
    const world = settleLot(freezeBusinesses(base), lotsLeft(freezeBusinesses(base))[0].townId, false);
    const save = { version: SAVE_VERSION, savedAt: '2026-12-27T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world };
    const loaded = parseSave(JSON.parse(JSON.stringify(save)));
    if (!loaded.ok) throw new Error(loaded.error);
    expect(lotsLeft(loaded.save.world)).toEqual(lotsLeft(world));
    expect(loaded.save.world.events.filter((e) => e.type === 'frozen-assets')).toEqual(world.events.filter((e) => e.type === 'frozen-assets'));
  });

  it('has a crowd that bets its own money, and pays out all of it', () => {
    const frozen = freezeBusinesses(base);
    const { pitId } = lotsLeft(frozen)[0];
    const teams = [[creatureAt('volcanoth', 60)], [creatureAt('terrabison', 50)]] as const;
    const bets = [...crowdBets(frozen, pitId, teams[0], teams[1], seededRandom('crowd')), { personId: PLAYER_ID, side: 'a' as const, amount: ownStakes(frozen).at(-1)! }];
    expect(bets.length).toBeGreaterThan(1);
    for (const won of [true, false]) {
      const paid = settleBets(frozen, pitId, bets, won);
      expect(totalMoney(paid.world)).toBe(totalMoney(frozen));
      expect(paid.mine > 0).toBe(won);
      expect(Object.values(paid.world.people).every((p) => p.bank >= 0)).toBe(true);
    }
    expect(settleBets(frozen, pitId, [{ personId: PLAYER_ID, side: 'a', amount: 1000 }], true).mine).toBe(1000);
    expect(ownStakes({ ...frozen, people: { ...frozen.people, [PLAYER_ID]: { ...frozen.people[PLAYER_ID], bank: 5 } } })).toEqual([]);
  });
});
