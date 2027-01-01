import { describe, expect, it } from 'vitest';
import { savingsOf } from './bankSimulation';
import { businessWord } from './farmSimulation';
import { buildingInfo } from './landlord';
import { checkWorld, totalMoney } from './healthChecks';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { OPENABLE_KINDS, openBusiness, openingOptions, STOREFRONT_KINDS } from './storefrontOpening';
import { openingCost, openingBasePrice } from './businessSimulation';
import { buildingsInWorld, TOWNS, countyOf } from '../world/worldMap';
import { createWorldState, type WorldState } from './world';

/** A county world with the player in it, with savings to spend. */
function richPlayer(bank = 50_000): WorldState {
  const world = withPlayer(createWorldState(3));
  const banks = Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, vault: b.vault + 10_000 }]));
  return { ...world, banks, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank } } };
}

/** The first empty storefront in the world, in a town of the given type if there is one (or any town's, if not). */
function emptyStorefront(world: WorldState, type?: 'rural' | 'suburban' | 'city'): string {
  const towns = [...world.towns].sort((a, b) => Number(TOWNS[a].type !== type) - Number(TOWNS[b].type !== type));
  for (const townId of towns) {
    for (const b of buildingsInWorld(townId, world.built ?? {})) {
      if (b.kind !== 'storefront') continue;
      if (Object.values(world.markets).some((m) => m.buildingId === b.id)) continue;
      return b.id;
    }
  }
  throw new Error('no empty storefront in this world');
}

describe('the menu of kinds at an empty storefront', () => {
  it('offers every kind except a builder firm in a farm town, and no bank', () => {
    const world = richPlayer();
    const id = emptyStorefront(world, 'rural');
    if (TOWNS[townOfBuilding(id)].type !== 'rural') return; // no empty storefront in a farm town in this world
    const kinds = openingOptions(world, id).map((o) => o.kind);
    expect(kinds).not.toContain('builder');
    expect(kinds).toHaveLength(STOREFRONT_KINDS.length - 1);
  });

  it('offers every kind (a bank is never one of them)', () => {
    const world = richPlayer();
    const id = emptyStorefront(world, 'suburban');
    if (TOWNS[townOfBuilding(id)].type === 'rural') return;
    expect(openingOptions(world, id).map((o) => o.kind)).toHaveLength(STOREFRONT_KINDS.length);
  });

  it('names every business the player opens by its kind, so the run and sell lists show it right', () => {
    const names: Record<string, string> = { shop: 'shop', luxury: 'luxury store', media: 'media company', vet: 'vet', creatureStore: 'creature store', breeder: 'breeder', kennel: 'kennel', trainer: 'training company', pit: 'fighting pit', builder: 'builder', mill: 'mill', workshop: 'workshop', clothing: 'clothing store', brewery: 'brewery', tavern: 'tavern', barber: 'barber', sawmill: 'sawmill', joinery: 'joinery', furniture: 'furniture store', papermill: 'paper mill', press: 'printing press', newsstand: 'newsstand', roaster: 'coffee roaster', cafe: 'café' };
    for (const kind of OPENABLE_KINDS) {
      const world = richPlayer();
      const id = emptyStorefront(world, 'suburban');
      const r = openBusiness(world, id, kind);
      if (!r.outcome.done) continue; // e.g. a builder firm in a farm town
      const marketId = (r.outcome as { marketId: string }).marketId;
      expect(businessWord(marketId), kind).toBe(names[kind]);
    }
  });

  it('charges the same opening cost for every kind in the town', () => {
    const world = richPlayer();
    const id = emptyStorefront(world);
    const costs = new Set(openingOptions(world, id).map((o) => o.cost));
    expect([...costs]).toEqual([openingCost(openingBasePrice(townOfBuilding(id)))]);
  });

  it('shows the average profit of the county\'s businesses of each kind, and puts the best earner first', () => {
    const world = richPlayer();
    const id = emptyStorefront(world);
    const options = openingOptions(world, id);
    const withAverage = options.filter((o) => o.averageProfit !== null);
    for (let i = 1; i < withAverage.length; i++) {
      expect(withAverage[i - 1].averageProfit!).toBeGreaterThanOrEqual(withAverage[i].averageProfit!);
    }
    // Kinds with no average come after every kind that has one.
    const firstWithout = options.findIndex((o) => o.averageProfit === null);
    if (firstWithout >= 0) expect(options.slice(firstWithout).every((o) => o.averageProfit === null)).toBe(true);
  });

  it('warns that a builder firm has no bricks when the county has no brickworks', () => {
    const world = richPlayer();
    const id = emptyStorefront(world, 'suburban');
    const county = countyOf(townOfBuilding(id));
    const hasBrickworks = Object.values(world.markets).some((m) => m.kind === 'factory' && m.material === 'stone' && countyOf(townOfBuilding(m.buildingId)) === county);
    const builder = openingOptions(world, id).find((o) => o.kind === 'builder');
    if (builder) expect(builder.warning === null).toBe(hasBrickworks);
  });
});

describe('opening a business in an empty storefront', () => {
  it("won't open a shop above a wrecked link: chains are built from the bottom up; a builder firm needs no brickworks (2026-12-10)", () => {
    const world = richPlayer();
    const id = emptyStorefront(world, 'suburban');
    const county = countyOf(townOfBuilding(id));
    // Every depot, warehouse and factory in the county is wrecked.
    const failing = Object.fromEntries(
      Object.entries(world.markets).map(([mid, m]) =>
        (m.kind === 'depot' || m.kind === 'distributor' || m.kind === 'factory') && countyOf(townOfBuilding(m.buildingId)) === county ? [mid, { ...m, wrecked: true }] : [mid, m],
      ),
    );
    const broken = { ...world, markets: failing };
    expect(openBusiness(broken, id, 'shop').outcome).toEqual({ done: false, reason: 'no-supply', kind: 'shop' });
    expect(openingOptions(broken, id).find((o) => o.kind === 'shop')!.warning).not.toBeNull();
    // Builders are never held up for bricks (the user, 2026-12-10).
    if (TOWNS[townOfBuilding(id)].type !== 'rural') expect(openBusiness(broken, id, 'builder').outcome).not.toMatchObject({ reason: 'no-supply' });
    // A vet needs no supplier.
    expect(openBusiness(broken, id, 'vet').outcome.done).toBe(true);
  });

  it('refuses a storefront that already has a business in it', () => {
    const world = richPlayer();
    const taken = Object.values(world.markets)[0];
    const result = openBusiness(world, taken.buildingId, 'shop');
    expect(result.outcome).toEqual({ done: false, reason: 'not-empty' });
    expect(result.world).toBe(world);
  });

  it('refuses when the player cannot pay the opening cost', () => {
    const world = richPlayer(0);
    const poor = { ...world, banks: Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, accounts: { ...b.accounts, [PLAYER_ID]: 0 } }])) };
    const id = emptyStorefront(poor);
    expect(savingsOf(poor, PLAYER_ID)).toBe(0);
    expect(openBusiness(poor, id, 'shop').outcome).toEqual({ done: false, reason: 'cannot-afford' });
  });

  it('opens a shop the player owns, paid for from their savings, and keeps every coin in the world', () => {
    const world = richPlayer();
    const id = emptyStorefront(world);
    const cost = openingCost(openingBasePrice(townOfBuilding(id)));
    const before = savingsOf(world, PLAYER_ID);
    const result = openBusiness(world, id, 'shop');
    expect(result.outcome.done).toBe(true);
    if (!result.outcome.done) return;
    const market = result.world.markets[result.outcome.marketId];
    expect(market).toMatchObject({ kind: 'shop', ownerId: PLAYER_ID, buildingId: id });
    expect(savingsOf(result.world, PLAYER_ID)).toBe(before - cost);
    expect(totalMoney(result.world)).toBe(totalMoney(world));
    expect(checkWorld(result.world)).toEqual([]);
  });

  it('opens every kind on the menu without breaking the world', () => {
    let world = richPlayer();
    for (const kind of OPENABLE_KINDS) {
      const town = (world.towns.find((t) => TOWNS[t].type !== 'rural') ?? world.towns[0]) as string;
      const storefront = buildingsInWorld(town, world.built ?? {}).find((b) => b.kind === 'storefront' && !Object.values(world.markets).some((m) => m.buildingId === b.id));
      if (!storefront) continue;
      const result = openBusiness(world, storefront.id, kind);
      expect(result.outcome.done, kind).toBe(true);
      if (result.outcome.done) world = result.world;
    }
    expect(checkWorld(world)).toEqual([]);
  });

  it('a storefront is worth a business\'s rent, not a home\'s, so the council\'s price is not a coin', () => {
    const world = richPlayer();
    const id = emptyStorefront(world);
    const info = buildingInfo(world, id);
    expect(info.price).not.toBeNull();
    expect(info.price!).toBeGreaterThan(10);
  });
});

describe('opening a farm, warehouse, depot, mine or factory (2026-12-10)', () => {
  /** The world with the first business of this kind closed, so its building stands empty. */
  function emptied(kind: string): { world: WorldState; buildingId: string } {
    const world = richPlayer();
    const gone = Object.values(world.markets).find((m) => m.kind === kind)!;
    const markets = { ...world.markets };
    delete markets[gone.id];
    // (Its owner keeps its till, so no money goes missing.)
    const people = { ...world.people, [gone.ownerId]: { ...world.people[gone.ownerId], bank: world.people[gone.ownerId].bank + gone.cash } };
    return { world: { ...world, markets, people }, buildingId: gone.buildingId };
  }

  it('offers only the kind the building was built for', () => {
    for (const kind of ['farm', 'distributor', 'depot']) {
      const { world, buildingId } = emptied(kind);
      expect(openingOptions(world, buildingId).map((o) => o.kind)).toEqual([kind]);
    }
  });

  it('opens a farm with the same kind of id the world gives one, so it is run as a farm', () => {
    const { world, buildingId } = emptied('farm');
    const r = openBusiness(world, buildingId, 'farm');
    expect(r.outcome.done).toBe(true);
    const marketId = (r.outcome as { marketId: string }).marketId;
    expect(businessWord(marketId)).toBe('farm');
    expect(r.world.markets[marketId]).toMatchObject({ kind: 'farm', ownerId: PLAYER_ID, buildingId });
    expect(totalMoney(r.world)).toBe(totalMoney(world));
    // (The test closed the old farm by hand, leaving its hands on its books: opening the new one adds no problem of its own.)
    expect(checkWorld(r.world)).toEqual(checkWorld(world));
  });

  it("won't open a storefront kind in a farm, or a depot with no working (unwrecked) warehouse in the county", () => {
    const { world, buildingId } = emptied('farm');
    expect(openBusiness(world, buildingId, 'shop').outcome).toEqual({ done: false, reason: 'not-openable' });
    const depot = emptied('depot');
    const county = countyOf(townOfBuilding(depot.buildingId));
    const markets = Object.fromEntries(
      Object.entries(depot.world.markets).map(([id, m]) => [id, m.kind === 'distributor' && countyOf(townOfBuilding(m.buildingId)) === county ? { ...m, wrecked: true } : m]),
    );
    expect(openBusiness({ ...depot.world, markets }, depot.buildingId, 'depot').outcome).toMatchObject({ done: false, reason: 'no-supply' });
  });
});
