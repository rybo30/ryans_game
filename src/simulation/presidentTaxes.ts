/**
 * What the County President does (the user's design, 2026-12-23): puts
 * special taxes on the kinds of business doing extra well, keeps 25% of
 * what they raise, and spends the rest on the people.
 *
 * - **Doing extra well** means a kind's businesses make, on average, well
 *   over what the county's businesses make on average. A tax lapses when its
 *   kind is back to ordinary.
 * - **The tax** is a share of each such business's profit for the day,
 *   before the tax, paid by its owner. A business that made nothing pays
 *   nothing.
 * - **Welfare** goes to whatever's needed: people who can't buy a meal first,
 *   then jobs in the towns where people are out of work (through their
 *   councils, which hire with it), and if work isn't short, a daily allowance
 *   for those with the least saved. What doesn't share out waits in the
 *   county's fund.
 *
 * NPC Presidents look at their taxes every few days; the player sets their
 * own from the G menu. Pure functions; money only moves.
 */

import { PRESIDENT_TAX_RULES as RULES } from '../config/economy';
import type { BusinessKind, FoodMarketState } from './foodMarketSimulation';
import type { PersonState } from './people';
import { averageProfit } from './workSimulation';
export { PRESIDENT_TAX_RULES } from '../config/economy';

/** The special taxes in force: the percentage of profit each kind of business pays. */
export type SpecialTaxes = Partial<Record<BusinessKind, number>>;

/** Each kind of business, as the news and the President's menu list them. */
export const BUSINESS_NAMES: Readonly<Record<BusinessKind, string>> = {
  shop: 'shops', farm: 'farms', distributor: 'warehouses', depot: 'depots', bank: 'banks', luxury: 'luxury stores', mine: 'mines', factory: 'factories',
  builder: 'builder firms', media: 'media companies', vet: 'vets', creatureStore: 'creature stores', breeder: 'breeders', kennel: 'kennels', trainer: 'training companies', pit: 'fighting pits',
  mill: 'mills', workshop: 'workshops', clothing: 'clothing stores', brewery: 'breweries', tavern: 'taverns', barber: 'barbers',
  sawmill: 'sawmills', joinery: 'joineries', furniture: 'furniture stores', papermill: 'paper mills', press: 'printing presses', newsstand: 'newsstands', roaster: 'coffee roasters', cafe: 'cafés',
};

export interface KindProfit {
  kind: BusinessKind;
  businesses: number;
  /** What one of them makes in a day, on average. */
  profit: number;
}

type Markets = Readonly<Record<string, FoodMarketState>>;

/** What each kind of business makes, the best first, and what the average business makes. Wrecked and brand-new ones aren't counted. */
export function profitsByKind(markets: Markets): { kinds: KindProfit[]; typical: number } {
  const open = Object.values(markets).filter((m) => !m.wrecked && m.profitHistory.length > 0);
  const totals = new Map<BusinessKind, { businesses: number; sum: number }>();
  for (const m of open) {
    const t = totals.get(m.kind) ?? { businesses: 0, sum: 0 };
    totals.set(m.kind, { businesses: t.businesses + 1, sum: t.sum + averageProfit(m) });
  }
  const kinds = [...totals]
    .map(([kind, t]) => ({ kind, businesses: t.businesses, profit: t.sum / t.businesses }))
    .sort((a, b) => b.profit - a.profit || (a.kind < b.kind ? -1 : 1));
  return { kinds, typical: open.length === 0 ? 0 : kinds.reduce((sum, k) => sum + k.profit * k.businesses, 0) / open.length };
}

/** The kinds of business doing extra well: the only ones that can be given a new special tax. */
export function boomingKinds(markets: Markets): KindProfit[] {
  const { kinds, typical } = profitsByKind(markets);
  return kinds.filter((k) => k.profit >= Math.max(RULES.leastProfit, (typical * RULES.boomPercent) / 100));
}

/** The taxes still in force: one lapses once its kind makes no more than the average business. */
export function taxesInForce(taxes: SpecialTaxes, markets: Markets): SpecialTaxes {
  const { kinds, typical } = profitsByKind(markets);
  const well = new Set(kinds.filter((k) => k.profit > Math.max(0, typical)).map((k) => k.kind));
  return Object.fromEntries(Object.entries(taxes).filter(([kind, percent]) => percent > 0 && well.has(kind as BusinessKind)));
}

/** The taxes an NPC President sets: the kinds doing best, harder the more ruthless they are. The ruthless leave out their own line of business. */
export function presidentsTaxes(presidentId: string, person: PersonState, markets: Markets): SpecialTaxes {
  const own = new Set(Object.values(markets).filter((m) => m.ownerId === presidentId).map((m) => m.kind));
  const sparesOwn = person.traits.ruthlessness >= RULES.sparesOwnRuthlessness;
  const rate = RULES.rates[Math.min(RULES.rates.length - 1, Math.floor(person.traits.ruthlessness * RULES.rates.length))];
  return Object.fromEntries(
    boomingKinds(markets)
      .filter((k) => !(sparesOwn && own.has(k.kind)))
      .slice(0, RULES.mostTaxes)
      .map((k) => [k.kind, rate]),
  );
}

/** What each owner owes in special taxes on the day's profits, in whole coins. */
export function taxesDue(taxes: SpecialTaxes, markets: Markets): { ownerId: string; due: number }[] {
  return Object.keys(markets)
    .sort()
    .flatMap((id) => {
      const m = markets[id];
      const due = m.wrecked ? 0 : Math.floor((Math.max(0, m.profitHistory.at(-1) ?? 0) * (taxes[m.kind] ?? 0)) / 100);
      return due > 0 ? [{ ownerId: m.ownerId, due }] : [];
    });
}

/** The President's cut of what was raised, and what's left for the people. */
export function shareOut(raised: number): { kept: number; welfare: number } {
  const kept = Math.floor((raised * RULES.presidentPercent) / 100);
  return { kept, welfare: raised - kept };
}

export type WelfareNeed = 'food' | 'jobs' | 'allowance';

/** A town as welfare sees it: how many are out of work, and how many more its council could take on. */
export interface TownNeed {
  jobless: number;
  openings: number;
}

/**
 * Spends the county's fund on what's needed today. `savings` is everyone who
 * could be helped with all they have; `towns` is the jobs side.
 */
export function spendWelfare(
  fund: number,
  savings: Readonly<Record<string, number>>,
  mealPrice: number,
  towns: Readonly<Record<string, TownNeed>>,
): { payments: Record<string, number>; grants: Record<string, number>; left: number; need: WelfareNeed | null } {
  let left = fund;
  const payments: Record<string, number> = {};
  const grants: Record<string, number> = {};
  const poorest = Object.keys(savings).sort((a, b) => savings[a] - savings[b] || (a < b ? -1 : 1));
  // Nobody goes hungry while there's money: the worst off first, a meal and a little over.
  for (const id of poorest) {
    if (savings[id] >= mealPrice) break;
    const gift = Math.min(left, Math.ceil(mealPrice) + RULES.overAMeal);
    if (gift <= 0) break;
    payments[id] = gift;
    left -= gift;
  }
  const fed = Object.keys(payments).length > 0;
  // Then work, if it's short: shared between the towns by how many more people each could put to work.
  const jobless = Object.values(towns).reduce((sum, t) => sum + t.jobless, 0);
  const short = jobless * 100 >= poorest.length * RULES.joblessPercent;
  const places = Object.entries(towns).map(([id, t]) => ({ id, places: Math.max(0, Math.min(t.jobless, t.openings)) })).filter((t) => t.places > 0).sort((a, b) => b.places - a.places || (a.id < b.id ? -1 : 1));
  if (short && places.length > 0 && left > 0) {
    const all = places.reduce((sum, t) => sum + t.places, 0);
    const pot = left;
    for (const t of places) {
      const grant = Math.floor((pot * t.places) / all);
      if (grant <= 0) continue;
      grants[t.id] = grant;
      left -= grant;
    }
    return { payments, grants, left, need: 'jobs' };
  }
  // Otherwise a daily allowance for the half with the least saved.
  const half = poorest.slice(0, Math.ceil(poorest.length / 2));
  const each = half.length === 0 ? 0 : Math.min(RULES.mostAllowance, Math.floor(left / half.length));
  if (each > 0) {
    for (const id of half) payments[id] = (payments[id] ?? 0) + each;
    left -= each * half.length;
  }
  return { payments, grants, left, need: each > 0 ? 'allowance' : fed ? 'food' : null };
}

/** Sets a special tax (0 takes it off). Null when it can't be: not a rate on the list, or the kind isn't doing extra well. */
export function withTax(taxes: SpecialTaxes, kind: BusinessKind, percent: number, markets: Markets): SpecialTaxes | null {
  const { [kind]: old, ...others } = taxes;
  if (percent === 0) return others;
  if (!(RULES.rates as readonly number[]).includes(percent)) return null;
  if (old === undefined && !boomingKinds(markets).some((k) => k.kind === kind)) return null;
  return { ...others, [kind]: percent };
}
