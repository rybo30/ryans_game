import { describe, expect, it } from 'vitest';
import { savingsOf } from './bankSimulation';
import { checkWorld, totalMoney } from './healthChecks';
import { buildingInfo, buildingsForSale, buildingsOwned, buildingTerms, buyBuilding, rentOptions, setRent, tenantOf } from './landlord';
import { repairCost } from './foodMarketSimulation';
import { PLAYER_ID } from './people';
import { withPlayer } from './playerActions';
import { councilPrice, MARKET_RULES } from './propertySimulation';
import { createWorldState, endDay, type WorldState } from './world';

/** A county world with the player in it, with savings to spend. */
function richPlayer(bank = 50_000): WorldState {
  const world = withPlayer(createWorldState(3));
  // (A new world's banks have nothing in their vaults yet: give them some to lend.)
  const banks = Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, vault: b.vault + 10_000 }]));
  return { ...world, banks, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank } } };
}

/** A town in the world with a business building the council still owns. */
function councilShop(world: WorldState): { townId: string; buildingId: string } {
  for (const townId of world.towns) {
    const b = buildingsForSale(world, townId).find((x) => x.ownerId === null && x.marketId !== null && x.rent > 0);
    if (b) return { townId, buildingId: b.buildingId };
  }
  throw new Error('no council-owned business building');
}

describe('buying buildings', () => {
  it('lists a town\'s homes and business buildings, cheapest first, the council\'s at half their value', () => {
    const world = richPlayer();
    const { townId } = councilShop(world);
    const list = buildingsForSale(world, townId);
    expect(list.length).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) expect(list[i].price!).toBeGreaterThanOrEqual(list[i - 1].price!);
    for (const b of list.filter((x) => x.ownerId === null)) expect(b.price).toBe(councilPrice(b.value));
    for (const b of list.filter((x) => x.ownerId !== null && !world.banks[x.ownerId])) {
      expect(b.price! * 100).toBeGreaterThanOrEqual(b.value * (100 + MARKET_RULES.sellAbovePercent));
    }
  });

  it('for cash: the council is paid, the rent comes to the player from then on, and no money is made or lost', () => {
    const world = richPlayer();
    const { buildingId } = councilShop(world);
    const info = buildingInfo(world, buildingId);
    const bought = buyBuilding(world, buildingId, 100);
    expect(bought.outcome.done).toBe(true);
    expect(bought.world.property[buildingId]).toEqual({ ownerId: PLAYER_ID, owed: 0, payment: 0, missed: 0 });
    expect(totalMoney(bought.world)).toBe(totalMoney(world));
    expect(checkWorld(bought.world)).toEqual([]);
    expect(buildingsOwned(bought.world).map((b) => b.buildingId)).toEqual([buildingId]);
    expect(buildingInfo(bought.world, buildingId).price).toBeNull();
    // A day later the business's rent has come in (the player spends a little on food and rent too).
    const before = savingsOf(bought.world, PLAYER_ID);
    const after = endDay(bought.world).world;
    expect(savingsOf(after, PLAYER_ID)).toBeGreaterThan(before + info.rent - 20);
    expect(after.property[buildingId].ownerId).toBe(PLAYER_ID);
  }, 60_000);

  it('on a loan: the bank lends the rest, paid back daily, if the rent covers it', () => {
    const world = richPlayer();
    const { buildingId } = councilShop(world);
    const terms = buildingTerms(world, buildingId, 10, 60)!;
    expect(terms.borrowed).toBe(terms.price - terms.down);
    const bought = buyBuilding(world, buildingId, 10, 60);
    expect(bought.outcome.done).toBe(true);
    const owned = bought.world.property[buildingId];
    expect(owned).toMatchObject({ ownerId: PLAYER_ID, owed: terms.owed, payment: terms.payment, lenderId: terms.lenderId });
    expect(totalMoney(bought.world)).toBe(totalMoney(world));
    expect(checkWorld(bought.world)).toEqual([]);
    const later = endDay(bought.world).world;
    expect(later.property[buildingId].owed).toBe(terms.owed - terms.payment);
  }, 60_000);

  it("can't be done without the down payment, and the player's buildings aren't for sale to them", () => {
    const world = richPlayer(0);
    const { buildingId } = councilShop(world);
    expect(buyBuilding(world, buildingId, 100).outcome).toEqual({ done: false, reason: 'cannot-afford' });
    const rich = richPlayer();
    const owned = buyBuilding(rich, buildingId, 100).world;
    expect(buyBuilding(owned, buildingId, 100).outcome).toEqual({ done: false, reason: 'not-for-sale' });
  });

  it('nobody buys the player\'s buildings out from under them', () => {
    const world = richPlayer();
    let w = world;
    const { townId } = councilShop(world);
    for (const b of buildingsForSale(world, townId).slice(0, 5)) w = buyBuilding(w, b.buildingId, 100).world;
    const mine = buildingsOwned(w).map((b) => b.buildingId);
    for (let d = 0; d < 20; d++) w = endDay(w).world;
    expect(buildingsOwned(w).map((b) => b.buildingId)).toEqual(mine);
  }, 120_000);
});

describe('raising the rent', () => {
  it("only on someone else's business in the player's building; the tenant pays it, the building is worth more, repairs cost the same", () => {
    const world = richPlayer();
    const { buildingId } = councilShop(world);
    expect(setRent(world, buildingId, 200).outcome).toEqual({ done: false, reason: 'not-yours' });
    const owned = buyBuilding(world, buildingId, 100).world;
    const tenant = tenantOf(owned, buildingId) as { marketId: string };
    const market = owned.markets[tenant.marketId];
    const value = buildingInfo(owned, buildingId).value;
    const options = rentOptions(owned, tenant.marketId);
    expect(options[0]).toEqual({ percent: 100, rent: market.rent });
    const raised = setRent(owned, buildingId, 200);
    expect(raised.outcome).toEqual({ done: true, rent: market.rent * 2, was: market.rent });
    const after = raised.world.markets[tenant.marketId];
    expect(after).toMatchObject({ rent: market.rent * 2, usualRent: market.rent });
    expect(repairCost(after)).toBe(repairCost(market));
    expect(buildingInfo(raised.world, buildingId).value).toBe(value * 2);
    expect(checkWorld(raised.world)).toEqual([]);
    // Back to the usual: the record of it goes.
    expect(setRent(raised.world, buildingId, 100).world.markets[tenant.marketId]).not.toHaveProperty('usualRent');
    // The rent comes in at closing.
    const gain = (w: WorldState) => savingsOf(endDay(w).world, PLAYER_ID) - savingsOf(w, PLAYER_ID);
    expect(gain(raised.world) - gain(owned)).toBe(market.rent);
  }, 60_000);

  it("isn't for homes", () => {
    const world = richPlayer();
    const home = world.towns.flatMap((t) => buildingsForSale(world, t)).find((b) => b.marketId === null)!;
    const owned = buyBuilding(world, home.buildingId, 100).world;
    expect(setRent(owned, home.buildingId, 200).outcome).toEqual({ done: false, reason: 'no-business' });
  });
});
