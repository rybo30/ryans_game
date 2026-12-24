/**
 * `npm run gangs`: runs worlds for years and shows the gangs town by town: how many members live by each town's gangs
 * against its workers, what they earn, how they come and go, and how many elections a gang supervised.
 * `WORLD_SEEDS=1 WORLD_YEARS=3 npm run gangs`. To watch several worlds at once, run one process for each, with
 * `WORLD_FIRST_SEED=1`, `WORLD_FIRST_SEED=2` and so on. (See worldReport.run.ts for the whole world's numbers.)
 */
import { it } from 'vitest';
import { checkMoney, checkWorld } from '../simulation/healthChecks';
import { townOfBuilding } from '../simulation/people';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from '../simulation/world';
import { cutOf } from '../simulation/gangSimulation';
import { averageProfit } from '../simulation/workSimulation';
import { TOWNS } from '../world/worldMap';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const seeds = Number(env.WORLD_SEEDS ?? 1);
const firstSeed = Number(env.WORLD_FIRST_SEED ?? 1);
const years = Number(env.WORLD_YEARS ?? 3);
/** How many days apart the snapshots are. */
const every = Number(env.WORLD_EVERY ?? 182);

function townTable(world: WorldState): string {
  const people = Object.values(world.people);
  const lines = ['  town              type      people workers  jobless  gangs members  per 10 workers  businesses  profit a day  average wage'];
  for (const town of world.towns) {
    const here = people.filter((p) => p.townId === town);
    const workers = here.filter((p) => p.role === 'worker').length;
    const members = here.filter((p) => p.role === 'gang-member').length;
    // What a gang here has to live on: the town's businesses and what the ones making money make in a day, all together.
    const local = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === town && !m.wrecked);
    const profit = local.reduce((sum, m) => sum + Math.max(0, averageProfit(m)), 0);
    const wages = local.flatMap((m) => m.workers.map((w) => w.wage));
    const gangs = Object.values(world.gangs).filter((g) => g.homeId && townOfBuilding(g.homeId) === town).length;
    lines.push(
      `  ${town.padEnd(17)} ${TOWNS[town].type.padEnd(9)} ${String(here.length).padStart(6)} ${String(workers).padStart(7)} ` +
        `${String(here.filter((p) => p.role === 'unemployed').length).padStart(8)} ${String(gangs).padStart(6)} ${String(members).padStart(7)} ` +
        `${(workers ? (members / workers) * 10 : 0).toFixed(1).padStart(15)} ${String(local.length).padStart(11)} ${String(profit).padStart(13)} ` +
        `${(wages.length ? wages.reduce((a, b) => a + b, 0) / wages.length : 0).toFixed(1).padStart(13)}`,
    );
  }
  return lines.join('\n');
}

it(`watches the gangs of ${seeds} world(s) for ${years} years`, () => {
  for (let seed = firstSeed; seed < firstSeed + seeds; seed++) {
    let world = createWorldState(seed);
    const counts: Record<string, number> = {};
    const count = (key: string, n = 1) => (counts[key] = (counts[key] ?? 0) + n);
    const problems: string[] = [];
    const wars: string[] = [];
    let samples = 0;
    let townsWithGang = 0;
    for (let day = 1; day <= years * 365; day++) {
      const ended = endDay(world);
      const money = checkMoney(world, ended.world, ended.money);
      if (money) problems.push(`day ${world.day}: ${money}`);
      if (day % 30 === 0) for (const p of checkWorld(ended.world)) problems.push(`day ${world.day}: ${p}`);
      for (const e of ended.events) {
        if (e.type === 'gang-formed' || e.type === 'gang-disbanded' || e.type === 'joined-gang' || e.type === 'kicked-out' || e.type === 'left-gang') count(e.type);
        if (e.type === 'gang-vote') count(e.ownerId === e.previousId ? 'gang votes the boss won' : 'gang votes a challenger won');
        if (e.type === 'gang-war') {
          count(`war ${e.act}${e.act === 'won' ? ` by the ${e.side}ers` : ''}`);
          count('war wrecks', e.wrecked?.length ?? 0);
          wars.push(`  day ${e.day}: ${describeWorldEvent(e, (id) => world.people[id]?.name ?? id)}`);
        }
        if (e.type === 'buyout-offer' && e.accepted) count('wrecks and bargains bought');
        if (e.type === 'smuggling') count(`smuggling runs ${e.outcome}`);
        if (e.type === 'black-market-sales') count('black market coins', e.price * e.quantity);
        if (e.type === 'gang-vote') count('members leaned on', e.leaned.length);
        if (e.type === 'gang-coup') count(e.won ? 'coups won' : 'coups lost');
        if (e.type === 'killed') count(e.overthrown ? 'bosses killed' : 'other killings');
        if (e.type === 'protection') count(e.paid ? 'visit paid' : `visit refused${e.punishment ? `, ${e.punishment}` : ''}`);
        if (e.type === 'protection' && e.paid) count('coins taken', e.demand);
        if (e.type === 'police-visit') count('visit bought off by police');
        if (e.type === 'guard-fight') count(`guard fight won by ${e.winner}`);
        if (e.type === 'council-election' && e.lostFights) count('voters beaten', e.lostFights);
        if (e.type === 'council-election' && e.exposed) count('beaten voters who read the paper', e.exposed);
        if (e.type === 'council-election') count(e.supervisor ? 'elections supervised by a gang' : 'elections without a gang');
      }
      for (const g of Object.values(ended.world.gangs)) {
        count('Cherry-Leaves coins', g.goodsSold?.['cherry-leaves'] ?? 0);
        count('Zoom-Dust coins', g.goodsSold?.['zoom-dust'] ?? 0);
        for (const [id, paid] of Object.entries(g.clients ?? {})) {
          count('smuggler days protected');
          count('protection coins from smugglers', Math.max(0, paid - (world.gangs[g.id]?.clients?.[id] ?? 0)));
        }
      }
      world = ended.world;
      samples++;
      townsWithGang += world.towns.filter((t) => Object.values(world.gangs).some((g) => g.homeId && townOfBuilding(g.homeId) === t)).length;
      if (day % every !== 0 && day !== years * 365) continue;
      const people = Object.values(world.people);
      const workers = people.filter((p) => p.role === 'worker').length;
      const members = people.filter((p) => p.role === 'gang-member').length;
      console.log(
        `\nWorld ${seed}, day ${day}: ${people.length} people, ${workers} workers, ${members} in gangs (${((members / workers) * 10).toFixed(2)} per 10 workers), ` +
          `a gang in ${(townsWithGang / samples).toFixed(1)} of ${world.towns.length} towns on an average day\n${townTable(world)}\n` +
          Object.values(world.gangs)
            .map((g) => `  ${g.name}: ${g.homeId ? townOfBuilding(g.homeId) : '-'}, ${g.memberIds.length} members, mood ${g.leaderMood ?? 0}, ${Object.keys(g.rackets).length} rackets, cut ${cutOf(g).toFixed(0)}%, share ${(g.recentShare ?? 0).toFixed(1)} a day, kitty ${g.bank}`)
            .join('\n') +
          `\n  so far: ${Object.entries(counts).sort().map(([k, n]) => `${k} ${n}`).join(', ')}`,
      );
      samples = 0;
      townsWithGang = 0;
    }
    console.log(wars.length ? `Gang wars:${'\n'}${wars.join('\n')}` : 'No gang wars.');
    console.log(problems.length ? `PROBLEMS: ${problems.slice(0, 20).join('\n')}` : 'No problems found.');
  }
});
