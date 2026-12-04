import { describe, expect, it } from 'vitest';
import { buildingLetter, BUSINESS_LETTERS, legendText } from './buildingLabels';
import type { WorldBuilding } from '../world/worldMap';
import type { FoodMarketState } from '../simulation/foodMarketSimulation';

const building = (kind: WorldBuilding['kind']) => ({ kind }) as WorldBuilding;
const market = (kind: FoodMarketState['kind']) => ({ kind }) as FoodMarketState;

describe('letters on the map', () => {
  it('gives every business kind its own letter', () => {
    const letters = Object.values(BUSINESS_LETTERS).map((l) => l.letter);
    expect(new Set(letters).size).toBe(letters.length);
    expect(letters).not.toContain('H');
    expect(letters).not.toContain('E');
  });

  it('labels a business by its kind, homes H, and empty storefronts E', () => {
    expect(buildingLetter(building('storefront'), market('pit'))?.letter).toBe('P');
    expect(buildingLetter(building('storefront'), market('luxury'))?.letter).toBe('L');
    expect(buildingLetter(building('home'), undefined)?.letter).toBe('H');
    expect(buildingLetter(building('storefront'), undefined)?.letter).toBe('E');
    expect(buildingLetter(building('mine'), undefined)).toBeNull();
  });

  it('has a legend that names every letter', () => {
    const legend = legendText();
    for (const entry of Object.values(BUSINESS_LETTERS)) expect(legend).toContain(`${entry.letter} ${entry.name}`);
    expect(legend).toContain('H home');
  });
});
