import { describe, expect, it } from 'vitest';
import { buildingColour, buildingFamily, buildingSign, BUSINESS_KINDS, FAMILY_OF, MAP_FAMILIES, mapLegend } from './buildingLabels';
import type { WorldBuilding } from '../world/worldMap';
import type { FoodMarketState } from '../simulation/foodMarketSimulation';

const building = (kind: WorldBuilding['kind']) => ({ kind }) as WorldBuilding;
const market = (kind: FoodMarketState['kind']) => ({ kind }) as FoodMarketState;

describe('telling buildings apart', () => {
  it('gives every business kind its own sign, and a map family that exists', () => {
    const infos = Object.values(BUSINESS_KINDS);
    expect(new Set(infos.map((i) => i.sign)).size).toBe(infos.length);
    for (const family of Object.values(FAMILY_OF)) expect(MAP_FAMILIES[family]).toBeDefined();
  });

  it('keeps the map to a few colours: one per family, and the families are distinct', () => {
    const colours = Object.values(MAP_FAMILIES).map((f) => f.colour);
    expect(new Set(colours).size).toBe(colours.length);
    expect(colours.length).toBeLessThanOrEqual(7);
  });

  it('puts the same family colour on every business of that family', () => {
    expect(buildingFamily(building('storefront'), market('shop'))).toBe('shops');
    expect(buildingFamily(building('storefront'), market('luxury'))).toBe('shops');
    expect(buildingColour(building('storefront'), market('mine'))).toBe(buildingColour(building('storefront'), market('farm')));
  });

  it('signs a business by its name and an empty storefront EMPTY, and gives homes no sign', () => {
    expect(buildingSign(building('storefront'), market('pit'))?.sign).toBe('PIT');
    expect(buildingSign(building('storefront'), market('luxury'))?.sign).toBe('LUXURY');
    expect(buildingSign(building('storefront'), undefined)?.sign).toBe('EMPTY');
    expect(buildingSign(building('home'), undefined)).toBeNull();
  });

  it('colours businesses and empty storefronts on the map, but not homes', () => {
    expect(buildingColour(building('storefront'), market('pit'))).toBe(MAP_FAMILIES.creatures.colour);
    expect(buildingColour(building('storefront'), undefined)).not.toBeNull();
    expect(buildingColour(building('home'), undefined)).toBeNull();
  });

  it('has a map legend with one swatch per family', () => {
    const legend = mapLegend();
    expect(legend).toHaveLength(Object.keys(MAP_FAMILIES).length);
    expect(legend.map((e) => e.name)).toContain('Builder firms');
  });
});
