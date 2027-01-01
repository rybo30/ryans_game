/**
 * `npm run world`: runs several worlds by themselves for years, checks their
 * health every day, and prints how they change. Settings come from the
 * environment, e.g. `WORLD_SEEDS=20 WORLD_YEARS=10 npm run world`, and
 * `WORLD_STORY=none` for worlds without the tutorial's cast.
 *
 * It runs through Vitest (see vitest.world.config.ts) so it can load the
 * game's TypeScript without extra tools.
 */
import { it } from 'vitest';
import { FOOD_INDUSTRY, WORK_RULES } from '../config/economy';
import { createWorldState } from '../simulation/world';
import { runWorld, type WorldSnapshot } from '../simulation/worldRunner';
import { FOOD_LINKS, type LinkFlow, type LinkSnapshot } from '../simulation/foodStats';

/** Settings from the environment (Node's `process.env`; this file only ever runs under Node). */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const seeds = Number(env.WORLD_SEEDS ?? 10);
/** The first world's seed, so several worlds can run side by side in a process each. */
const firstSeed = Number(env.WORLD_FIRST_SEED ?? 1);
const years = Number(env.WORLD_YEARS ?? 5);
/** `WORLD_STORY=none` runs fully generated worlds, without the Tin Street tutorial's cast. */
const withStory = env.WORLD_STORY !== 'none';
/** `WORLD_GUARANTEE=1` starts every world with at least one of each storefront business kind (see guaranteedBusinesses.ts). */
const guaranteed = env.WORLD_GUARANTEE === '1';

it(`runs ${seeds} worlds for ${years} years`, () => {
  const reports = Array.from({ length: seeds }, (_, i) =>
    runWorld(createWorldState(firstSeed + i, { ...(withStory ? {} : { story: null }), guaranteed }), years * 365),
  );
  const average = (pick: (s: WorldSnapshot) => number, at: number) =>
    reports.reduce((sum, r) => sum + pick(r.snapshots[at]), 0) / reports.length;
  const columns: [string, (s: WorldSnapshot) => number, number][] = [
    ['people', (s) => s.people, 0],
    ['workers', (s) => s.workers, 0],
    ['farm hands', (s) => s.farmHands, 0],
    ['drivers', (s) => s.drivers, 0],
    ['depot hands', (s) => s.depotHands, 0],
    ['council', (s) => s.councilWorkers, 0],
    ['home owners', (s) => s.homeOwners, 0],
    ['on allowance', (s) => s.onAllowance, 0],
    ['food price', (s) => s.foodPrice, 0],
    ['average wage', (s) => s.averageWage, 1],
    ['food money a day', (s) => s.foodMoney, 0],
    ['food money waiting', (s) => s.foodMoneyWaiting, 0],
    ['upkeep waiting', (s) => s.upkeepWaiting, 0],
    ['gang banks', (s) => s.gangBanks, 0],
    ['business tills', (s) => s.businessTills, 0],
    ['food money per shop', (s) => s.foodMoneyPerShop, 1],
    ["can't afford a day's food", (s) => s.cantAffordFood, 0],
    ['luxury price', (s) => s.luxuryPrice, 0],
    ['price per load', (s) => s.loadPrice, 0],
    ['treasuries', (s) => s.treasuries, 0],
    ['tellers', (s) => s.tellers, 0],
    ['deposits', (s) => s.deposits, 0],
    ['vaults', (s) => s.vaults, 0],
    ['loans owed', (s) => s.loansOwed, 0],
    ['repossessed', (s) => s.repossessed, 0],
    ['resales', (s) => s.resales, 0],
    ['luxury stores', (s) => s.luxuryStores, 0],
    ['assistants', (s) => s.craftsmen, 0],
    ['mines', (s) => s.mines, 0],
    ['miners', (s) => s.miners, 0],
    ['factories', (s) => s.factories, 0],
    ['makers', (s) => s.makers, 0],
    ['builder firms', (s) => s.builderFirms, 1],
    ['builders', (s) => s.builders, 1],
    ['built', (s) => s.built, 1],
    ['sites', (s) => s.sites, 1],
    ['streets laid', (s) => s.streets, 1],
    ['high-rise units', (s) => s.floorUnits, 1],
    ['tallest (floors)', (s) => s.tallest, 1],
    ['luxuries sold', (s) => s.luxurySold, 0],
    ['smuggling deals', (s) => s.blackDeals, 0],
    ['black market units', (s) => s.blackUnits, 0],
    ['black market coins', (s) => s.blackCoins, 0],
    ['goods held by smugglers', (s) => s.goodsHeld, 1],
    ['goods on store shelves', (s) => s.goodsOnShelves, 1],
    ['port fees taken', (s) => s.portFees, 0],
    ['homes let', (s) => s.homesLet, 0],
    ['top landlord', (s) => s.biggestLandlord, 1],
    ['rent %', (s) => s.rentPercent, 0],
    ['jobless', (s) => s.unemployed, 0],
    ['in gangs', (s) => s.gangMembers, 0],
    ['homeless', (s) => s.homeless, 1],
    ['notorious', (s) => s.notorious, 1],
    ['media cos', (s) => s.mediaCompanies, 1],
    ['spin doctors', (s) => s.spinDoctors, 1],
    ['names cleaned', (s) => s.namesCleaned, 0],
    ['vets', (s) => s.vets, 1],
    ['vets closed', (s) => s.vetsClosed, 1],
    ['creature stores', (s) => s.creatureStores, 1],
    ['stores closed', (s) => s.storesClosed, 1],
    ['guarded', (s) => s.guarded, 0],
    ['guard wins', (s) => s.guardWins, 0],
    ['guard losses', (s) => s.guardLosses, 0],
    ['no beast', (s) => s.noBeast, 0],
    ['top gang beast', (s) => s.topGangBeast, 0],
    ['breeders', (s) => s.breeders, 1],
    ['penned', (s) => s.penned, 1],
    ['catchers', (s) => s.catchers, 1],
    ['catcher cash', (s) => s.catcherSavings, 0],
    ['creature owners', (s) => s.creatureOwners, 0],
    ['creatures held', (s) => s.creatures, 0],
    ['kennels', (s) => s.kennels, 1],
    ['training companies', (s) => s.trainers, 1],
    ['creatures at level 50+', (s) => s.highLevel, 1],
    ['boarded', (s) => s.boarded, 0],
    ['pits', (s) => s.pits, 1],
    ['fight nights', (s) => s.fightNights, 0],
    ['avg crowd', (s) => s.avgCrowd, 1],
    ['coins bet', (s) => s.coinsBet, 0],
    ['pit takings', (s) => s.pitTakings, 0],
    ['pits closed', (s) => s.pitsClosed, 1],
    ['bets placed', (s) => s.bets, 0],
    ['average bet', (s) => (s.bets === 0 ? 0 : s.coinsBet / s.bets), 1],
    ['biggest bet', (s) => s.biggestBet, 0],
    ['ever bet', (s) => s.bettorsSoFar, 0],
    ['never bet', (s) => s.neverBet, 0],
    ['rung 0 fighters', (s) => s.fighterRungs[0], 1],
    ['rung 1 fighters', (s) => s.fighterRungs[1], 1],
    ['rung 2 fighters', (s) => s.fighterRungs[2], 1],
    ['towns missing', (s) => s.townsMissing, 1],
    ['top npc lv', (s) => s.topNpcLevel, 0],
    ['top creature', (s) => s.topCreatureLevel, 0],
    ['shops', (s) => s.shops, 1],
    ['ad campaigns', (s) => s.campaignsRunning, 1],
    ['farms', (s) => s.farms, 1],
    ['gangs', (s) => s.gangs, 1],
    ['money', (s) => s.money, 0],
    ['richest 10%', (s) => s.richestTenthShare * 100, 0],
  ];
  const lines = [
    `World report: ${seeds} ${withStory ? 'worlds with the Tin Street tutorial' : 'fully generated worlds'}${guaranteed ? ', every storefront business kind guaranteed at the start' : ''}, ${years} years each (averages across worlds; "richest 10%" is their share of everyone's savings)`,
    '',
  ];
  // The food chain's links, from the settings (no simulation needed): each link's share of a meal, and what one of its
  // workers brings in a day at the starting price (it must be at least the minimum wage, or the link can't pay).
  {
    const price = FOOD_INDUSTRY.price;
    lines.push('', `Food chain (chainEngine.ts): price ${price} coins, minimum wage ${WORK_RULES.minimumWage}:`);
    lines.push(['link'.padEnd(14), 'share'.padStart(8), 'coins/meal'.padStart(12), 'meals/worker'.padStart(14), 'worker brings in'.padStart(18)].join(''));
    for (const link of FOOD_INDUSTRY.links) {
      const perMeal = (price * link.sharePercent) / 100;
      lines.push([link.kind.padEnd(14), `${link.sharePercent}%`.padStart(8), perMeal.toFixed(2).padStart(12), String(link.itemsPerWorker).padStart(14), (perMeal * link.itemsPerWorker).toFixed(1).padStart(18)].join(''));
    }
  }
  // One row per statistic and one column per year, so it fits on screen and reads down the page.
  const yearHeaders = reports[0].snapshots.map((_, at) => `year ${at}`);
  lines.push(['statistic'.padEnd(26), ...yearHeaders.map((h) => h.padStart(12))].join(''));
  lines.push('-'.repeat(26 + 12 * yearHeaders.length));
  for (const [name, pick, places] of columns) {
    const cells = yearHeaders.map((_, at) => {
      const value = average(pick, at);
      return name === 'richest 10%' ? `${value.toFixed(places)}%` : value.toFixed(places);
    });
    lines.push([name.padEnd(26), ...cells.map((c) => c.padStart(12))].join(''));
  }
  // Businesses opened and closed for good, by kind, in each year (totals across the worlds), and open at the start and the end.
  const kinds = [...new Set(reports.flatMap((r) => r.snapshots.flatMap((s) => [...Object.keys(s.opened), ...Object.keys(s.closed), ...Object.keys(s.businesses)])))].sort();
  const yearTotal = (kind: string, at: number, field: 'opened' | 'closed') =>
    reports.reduce((sum, r) => sum + (r.snapshots[at]?.[field][kind] ?? 0), 0);
  const endTotal = (kind: string) => reports.reduce((sum, r) => sum + (r.snapshots[years]?.businesses[kind] ?? 0), 0);
  const startTotal = (kind: string) => reports.reduce((sum, r) => sum + (r.snapshots[0].businesses[kind] ?? 0), 0);
  const header = ['start', ...Array.from({ length: years }, (_, i) => `opened y${i + 1}`), ...Array.from({ length: years }, (_, i) => `closed y${i + 1}`), 'end'];
  lines.push('', `Businesses by kind (totals across the ${seeds} worlds): open at the start, opened and closed for good in each year, open at the end:`);
  lines.push(['kind', ...header].map((c) => c.padStart(14)).join(''));
  for (const kind of kinds) {
    const cells = [
      startTotal(kind),
      ...Array.from({ length: years }, (_, i) => yearTotal(kind, i + 1, 'opened')),
      ...Array.from({ length: years }, (_, i) => yearTotal(kind, i + 1, 'closed')),
      endTotal(kind),
    ];
    lines.push([kind, ...cells.map(String)].map((c) => c.padStart(14)).join(''));
  }

  // Savings (cash plus bank account), by group: average per person, in each year, pooled across the worlds.
  const groupNames = [...new Set(reports.flatMap((r) => r.snapshots.flatMap((s) => Object.keys(s.savingsBy))))].sort();
  const pooled = (group: string, at: number) => {
    const people = reports.reduce((sum, r) => sum + (r.snapshots[at]?.savingsBy[group]?.people ?? 0), 0);
    const savings = reports.reduce((sum, r) => sum + (r.snapshots[at]?.savingsBy[group]?.savings ?? 0), 0);
    return { people, savings, average: people === 0 ? 0 : savings / people };
  };
  lines.push('', 'Average savings (cash plus bank account) by group, pooled across the worlds. "people" is the average number in each world at the end:');
  lines.push(['group', ...Array.from({ length: years + 1 }, (_, i) => `avg yr ${i}`), 'people'].map((c) => c.padStart(16)).join(''));
  for (const group of groupNames) {
    const cells = Array.from({ length: years + 1 }, (_, i) => Math.round(pooled(group, i).average).toString());
    lines.push([group, ...cells, (pooled(group, years).people / seeds).toFixed(1)].map((c) => c.padStart(16)).join(''));
  }

  // Food supply chain (2026-12-09): per link, the flows during each year, and where each link stood at each year's end.
  // Both are averaged across the worlds.
  const fmt = (n: number) => (Math.abs(n) >= 100 || Number.isInteger(n) ? Math.round(n).toString() : n.toFixed(1));
  const row = (label: string, values: number[]) => [label.padEnd(20), ...values.map((v) => fmt(v).padStart(12))].join('');
  const flowKeys: (keyof LinkFlow)[] = ['unitsOut', 'coinsIn', 'wages', 'rent', 'profit'];
  const snapKeys: (keyof LinkSnapshot)[] = ['businesses', 'staff', 'target', 'wrecked', 'cash', 'profit'];
  const flowAt = (link: (typeof FOOD_LINKS)[number], key: keyof LinkFlow, y: number) => reports.reduce((sum, r) => sum + (r.foodYears[y]?.[link][key] ?? 0), 0) / seeds;
  const snapAt = (link: (typeof FOOD_LINKS)[number], key: keyof LinkSnapshot, at: number) => reports.reduce((sum, r) => sum + (r.foodSnapshots[at]?.[link][key] ?? 0), 0) / seeds;
  const yearHeads = (prefix: string, count: number, start: number) => [prefix.padEnd(20), ...Array.from({ length: count }, (_, i) => `year ${i + start}`.padStart(12))].join('');
  lines.push('', 'FOOD SUPPLY CHAIN. Flows are totals during each year. Snapshots are taken at the end of each year. Both are averages per world.');
  for (const link of FOOD_LINKS) {
    lines.push('', `${link}: flows during each year`, yearHeads('', years, 1));
    for (const key of flowKeys) lines.push(row(key, Array.from({ length: years }, (_, i) => flowAt(link, key, i))));
    if (link === 'shop') {
      // Food eaten per person per day: the shops' units sold, over the year, per person at that year's end.
      lines.push(row('local units/person/day', Array.from({ length: years }, (_, i) => {
        const people = reports.reduce((sum, r) => sum + (r.snapshots[i + 1]?.people ?? 0), 0) / seeds;
        return people === 0 ? 0 : flowAt(link, 'unitsOut', i) / 365 / people;
      })));
    }
    lines.push(`${link}: at each year end`, yearHeads('', years + 1, 0));
    for (const key of snapKeys) lines.push(row(key, Array.from({ length: years + 1 }, (_, i) => snapAt(link, key, i))));
  }

  // The luxury and building chains (2026-12-10, on the chain engine): each link at each year end.
  lines.push('', 'THE OTHER CHAINS, at each year end (averages per world).', yearHeads('till prices', years + 1, 0));
  for (const id of Object.keys(reports[0].chainPrices[0])) lines.push(row(id, Array.from({ length: years + 1 }, (_, i) => reports.reduce((sum, r) => sum + (r.chainPrices[i]?.[id] ?? 0), 0) / seeds)));
  for (const chain of Object.keys(reports[0].chainSnapshots[0])) {
    for (const link of Object.keys(reports[0].chainSnapshots[0][chain])) {
      lines.push('', `${chain} ${link}: at each year end`, yearHeads('', years + 1, 0));
      for (const key of snapKeys) lines.push(row(key, Array.from({ length: years + 1 }, (_, i) => reports.reduce((sum, r) => sum + (r.chainSnapshots[i]?.[chain][link]?.[key] ?? 0), 0) / seeds)));
    }
  }

  // The richest people in each world, at the start of each year: what they hold, and how their money came in since the start.
  const coins = (n: number) => `${Math.round(n)}`;
  lines.push('', 'Richest people in each world, at the start of each year (savings; what they own; income since the start of the run: wages, pit takings, sales, other net):');
  reports.forEach((r, w) => {
    r.snapshots.forEach((s, at) => {
      lines.push(`  world ${w + 1}, year ${at}:`);
      s.ranking.forEach((rich, n) => {
        const own = rich.businesses.length > 0 ? rich.businesses.join(', ') : 'no businesses';
        const buildings = rich.buildings > 0 ? `, ${rich.buildings} building${rich.buildings === 1 ? '' : 's'}` : '';
        const l = rich.ledger ?? { wages: 0, pitTakings: 0, sales: 0, other: 0 };
        lines.push(
          `    ${n + 1}. ${rich.name} (${rich.role}, ${rich.town}): ${coins(rich.savings)} coins; ${own}${buildings}. ` +
            `Income: wages ${coins(l.wages)}, pit takings ${coins(l.pitTakings)}, sales ${coins(l.sales)}, other net ${coins(l.other)}.`,
        );
      });
    });
  });
  const problems = reports.flatMap((r, i) => r.problems.map((p) => `world ${i + 1}, day ${p.day}: ${p.problem}`));
  const msPerDay = reports.reduce((sum, r) => sum + r.msPerDay, 0) / reports.length;
  lines.push('', `Simulating a day takes ${msPerDay.toFixed(3)} ms on average.`);
  lines.push(problems.length === 0 ? 'Health checks: no problems found.' : `Health checks found ${problems.length} problems:`);
  lines.push(...problems.slice(0, 20));
  console.log(lines.join('\n'));
  if (problems.length > 0) throw new Error('The world broke; see the problems above.');
});
