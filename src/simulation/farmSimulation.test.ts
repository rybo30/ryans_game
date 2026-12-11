import { describe, expect, it } from 'vitest';
import { isFarmId } from './farmSimulation';
import { describeWorldEvent } from './world';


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
