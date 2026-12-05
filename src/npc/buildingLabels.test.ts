import { describe, expect, it } from 'vitest';
import { buildingColour, buildingLetter, BUSINESS_KINDS, mapLegend } from './buildingLabels';
import type { WorldBuilding } from '../world/worldMap';
import type { FoodMarketState } from '../simulation/foodMarketSimulation';

const building = (kind: WorldBuilding['kind']) => ({ kind }) as WorldBuilding;
const market = (kind: FoodMarketState['kind']) => ({ kind }) as FoodMarketState;

describe('telling buildings apart', () => {
  it('gives every business kind its own letter and colour', () => {
    const infos = Object.values(BUSINESS_KINDS);
    expect(new Set(infos.map((i) => i.letter)).size).toBe(infos.length);
    expect(new Set(infos.map((i) => i.colour)).size).toBe(infos.length);
  });

  it('letters a business by its kind and an empty storefront E, and gives homes no letter', () => {
    expect(buildingLetter(building('storefront'), market('pit'))?.letter).toBe('P');
    expect(buildingLetter(building('storefront'), market('luxury'))?.letter).toBe('L');
    expect(buildingLetter(building('storefront'), undefined)?.letter).toBe('E');
    expect(buildingLetter(building('home'), undefined)).toBeNull();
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
