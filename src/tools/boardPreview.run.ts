/**
 * `npm run board`: plans and builds a world board and prints a sketch of it
 * (R farm town, S suburb, U city, with - and | for roads) and its towns.
 * Choose the size and seed with `BOARD_ACROSS=2 BOARD_DOWN=2 BOARD_SEED=5`
 * (in PowerShell: `$env:BOARD_ACROSS=2; npm run board`).
 *
 * It runs through Vitest (see vitest.world.config.ts), like `npm run world`.
 */
import { it } from 'vitest';
import { findBuildings } from '../world/buildings';
import { CRESTVIEW } from '../world/towns/crestview';
import { TIN_STREET } from '../world/towns/tinStreet';
import { buildBoard, sketchBoard } from '../world/worldBoard';
import { composeWorld } from '../world/worldMap';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const across = Number(env.BOARD_ACROSS ?? 1);
const down = Number(env.BOARD_DOWN ?? 1);
const seed = Number(env.BOARD_SEED ?? 1);

it('prints a board', () => {
  const started = performance.now();
  const board = buildBoard(seed, { counties: { across, down }, fixed: { '0,1': CRESTVIEW, '0,2': TIN_STREET } });
  const world = composeWorld(board.pieces, board.roadTiles);
  const ms = Math.round(performance.now() - started);
  const towns = Object.entries(board.towns);
  const buildings = towns.reduce((n, [, t]) => n + findBuildings(t.rows).length, 0);
  console.log(`\nBoard seed ${seed}: ${across} x ${down} counties, ${towns.length} towns, ${buildings} buildings, ${world[0].length} x ${world.length} tiles (built in ${ms} ms)\n`);
  console.log(sketchBoard(board.plan).map((l) => '  ' + l).join('\n'));
  console.log('');
  for (const [at, town] of towns) {
    console.log(`  ${at.padEnd(6)} ${town.name.padEnd(16)} ${town.type.padEnd(9)} ${String(findBuildings(town.rows).length).padStart(4)} buildings   roads: ${town.gates.map((g) => g.side).join(', ')}`);
  }
});
