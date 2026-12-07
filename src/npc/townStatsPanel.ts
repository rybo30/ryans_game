/**
 * The town statistics screen (T): every town's figures from townStats.ts,
 * as words. The scene draws them. No Phaser code.
 */

import { knownAs } from '../simulation/people';
import type { TownStats } from '../simulation/townStats';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';

export interface StatsPanel {
  summary: string[];
  sections: { title: string; lines: string[] }[];
}

const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;

/** Someone's name, or their id if they're no longer in the world (a councillor who has died, say). */
function nameOrId(world: WorldState, id: string): string {
  return world.people[id] ? knownAs(world.people[id]) : id;
}

/** One section per town: its people, savings, businesses, prices, gangs, council and policies. */
export function townStatsPanel(world: WorldState, stats: readonly TownStats[], inTownId: string | null): StatsPanel {
  const population = stats.reduce((n, s) => n + s.population, 0);
  const summary = [`Day ${world.day}: ${stats.length} ${stats.length === 1 ? 'town' : 'towns'} and ${population} people, as they stand now.`];
  const sections = stats.map((s) => {
    const name = TOWNS[s.townId]?.name ?? s.townId;
    const here = s.townId === inTownId ? " (you're here)" : '';
    const council = s.councillorIds.length === 0 ? 'no councillors yet' : `councillors ${s.councillorIds.map((id) => nameOrId(world, id)).join(', ')}`;
    const mayor = s.mayor ? `mayor ${nameOrId(world, s.mayor)}` : 'no mayor';
    return {
      title: `${name}${here}`,
      lines: [
        `People: ${s.population} (${s.workers} workers, ${s.jobless} jobless, ${s.shopOwners} shop owners, ${s.gangMembers} gang members, ${s.officers} police, ${s.catchers} catchers, ${s.councillors} councillors). ${s.homeless} homeless.`,
        `Savings: average ${coins(s.averageSavings)}, median ${coins(s.medianSavings)}.`,
        `Businesses: ${s.businesses} (${s.shops} shops). ${s.wrecked} wrecked, ${s.emptyStorefronts} empty storefronts.`,
        `Prices: shops about ${coins(s.averageShopPrice)}, rent about ${coins(s.averageRent)}, wages about ${coins(s.averageWage)}.`,
        `Gangs: ${s.gangs}.`,
        `Council: treasury ${coins(s.councilTreasury)}, ${s.councilJobs} public jobs, takes about ${coins(s.councilAverageIncome)} a day. ${mayor}; ${council}.`,
        `Policies: sales tax ${s.policies.salesTaxPercent}% of takings, basic income ${coins(s.policies.allowancePerDay)} a day, healthcare ${s.policies.freeHealthcare ? 'free (council-paid vet)' : 'not subsidised'}.`,
      ],
    };
  });
  return { summary, sections };
}
