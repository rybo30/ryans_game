/**
 * Food staffing by formula (2026-12-09). Farms, warehouses (their trucks) and depots
 * hire toward a target set by the population they serve, not by how busy they were.
 *
 *   demand = people in the area × food per person × (1 + headroom)
 *   the area needs demand ÷ what one worker handles, rounded up
 *   the area's share is split evenly between its businesses of that kind
 *  each business employs its share of workers; the owner works on top of that
 *
 * The numbers are in economy.ts (FOOD_STAFFING_RULES and FOOD_MARKET_RULES.ownerHands).
 */
import { FOOD_STAFFING_RULES } from '../config/economy';
import { countyOf } from '../world/worldMap';
import type { PersonState } from './people';
import { townOfBuilding } from './people';
import { handsOf } from './farmSimulation';
import type { FoodMarketState } from './foodMarketSimulation';

/** The workers a business counts toward its target: a farm's hands (its drivers are counted separately), or everyone it employs. */
export function staffCount(market: FoodMarketState): number {
  return market.kind === 'farm' ? handsOf(market).length : market.workers.length;
}

/** How many workers one person of this business's kind handles a day, or null if the business isn't staffed by formula. */
function perWorker(kind: FoodMarketState['kind']): number | null {
  if (kind === 'farm') return FOOD_STAFFING_RULES.foodPerFarmHand;
  if (kind === 'distributor') return FOOD_STAFFING_RULES.unitsPerTruck;
  if (kind === 'depot') return FOOD_STAFFING_RULES.unitsPerDepotHand;
  return null;
}

/**
 * The number of workers this business should employ (not counting the owner),
 * or undefined if it isn't a farm, warehouse or depot. A warehouse's count includes its drivers.
 */
export function foodStaffTarget(
  market: FoodMarketState,
  markets: Readonly<Record<string, FoodMarketState>>,
  people: Readonly<Record<string, PersonState>>,
): number | undefined {
  const capacity = perWorker(market.kind);
  if (capacity === null) return undefined;
  // A wrecked business employs nobody until it is repaired (2026-12-09: it used to take a full share of its area, so the targets ran high).
  if (market.wrecked) return 0;
  const town = townOfBuilding(market.buildingId);
  // Warehouses serve their whole county; farms and depots serve their own town.
  const county = market.kind === 'distributor' ? countyOf(town) : null;
  const inArea = (buildingId: string) => (county !== null ? countyOf(townOfBuilding(buildingId)) === county : townOfBuilding(buildingId) === town);
  const population = Object.values(people).filter((p) => p.jailedUntil === null && (county !== null ? countyOf(p.townId) === county : p.townId === town)).length;
  const demand = population * FOOD_STAFFING_RULES.foodPerPerson * (1 + FOOD_STAFFING_RULES.headroomPercent / 100);
  const areaTarget = Math.ceil(demand / capacity);
  const peers = Object.values(markets).filter((m) => m.kind === market.kind && !m.wrecked && inArea(m.buildingId)).length;
  const share = Math.ceil(areaTarget / Math.max(1, peers));
  return share;
}
