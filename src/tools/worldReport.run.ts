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
import { createWorldState } from '../simulation/world';
import { runWorld, type WorldSnapshot } from '../simulation/worldRunner';

/** Settings from the environment (Node's `process.env`; this file only ever runs under Node). */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const seeds = Number(env.WORLD_SEEDS ?? 10);
const years = Number(env.WORLD_YEARS ?? 5);
/** `WORLD_STORY=none` runs fully generated worlds, without the Tin Street tutorial's cast. */
const withStory = env.WORLD_STORY !== 'none';

it(`runs ${seeds} worlds for ${years} years`, () => {
  const reports = Array.from({ length: seeds }, (_, i) =>
    runWorld(createWorldState(i + 1, withStory ? {} : { story: null }), years * 365),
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
    ['ind. drivers', (s) => s.industryDrivers, 0],
    ['builder firms', (s) => s.builderFirms, 1],
    ['builders', (s) => s.builders, 1],
    ['built', (s) => s.built, 1],
    ['sites', (s) => s.sites, 1],
    ['luxuries sold', (s) => s.luxurySold, 0],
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
    ['pet owners', (s) => s.petOwners, 0],
    ['pets', (s) => s.pets, 0],
    ['kennels', (s) => s.kennels, 1],
    ['boarded', (s) => s.boarded, 0],
    ['pits', (s) => s.pits, 1],
    ['fight nights', (s) => s.fightNights, 0],
    ['avg crowd', (s) => s.avgCrowd, 1],
    ['coins bet', (s) => s.coinsBet, 0],
    ['pit takings', (s) => s.pitTakings, 0],
    ['pits closed', (s) => s.pitsClosed, 1],
    ['towns missing', (s) => s.townsMissing, 1],
    ['top pet lv', (s) => s.topPetLevel, 0],
    ['shops', (s) => s.shops, 1],
    ['ad campaigns', (s) => s.campaignsRunning, 1],
    ['farms', (s) => s.farms, 1],
    ['gangs', (s) => s.gangs, 1],
    ['money', (s) => s.money, 0],
    ['richest 10%', (s) => s.richestTenthShare * 100, 0],
  ];
  const lines = [
    `World report: ${seeds} ${withStory ? 'worlds with the Tin Street tutorial' : 'fully generated worlds'}, ${years} years each (averages across worlds; "richest 10%" is their share of everyone's savings)`,
    '',
    ['year', ...columns.map(([name]) => name)].map((c) => c.padStart(13)).join(''),
  ];
  for (let at = 0; at < reports[0].snapshots.length; at++) {
    const year = String(at);
    const cells = columns.map(([name, pick, places]) => {
      const value = average(pick, at);
      return name === 'richest 10%' ? `${value.toFixed(places)}%` : value.toFixed(places);
    });
    lines.push([year, ...cells].map((c) => c.padStart(13)).join(''));
  }
  // Businesses opened, by kind, in each year (totals across the worlds).
  const openedKinds = [...new Set(reports.flatMap((r) => r.snapshots.flatMap((s) => Object.keys(s.opened))))].sort();
  lines.push('', `Businesses opened in each year (total across the ${seeds} worlds):`);
  lines.push(['kind', ...Array.from({ length: years }, (_, i) => `year ${i + 1}`)].map((c) => c.padStart(13)).join(''));
  for (const kind of openedKinds) {
    const cells = Array.from({ length: years }, (_, i) => reports.reduce((sum, r) => sum + (r.snapshots[i + 1]?.opened[kind] ?? 0), 0));
    lines.push([kind, ...cells.map(String)].map((c) => c.padStart(13)).join(''));
  }
  const problems = reports.flatMap((r, i) => r.problems.map((p) => `world ${i + 1}, day ${p.day}: ${p.problem}`));
  const msPerDay = reports.reduce((sum, r) => sum + r.msPerDay, 0) / reports.length;
  lines.push('', `Simulating a day takes ${msPerDay.toFixed(3)} ms on average.`);
  lines.push(problems.length === 0 ? 'Health checks: no problems found.' : `Health checks found ${problems.length} problems:`);
  lines.push(...problems.slice(0, 20));
  console.log(lines.join('\n'));
  if (problems.length > 0) throw new Error('The world broke; see the problems above.');
});
