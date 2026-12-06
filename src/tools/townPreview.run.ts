/**
 * `npm run towns`: builds towns with the town builder and prints them as
 * map text, so you can see what the generator makes. One of each type by
 * default; choose with `TOWN_TYPE=urban` and `TOWN_SEED=12` (in PowerShell:
 * `$env:TOWN_TYPE='urban'; npm run towns`).
 *
 * It runs through Vitest (see vitest.world.config.ts), like `npm run world`.
 */
import { it } from 'vitest';
import { findBuildings } from '../world/buildings';
import { buildTown } from '../world/townBuilder';
import type { TownType } from '../world/townTypes';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const types = (env.TOWN_TYPE ? [env.TOWN_TYPE] : ['rural', 'suburban', 'urban']) as TownType[];
const seed = Number(env.TOWN_SEED ?? 1);

it('prints towns', () => {
  for (const type of types) {
    const town = buildTown(seed, type);
    const buildings = findBuildings(town.rows);
    const shops = buildings.filter((b) => b.kind === 'storefront').length;
    const farms = buildings.filter((b) => b.kind === 'farm').length;
    const warehouses = buildings.filter((b) => b.kind === 'warehouse').length;
    const depots = buildings.filter((b) => b.kind === 'depot').length;
    const municipal = buildings.filter((b) => b.kind === 'municipal').length;
    const fields = town.rows.join('').split('f').length - 1;
    const percent = Math.round((fields * 100) / (town.rows.length * town.rows[0].length));
    console.log(
      `\n${town.name} (${type}, seed ${seed}): ${town.rows[0].length} x ${town.rows.length} tiles, ` +
        `${buildings.length} buildings (${buildings.length - shops - farms - warehouses - depots - municipal} homes, ${shops} storefronts, ${farms} farms, ${warehouses} warehouses, ${depots} depots, ${municipal} municipal),${percent}% farmland\n`,
    );
    console.log(town.rows.join('\n'));
  }
});
