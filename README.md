# ryans_game

An original top-down 2D open-world sandbox RPG with a retro pixel-art feel, built for the browser. See [`docs/GAME_VISION.md`](docs/GAME_VISION.md) for the concept and [`docs/ROADMAP.md`](docs/ROADMAP.md) for current progress.

## Tech stack

- [Phaser 4](https://phaser.io/) — 2D rendering, input, cameras, scenes
- [Vite](https://vite.dev/) — dev server and production build
- [TypeScript](https://www.typescriptlang.org/) — all game code
- [Vitest](https://vitest.dev/) — automated tests (`*.test.ts` files next to the code they test)

## Getting started

Requires [Node.js](https://nodejs.org/) 22.12 or newer and git.

```sh
git clone https://github.com/rybo30/ryans_game.git
cd ryans_game
npm install
npm run dev
```

Then open http://localhost:5173 in your browser. The page reloads automatically when you save a file.

**Controls:** arrow keys or WASD to walk. Face someone and press Space (or E / Enter) to talk and to advance dialogue. Q uses a creature's power. N opens the town news. Esc opens the game menu.

**World time:** while the game is open, one world day passes every 2 minutes and the town carries on without you: Marta runs her shop, the Tin Street Crew comes to collect protection money every few days, Officer Pike sells protection from them (when not being paid by them to look away), Councillor Voss offers to buy the shop whenever things go badly for her, and everyone pays their living costs while a few locals hunt for scarce, badly paid work (Marta hires a helper once business is good). Up the road north, Crestview's shopkeepers and residents (and Councillor Voss, who owns two of its shops) live by the same rules. Everyone the simulation tracks is on the map, going about their day (gang members in black loitering by the shops they squeeze, police in navy on the beat, politicians in grey checking on their shops), and they head home at night. People who go broke may turn to crime: they join a gang for a share of its takings and a free bed, or band together as a new gang that goes after the richest shops nobody is squeezing yet. Crime has costs: honest Officer Hale (Crestview) arrests gang members far more often than bent Officer Pike (Tin Street); the arrested pay a fine or spend days in the cells, and a bad name keeps them from honest work. When a gang collects, it happens on the street: two members walk to the shop and it plays out in speech bubbles, so you can watch (or ignore it; the outcome is the same). Money goes round: people's food money is spent at their town's shops, so a broke town means empty tills. Shops deep in debt close for good, and anyone with enough savings can open a new one in an empty storefront. People come and go with the work: the broke may leave town for good, and newcomers walk in from the road when there are jobs nobody can take (or just looking for a fresh start). Gangs are packs: members live free, but anyone who stops bringing money in is killed, and a gang with nothing left to squeeze falls apart. In development builds (`npm run dev`), press `]` to skip to the end of the current day.

**Saving:** the game saves automatically in your browser and loads when you return. Use the Esc menu to export a backup file, import one, or start a new game. Clearing your browser's site data for localhost erases the save.

**Watching worlds run by themselves:** `npm run world` runs 10 worlds for 5 years each with no game attached, checks every day that nothing is broken (including that all the money adds up), and prints how the worlds change: population, jobs, gangs, homelessness, money and how much of it the richest hold. Change the size with `WORLD_SEEDS=20 WORLD_YEARS=10 npm run world` (in PowerShell: `$env:WORLD_YEARS=10; npm run world`).

**Editing the map:** the world is made of towns typed as plain text in `src/world/towns/` (Tin Street, and Crestview to the north), joined in `src/world/worldMap.ts`. See `docs/EDITING_TOWNS.md` for the characters, the rules, and how to add a town.

**Editing NPCs:** NPCs, including what they say, are defined in `src/npc/npcs.ts`.

**Editing creatures:** creatures are defined in `src/creatures/creatures.ts` and their moves in `src/creatures/moves.ts`. Run `npm test` afterwards; it catches typos such as a move id that doesn't exist. Where wild creatures appear, and how strong they are, is set in `src/world/wildCreatures.ts`. How tough each kind of map tile is, and what it turns into when destroyed, is set in `src/world/destruction.ts`.

**Debugging:** in development, the Phaser game is available as `game` in the browser console.

## Scripts

| Command             | What it does                                         |
| ------------------- | ---------------------------------------------------- |
| `npm run dev`       | Start the local development server                   |
| `npm run typecheck` | Check the TypeScript code for type errors            |
| `npm test`          | Run the automated tests once                         |
| `npm run test:watch`| Re-run tests automatically as files change           |
| `npm run build`     | Type-check, then build the production site to `dist/` |
| `npm run preview`   | Serve the production build locally                   |

## Project layout

```text
index.html             Page that hosts the game canvas
src/main.ts            Phaser game configuration and startup
src/scenes/            Game scenes (Boot -> World, with a UI overlay)
src/entities/          Phaser sprites: the player and NPCs
src/npc/               NPC definitions, state, and dialogue rules (no Phaser)
src/creatures/         Creatures, moves, type matchups, damage rules (no Phaser)
src/battle/            Battle rules: turns, wild moves, battle text (no Phaser)
src/dialogue/          Conversation flow (no Phaser)
src/player/            Player state such as the creature party (no Phaser)
src/save/              Save format, validation, storage, and backups
src/input/             Input handling (no Phaser)
src/world/             Map data, tiles, directions, interaction geometry (no Phaser)
docs/                  Design and architecture documents
```

New folders are added only when the code needs them.
