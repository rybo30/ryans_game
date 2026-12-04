/**
 * Letters on the map's buildings (the user, 2026-12-04: every building looks
 * the same, so you can't tell a shop from a pit). Each building gets one
 * letter for what it is, and the map (M) shows the legend. Words only; the
 * scene draws them. No Phaser code.
 */

import type { BusinessKind, FoodMarketState } from '../simulation/foodMarketSimulation';
import { PLAYER_ID } from '../simulation/people';
import type { WorldBuilding } from '../world/worldMap';

/** What a letter on the map stands for. */
export interface BuildingLetter {
  letter: string;
  name: string;
}

const HOME: BuildingLetter = { letter: 'H', name: 'home' };
const EMPTY: BuildingLetter = { letter: 'E', name: 'empty storefront' };

/** Each kind of business, and its letter. */
export const BUSINESS_LETTERS: Readonly<Record<BusinessKind, BuildingLetter>> = {
  shop: { letter: 'S', name: 'shop' },
  luxury: { letter: 'L', name: 'luxury store' },
  farm: { letter: 'F', name: 'farm' },
  distributor: { letter: 'W', name: 'warehouse' },
  depot: { letter: 'D', name: 'depot' },
  mine: { letter: 'N', name: 'mine' },
  factory: { letter: 'G', name: 'factory' },
  builder: { letter: 'T', name: 'builder firm' },
  media: { letter: 'A', name: 'media company' },
  bank: { letter: '$', name: 'bank' },
  vet: { letter: 'V', name: 'vet' },
  creatureStore: { letter: 'C', name: 'creature store' },
  breeder: { letter: 'R', name: 'breeder' },
  kennel: { letter: 'K', name: 'kennel' },
  pit: { letter: 'P', name: 'fighting pit' },
};

/** The letter for one building: its business's, a home's, or an empty storefront's. Null for anything else. */
export function buildingLetter(building: WorldBuilding, market: FoodMarketState | undefined): BuildingLetter | null {
  if (market) return BUSINESS_LETTERS[market.kind] ?? null;
  if (building.kind === 'home') return HOME;
  if (building.kind === 'storefront') return EMPTY;
  return null;
}

/** Whether a building's letter is the player's own business (drawn in gold). */
export function isPlayersBuilding(market: FoodMarketState | undefined): boolean {
  return market !== undefined && (market.ownerId === PLAYER_ID || market.partners?.[PLAYER_ID] !== undefined);
}

/** The legend shown on the map: every letter and what it stands for. */
export function legendText(): string {
  const entries = [...Object.values(BUSINESS_LETTERS), HOME, EMPTY];
  return entries.map((e) => `${e.letter} ${e.name}`).join(' · ') + ' · gold: yours';
}
