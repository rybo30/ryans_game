/**
 * Necessity jobs (the user's rule, 2026-12-07): a business whose work the
 * town needs to eat and bank keeps at least one worker, whatever its profit,
 * unless it closes. The food chain's hands and drivers, the bank's tellers,
 * and the mines and factories that make building materials (the user,
 * 2026-12-07: vital, even if not food). Shops aren't on the list: their
 * owner can run one alone. A business that fails still closes as usual:
 * this only fills a business that is still open.
 *
 * When a necessity business has nobody, it takes on the first unemployed
 * person in its town (by id), at the minimum wage. Its wage is paid like any
 * other, so a business that can't pay goes into debt and closes as usual.
 */

import { townOfBuilding, type PersonState } from './people';
import type { FoodMarketState } from './foodMarketSimulation';
import { hire, WORK_RULES } from './workSimulation';

/** The necessity jobs: each kind of business, and the duty its one worker does (none, or a truck driver). */
export const NECESSITY_JOBS: Readonly<Record<string, { duty?: 'driver' }>> = {
  farm: {},
  depot: {},
  distributor: { duty: 'driver' },
  bank: {},
  mine: {},
  factory: {},
};

/**
 * Gives each necessity business with nobody working in it one unemployed person from its town (the first by id).
 * Mutates the `markets` and `people` records it is given. Returns the ids of the people it hired.
 */
export function guaranteeNecessityWorkers(
  markets: Record<string, FoodMarketState>,
  people: Record<string, PersonState>,
  day: number,
): string[] {
  const hired: string[] = [];
  const taken = new Set<string>();
  for (const id of Object.keys(markets).sort()) {
    const market = markets[id];
    const need = NECESSITY_JOBS[market.kind];
    if (!need || market.wrecked || market.workers.length > 0) continue;
    const town = townOfBuilding(market.buildingId);
    const candidate = Object.keys(people)
      .sort()
      .find((personId) => !taken.has(personId) && people[personId].role === 'unemployed' && people[personId].townId === town);
    if (candidate === undefined) continue;
    taken.add(candidate);
    people[candidate] = { ...people[candidate], role: 'worker' };
    markets[id] = hire(market, candidate, WORK_RULES.minimumWage, day, need.duty);
    hired.push(candidate);
  }
  return hired;
}
