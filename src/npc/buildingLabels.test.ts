import { describe, expect, it } from 'vitest';
import { buildingColour, buildingSign, BUSINESS_KINDS, mapLegend } from './buildingLabels';
import type { WorldBuilding } from '../world/worldMap';
import type { FoodMarketState } from '../simulation/foodMarketSimulation';

const building = (kind: WorldBuilding['kind']) => ({ kind }) as WorldBuilding;
const market = (kind: FoodMarketState['kind']) => ({ kind }) as FoodMarketState;

describe('telling buildings apart', () => {
  it('gives every business kind its own sign and colour', () => {
    const infos = Object.values(BUSINESS_KINDS);
    expect(new Set(infos.map((i) => i.sign)).size).toBe(infos.length);
    expect(new Set(infos.map((i) => i.colour)).size).toBe(infos.length);
  });

  it('signs a business by its name and an empty storefront EMPTY, and gives homes no sign', () => {
    expect(buildingSign(building('storefront'), market('pit'))?.sign).toBe('PIT');
    expect(buildingSign(building('storefront'), market('luxury'))?.sign).toBe('LUXURY');
    expect(buildingSign(building('storefront'), undefined)?.sign).toBe('EMPTY');
    expect(buildingSign(building('home'), undefined)).toBeNull();
  });

  it('colours businesses and empty storefronts on the map, but not homes', () => {
    expect(buildingColour(building('storefront'), market('pit'))).toBe(BUSINESS_KINDS.pit.colour);
    expect(buildingColour(building('storefront'), undefined)).not.toBeNull();
    expect(buildingColour(building('home'), undefined)).toBeNull();
  });

  it('has a map legend with a colour for every entry', () => {
    const legend = mapLegend();
    // Every business kind, then an empty storefront and the colosseum.
    expect(legend).toHaveLength(Object.keys(BUSINESS_KINDS).length + 2);
    for (const entry of legend) expect(entry.colour).toBeGreaterThanOrEqual(0);
    expect(legend.map((e) => e.name)).toContain('fighting pit');
  });
});
