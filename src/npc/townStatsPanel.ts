/**
 * The county statistics screen (T): the figures of the town the
 * player is in, then every county figure from townStats.ts, one stat per
 * line, under a few headings. The scene draws the lines. No
 * Phaser code.
 */

import { BUSINESS_KINDS, countyStats, type CountyStats, type TownStats } from '../simulation/townStats';
import type { BusinessKind } from '../simulation/foodMarketSimulation';
import type { WorldState } from '../simulation/world';

export interface StatsPanel {
  summary: string[];
  sections: { title: string; lines: string[] }[];
}

/** The names of the business kinds, as the screen shows them. */
export const KIND_LABELS: Record<BusinessKind, string> = {
  shop: 'Shops',
  farm: 'Farms',
  distributor: 'Warehouses',
  depot: 'Depots',
  bank: 'Banks',
  luxury: 'Luxury stores',
  mine: 'Mines',
  factory: 'Factories',
  builder: 'Builders',
  media: 'Media firms',
  vet: 'Vets',
  creatureStore: 'Creature stores',
  breeder: 'Breeders',
  kennel: 'Kennels',
  trainer: 'Training companies',
  pit: 'Fighting pits',
  mill: 'Mills',
  workshop: 'Workshops',
  clothing: 'Clothing stores',
  brewery: 'Breweries',
  tavern: 'Taverns',
  barber: 'Barbers',
  sawmill: 'Sawmills',
  joinery: 'Joineries',
  furniture: 'Furniture stores',
  papermill: 'Paper mills',
  press: 'Printing presses',
  newsstand: 'Newsstands',
  roaster: 'Coffee roasters',
  cafe: 'Cafés',
};

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
const percent = (n: number) => `${n}%`;

/** The county's figures under their headings, one stat to a line. */
function countyScreen(c: CountyStats): { title: string; lines: string[] }[] {
  return [
    {
      title: 'People',
      lines: [
        `Population: ${c.population}`,
        `Workers: ${c.workers}`,
        `Jobless: ${c.jobless}`,
        `Shop owners: ${c.shopOwners}`,
        `Gang members: ${c.gangMembers}`,
        `Police: ${c.officers}`,
        `Catchers: ${c.catchers}`,
        `Councillors: ${c.councillors}`,
        `Homeless: ${c.homeless}`,
      ],
    },
    {
      title: 'Money',
      lines: [
        `Money held in accounts and tills: ${coins(c.moneyHeld)}`,
        `Food money waiting to be spent: ${coins(c.spendingPool)}`,
        `Savings, average: ${coins(c.averageSavings)}`,
        `Savings, median: ${coins(c.medianSavings)}`,
        `Share of savings held by the richest tenth: ${percent(c.topTenthSavingsShare)}`,
      ],
    },
    {
      title: 'Businesses',
      lines: [
        `Businesses, all kinds: ${c.businesses}`,
        ...BUSINESS_KINDS.map((k) => `${KIND_LABELS[k]}: ${c.businessesByKind[k]}`),
        `Wrecked: ${c.wrecked}`,
        `Empty storefronts: ${c.emptyStorefronts}`,
        `Owners with several businesses: ${c.ownersWithSeveral}`,
        `Gangs: ${c.gangs}`,
      ],
    },
    {
      title: 'Food',
      lines: [
        `Food on the shelves in shops: ${c.stockByKind.shop} items`,
        `Food in farm stores: ${c.stockByKind.farm} items`,
        `Food in warehouses: ${c.stockByKind.distributor} items`,
        `Food in depots: ${c.stockByKind.depot} items`,
      ],
    },
    {
      title: 'Earnings and yields',
      lines: [
        `Average profit a day per business: ${coins(c.averageDailyProfit)}`,
        `Businesses losing money: ${c.losingBusinesses} of ${c.earningBusinesses} with a record`,
        `Profit a month as a share of building value: ${percent(c.profitYieldPercent)}`,
        `Value of the buildings: ${coins(c.valueOfBusinesses)}`,
        `Rent paid a day: ${coins(c.rentPerDay)}`,
      ],
    },
    {
      title: 'Prices and wages',
      lines: [
        `Shop price, average: ${coins(c.averageShopPrice)}`,
        `Shop rent, average: ${coins(c.averageRent)} a day`,
        `Wage, average: ${coins(c.averageWage)} a day`,
      ],
    },
    {
      title: 'Council',
      lines: [
        `Council treasuries: ${coins(c.councilTreasury)}`,
        `Public jobs: ${c.councilJobs}`,
        `Council income a day: ${coins(c.councilIncome)}`,
      ],
    },
  ];
}

/** One town's figures: everything its people ask about in a debate (story/campaign.ts). */
function townSection(t: TownStats, name: string): { title: string; lines: string[] } {
  const kinds = BUSINESS_KINDS.filter((k) => t.businessesByKind[k] > 0).map((k) => `${KIND_LABELS[k]}: ${t.businessesByKind[k]}`);
  return {
    title: `${name} (you're here)`,
    lines: [
      `Population: ${t.population}`,
      `Gang members: ${t.gangMembers}`,
      `Police: ${t.officers}`,
      `Homeless: ${t.homeless}`,
      `Jobless: ${t.jobless}`,
      `Wage, average: ${coins(t.averageWage)} a day`,
      `Businesses, all kinds: ${t.businesses}`,
      ...kinds,
    ],
  };
}

/** The county screen: a day line, the town the player is in (if any), then the county's figures. */
export function townStatsPanel(world: WorldState, stats: readonly TownStats[], here: { id: string; name: string } | null = null): StatsPanel {
  const county = countyStats(world, stats);
  const town = here && stats.find((t) => t.townId === here.id);
  return {
    summary: [`Day ${world.day}: the county, ${county.towns} ${county.towns === 1 ? 'town' : 'towns'}, as it stands now.`],
    sections: [...(town ? [townSection(town, here.name)] : []), ...countyScreen(county)],
  };
}
