import { describe, expect, it } from 'vitest';
import { buildingsIn, farmlandIn } from '../world/worldMap';
import {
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
import { hire, WORK_RULES } from './workSimulation';
import { describeWorldEvent } from './world';

const TIN_FARM = buildingsIn('tin-street').find((b) => b.kind === 'farm')!.id;

describe('farms', () => {
  it("each of a town's farms works an equal share of its fields, one hand per so many tiles", () => {
    expect(fieldsOf(TIN_FARM)).toBe(farmlandIn('tin-street'));
    const tin = createFarm('tin', 'owner', WORK_RULES.minimumWage, TIN_FARM);
    expect(fieldHands(tin)).toBe(Math.floor(farmlandIn('tin-street') / FARM_RULES.tilesPerHand));
    expect(farmHandRoom(tin)).toBe(fieldHands(tin) - 1); // The owner works the fields too.
  });

  it('grows food with every pair of hands, as far as the fields go, into a store that fills up', () => {
    let tin = createFarm('tin', 'owner', WORK_RULES.minimumWage, TIN_FARM);
    expect(dailyHarvest(tin)).toBe(FARM_RULES.foodPerHandPerDay);
    tin = hire(tin, 'hand', WORK_RULES.minimumWage, 1);
    expect(dailyHarvest(tin)).toBe(2 * FARM_RULES.foodPerHandPerDay);
    expect(harvest({ ...tin, requested: 1000 }).stock).toBe(2 * FARM_RULES.foodPerHandPerDay);
    expect(harvest({ ...tin, stock: farmStore(tin), requested: 1000 }).stock).toBe(farmStore(tin));
    expect(dailyHarvest({ ...tin, wrecked: true })).toBe(0);
    // The farm's truck driver doesn't work the fields.
    expect(dailyHarvest(hire(tin, 'driver', WORK_RULES.minimumWage, 1, 'driver'))).toBe(dailyHarvest(tin));
  });

  it('takes on hands when it sells all it grows, and lets one go when food piles up', () => {
    let tin = hire(createFarm('tin', 'owner', WORK_RULES.minimumWage, TIN_FARM), 'hand', WORK_RULES.minimumWage, 1);
    expect(sellingOut({ ...tin, stock: 0 })).toBe(true);
    expect(sellingOut({ ...tin, stock: dailyHarvest(tin) })).toBe(false);
    tin = { ...tin, stock: (FARM_RULES.overstockedDays + 1) * dailyHarvest(tin) };
    expect(overstocked(tin)).toBe(true);
    // (2026-12-07: a farm no longer lets a hand go for being overstocked; unsold food is kept as a buffer.)
    expect(handTooMany(tin, 1 + FARM_RULES.daysBetweenChanges)).toBe(false);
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
    expect(describeWorldEvent({ ...hired, duty: 'driver' }, names)).toBe("Ada took on Bo to drive the farm's truck for 9 coins a day.");
  });
});
