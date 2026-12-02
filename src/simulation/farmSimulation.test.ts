import { describe, expect, it } from 'vitest';
import { buildingsIn, countyOf, farmlandIn } from '../world/worldMap';
import {
  buyFromFarms,
  createFarm,
  dailyHarvest,
  FARM_RULES,
  farmHandRoom,
  farmStore,
  fieldHands,
  fieldsOf,
  handTooMany,
  harvest,
  isFarmId,
  overstocked,
  sellingOut,
} from './farmSimulation';
import { createFoodMarket, restockCost } from './foodMarketSimulation';
import { hire } from './workSimulation';
import { describeWorldEvent } from './world';

const TIN_FARM = buildingsIn('tin-street').find((b) => b.kind === 'farm')!.id;
const CREST_FARM = buildingsIn('crestview').find((b) => b.kind === 'farm')!.id;
const MARTAS = 'tin-street/building-26-8';
const CREST_SHOP = buildingsIn('crestview').find((b) => b.kind === 'storefront')!.id;

const farm = (id: string, building: string, stock: number) => ({ ...createFarm(id, 'owner', 8, building), stock });

describe('farms', () => {
  it("each of a town's farms works an equal share of its fields, one hand per so many tiles", () => {
    expect(fieldsOf(TIN_FARM)).toBe(farmlandIn('tin-street'));
    const tin = createFarm('tin', 'owner', 8, TIN_FARM);
    expect(fieldHands(tin)).toBe(Math.floor(farmlandIn('tin-street') / FARM_RULES.tilesPerHand));
    expect(farmHandRoom(tin)).toBe(fieldHands(tin) - 1); // The owner works the fields too.
  });

  it('grows food with every pair of hands, as far as the fields go, into a store that fills up', () => {
    let tin = createFarm('tin', 'owner', 8, TIN_FARM);
    expect(dailyHarvest(tin)).toBe(FARM_RULES.foodPerHandPerDay);
    tin = hire(tin, 'hand', 8, 1);
    expect(dailyHarvest(tin)).toBe(2 * FARM_RULES.foodPerHandPerDay);
    expect(harvest(tin).stock).toBe(2 * FARM_RULES.foodPerHandPerDay);
    expect(harvest({ ...tin, stock: farmStore(tin) }).stock).toBe(farmStore(tin));
    expect(dailyHarvest({ ...tin, wrecked: true })).toBe(0);
  });

  it('takes on hands when it sells all it grows, and lets one go when food piles up', () => {
    let tin = hire(createFarm('tin', 'owner', 8, TIN_FARM), 'hand', 8, 1);
    expect(sellingOut({ ...tin, stock: 0 })).toBe(true);
    expect(sellingOut({ ...tin, stock: dailyHarvest(tin) })).toBe(false);
    tin = { ...tin, stock: (FARM_RULES.overstockedDays + 1) * dailyHarvest(tin) };
    expect(overstocked(tin)).toBe(true);
    expect(handTooMany(tin, 1 + FARM_RULES.daysBetweenChanges)).toBe(true);
    expect(handTooMany(tin, 2)).toBe(false); // The new hand gets time to settle in.
  });
});

describe('news about farms', () => {
  it('talks about farms and farm hands, not shops', () => {
    expect(isFarmId('tin-street-farm-1')).toBe(true);
    expect(isFarmId('tin-street-shop-1')).toBe(false);
    const names = (id: string) => ({ ada: 'Ada', bo: 'Bo' })[id] ?? id;
    const hired = { type: 'job', day: 3, marketId: 'tin-street-farm-1', ownerId: 'ada', workerId: 'bo', change: 'hired', wage: 9 } as const;
    expect(describeWorldEvent(hired, names)).toBe('Ada took on Bo as a farm hand for 9 coins a day.');
    expect(describeWorldEvent({ ...hired, marketId: 'crestview-shop-2' }, names)).toBe('Ada took on Bo at the shop for 9 coins a day.');
  });
});

describe('shops buying from farms', () => {
  it("buys from the farms in its own town first, then the county's fullest, and pays exactly what that food costs", () => {
    expect(countyOf('tin-street')).toBe(countyOf('crestview'));
    const shop = createFoodMarket('crest-shop', 'owner', 10, CREST_SHOP);
    const farms = { tin: farm('tin', TIN_FARM, 100), crest: farm('crest', CREST_FARM, 7) };
    const bought = buyFromFarms(shop, 20, farms);
    expect(bought.farms.crest.stock).toBe(0); // Its own town's farm first...
    expect(bought.farms.tin.stock).toBe(87); // ...then the rest from up the road.
    expect(bought.short).toBe(0);
    expect(bought.paid.crest + bought.paid.tin).toBe(restockCost(shop, 20));
  });

  it("buys what the county's farms have and no more; the rest comes from outside", () => {
    const shop = createFoodMarket('marta', 'marta', 8, MARTAS);
    const bought = buyFromFarms(shop, 30, { tin: farm('tin', TIN_FARM, 12) });
    expect(bought.short).toBe(18);
    expect(bought.paid.tin).toBe(restockCost(shop, 12));
    expect(buyFromFarms(shop, 5, { tin: { ...farm('tin', TIN_FARM, 50), wrecked: true } }).short).toBe(5);
  });
});
