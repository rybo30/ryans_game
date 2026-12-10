import { describe, expect, it } from 'vitest';
import { buildingsIn, farmlandIn } from '../world/worldMap';
import { createFarm, FARM_RULES, farmHandRoom, fieldHands, fieldsOf, isFarmId } from './farmSimulation';
import { WORK_RULES } from './workSimulation';
import { describeWorldEvent } from './world';

const TIN_FARM = buildingsIn('tin-street').find((b) => b.kind === 'farm')!.id;

describe('farms', () => {
  it("each of a town's farms works an equal share of its fields, one hand per so many tiles", () => {
    expect(fieldsOf(TIN_FARM)).toBe(farmlandIn('tin-street'));
    const tin = createFarm('tin', 'owner', WORK_RULES.minimumWage, TIN_FARM);
    expect(fieldHands(tin)).toBe(Math.floor(farmlandIn('tin-street') / FARM_RULES.tilesPerHand));
    expect(farmHandRoom(tin)).toBe(fieldHands(tin) - 1); // The owner works the fields too.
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
