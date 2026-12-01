# Technical Architecture

## Architectural goal

Build a browser-playable 2D game with a clean separation between presentation, game rules, world simulation, persistence, and (later) multiplayer networking.

The architecture should support gradual growth. Do not build a distributed production platform before there is a playable prototype.

## Initial technology direction

Proposed starting stack:
- **TypeScript** for shared game and application code.
- **Phaser** for 2D rendering, input, cameras, tile maps, and game scenes.
- **Vite** for the browser development server and frontend build.
- **Tiled** as a possible map editor when hand-authored tile maps become useful.
- **Node.js** for a future dedicated multiplayer server.
- **SQLite** as a possible initial persistence option, with a later path to PostgreSQL if scale or hosting needs justify it.

These are recommendations to validate, not irreversible decisions. Confirm current package compatibility and choose versions when initializing the project. Avoid adding multiplayer frameworks until there is a concrete networking milestone.

## Separation of responsibilities

### Client
The browser client handles:
- Rendering the world and interface.
- Keyboard/controller input.
- Animations, camera, audio, and visual effects.
- Sending player commands to the local simulation or multiplayer server.
- Displaying state received from the simulation.

The client should not own authoritative shared-world decisions in multiplayer.

### Shared game logic
Shared modules should contain reusable rules such as:
- Entity and world-state types.
- Movement and collision rules where appropriate.
- Creature stats and abilities.
- Combat calculations.
- NPC decision logic.
- Economy and faction rules.
- Simulation time and event definitions.

Keep this logic independent of Phaser wherever practical. That makes it easier to test and reuse in both local single-player and server environments.

### Local single-player runtime
A browser cannot directly launch a Node.js server process on the player's computer. For browser-only single-player, run the game simulation in the browser using the shared game logic and save world data locally, likely with IndexedDB.

This avoids requiring players to install a separate server just to play alone.

### Multiplayer server (later)
Multiplayer requires a server process that:
- Owns and validates shared world state.
- Receives player commands.
- Runs authoritative simulation and important game rules.
- Synchronizes updates to connected clients.
- Saves persistent world data.

A Node.js server using WebSockets is a reasonable direction. A framework such as Colyseus can be evaluated when multiplayer is actually being built; it is not required for the first prototype.

## Suggested repository layout

The exact layout should be kept small at first. A possible future monorepo layout:

```text
ryans_game/
  CLAUDE.md
  docs/
  client/
    src/
      game/
      scenes/
      ui/
      assets/
  server/
    src/
  shared/
    src/
      world/
      entities/
      creatures/
      simulation/
      combat/
  database/
  tools/
```

Do not create empty folders or placeholder abstractions merely to match this diagram. Introduce folders as code requires them.

## Persistence and world ownership

Long-term goals:
- Save a private single-player world locally.
- Persist multiplayer worlds on their host server.
- Support world export, backup, and restore.
- Keep world data distinct from the rendering client.
- Make it possible to move a private world to a hosted server later.

The exact save format and migration strategy should be designed when the first persistent world state exists. Avoid premature database complexity.

## Testing and reliability

Use automated tests for important rules that can be tested without rendering:
- Creature calculations.
- Combat outcomes.
- NPC decisions.
- Economy changes.
- Simulation tick behavior.
- Save/load behavior.

Use deterministic seeds for simulation tests. Add browser-level or manual playtesting for movement, collisions, camera, and user interaction.

## Architecture rules

- Keep rendering separate from domain rules.
- Keep shared logic free of browser-only or server-only dependencies where possible.
- Avoid putting all game behavior into one scene or one giant simulation function.
- Prefer small modules with clear inputs and outputs.
- Do not add a database, networking layer, or complex entity framework until a milestone needs it.
- Document meaningful architectural decisions and the reason behind them.

## Decisions log

- **2026-11-29 — Initial stack (Phase 0).** Phaser 4.2.1, Vite 8.4.0, TypeScript 7.0.2, pinned to exact versions. Phaser 4 was chosen over Phaser 3 because it is the current stable major line and its core scene/input/camera API matches what this project needs. The project starts as a single package at the repository root (`src/`); it will be split into `client/`, `shared/`, and `server/` when simulation or multiplayer code needs that separation. The game renders at a 640×360 internal resolution with `pixelArt` enabled and scales to fit the window.
- **2026-11-29 — Test runner.** Vitest 5.1.2, chosen because it reuses the existing Vite setup with no extra configuration. Tests live beside the code as `*.test.ts` and cover logic that does not need Phaser (input resolution, map parsing, map data integrity). Movement, collision, and camera behaviour were verified in Phase 1 by driving a headless browser; that check is not yet automated in the repository.
- **2026-11-29 — NPCs and dialogue (Phase 2).** An NPC is split into a plain-data `NpcDefinition` (identity, home tile, appearance colours, dialogue) plus a small `NpcState` (currently just `timesTalkedTo`), both in `src/npc/` with no Phaser dependency, so the future world simulation can own and change them. `NpcSprite` is only the on-screen representation. State updates are pure functions that return new state, which keeps them easy to test and later to save. The world scene owns game flow (what the player is talking to) and tells the UI scene what to display; the UI scene holds no game state. Characters are depth-sorted by y position so whoever is lower on screen draws in front.

- **2026-11-29 — Creature data model (Phase 3).** Creature and move data lives in `src/creatures/` with no Phaser dependency. `CreatureSpecies` (in `creatures.ts`) describes a kind of creature; `Creature` (in `creature.ts`) is one individual with `level`, `attack`, and current `health`. Level doubles as max health. A move's damage is `ceil(attack × damage% × type effectiveness%)`; all percentages are stored as whole numbers so the rounding is exact. Water beats Fire, Fire beats Earth, Earth beats Water (×2, or ×½ in reverse); Air is neutral for now. Hit rolls take an injected `random()` function so tests and the future seeded simulation control outcomes. The TypeScript files are the source of truth for creature data (the original spreadsheet has been retired).

- **2026-11-29 — Starter choice and party (Phase 3).** A `Conversation` can now end with a list of `ChoiceOption`s; while its last line shows, up/down moves the highlight and Space confirms. An NPC can carry an optional `starterOffer`, which `conversationFor()` appends to their usual lines while the player has no starter. The player's non-positional state (`PlayerState`, currently just `party`) lives in `src/player/` with no Phaser dependency and is updated by pure functions such as `chooseStarter()`. The world scene owns the `PlayerState` and pushes a display-ready summary to the UI scene's party panel.

- **2026-11-29 — Wild creatures and battles (Phase 3).** Battle rules are pure functions in `src/battle/battle.ts`: `takeTurn()` applies the player's move, then a random wild move, and returns the new `BattleState` plus a list of `BattleEvent`s that `describeEvent()` turns into text. The player always acts first; running always succeeds. `BattleScene` is a separate full-screen Phaser scene: the world scene pauses itself, launches the battle with the lead creature, a fresh wild creature, and an `onEnd` callback, then applies the result and resumes. Wild spawn points are plain data in `src/world/wildCreatures.ts` (tile, possible species, level, attack, respawn delay). A battle starts only when the player walks into a wild creature, with a short cooldown afterwards timed on the game-loop clock (a paused scene's own clock stops). Damage persists after battle; NPCs with `healLines` heal the party. Creature placeholder textures are drawn in code (`entities/creatureArt.ts`); species without a custom drawing get a blob in their type's colour.

- **2026-11-29 — Recruiting with food (Phase 3).** Instead of capture devices, the player offers food scraps during a battle (`offerFood()` in `battle.ts`). The chance a wild creature eats is in `creatures/recruit.ts`: 100% below 3 health, otherwise rising from 10% at full health toward 90% as health drops. Offering food uses the turn; a refusal lets the wild creature attack. An eaten offer ends the battle with outcome `recruited`, and the creature joins the end of the party as it is (current health included). The party holds up to 6 (`MAX_PARTY_SIZE`); the first creature that isn't knocked out fights. Food is unlimited for now.

- **2026-11-29 — Destruction outside battle (Phase 3).** Pressing Q opens a menu of party creatures that have a move with `usableOutsideBattle` and aren't knocked out. The chosen creature's power is a pure function, `blast()` in `src/world/destruction.ts`: every tile within a circle of radius = creature level (in tiles) around the player is destroyed if its toughness (`TILE_TOUGHNESS`: grass/flowers 1, trees 2, roads 3, walls 5) is at most the creature's attack. Destroyed tiles become `SCORCHED` (ground, roads, trees) or `RUBBLE` (walls), both walkable; water can't be destroyed. People and creatures aren't harmed. The world scene keeps the tile grid as the source of truth (ready to be saved in Phase 4) and mirrors changes into the Phaser tilemap layer with `putTileAt`, which also updates collision. Using a power is free for now; costs, per-element effects (e.g. water flooding), and reactions from NPCs are left for later.

- **2026-11-29 — Saving and loading (Phase 4).** `src/save/` holds the save system. `SaveData` (in `saveData.ts`) is versioned plain JSON: `mapId`, the map as text rows (same characters as `testMap.ts`, via `toAsciiMap`), the player's pixel position and facing, `PlayerState`, and each NPC's `NpcState` by id. Wild creatures are not saved; they respawn. `parseSave()` never throws: it runs any needed migrations (`MIGRATIONS`, keyed by the version they upgrade from; bump `SAVE_VERSION` when the shape changes) and then validates every field, including that creature species still exist and health is within range. `storage.ts` reads and writes `localStorage` through a small `KeyValueStore` interface (faked in tests); a save that fails to load is moved to `ryans-game/broken-save` rather than deleted, and the game starts fresh with a notice. The world scene autosaves after conversations, battles, and powers, every 5 seconds, and on `visibilitychange`/`pagehide`. If the map's size or id no longer matches the code (e.g. after editing `testMap.ts`), the saved tiles are ignored but the rest of the save is kept; a saved position on a now-solid tile falls back to the spawn point. `backup.ts` handles exporting a `.json` file and importing one (Esc menu); importing and starting a new game both reload the page, with autosave disabled so the old game isn't written back on the way out.

- **2026-11-30 — First world simulation (Phase 5).** `src/simulation/` holds the world simulation, with no Phaser dependency. `WorldState` (in `world.ts`) is plain data: `day`, `msIntoDay`, `rngSeed`, `shops`, and `events`. `advanceTime(world, ms)` is the only clock input; every `DAY_LENGTH_MS` (2 real minutes) it calls `endDay()`, which runs each shop in sorted id order. Time passes only while the world scene runs (not in battles, not while the tab is hidden); there is no offline catch-up yet. Randomness comes from `SeededRandom` (mulberry32, in `random.ts`); a fresh generator is built from `rngSeed` at the start of each day and its final seed is stored back, so a save and reload continues the exact same sequence. Shop rules are in `shop.ts`: customers depend on price (`10 × (5 / price)²`, times a random 0.6–1.4 for the day), rent is 17 a day, and afterwards `scoreShopActions()` gives each option (restock, lower price, raise price, carry on) a weight from the shop's situation, which `pickWeighted()` chooses between. A supplier allows small orders on credit down to −60 coins, so a shop with empty shelves can recover; past that limit it cannot (an open design question). Events are stored as facts (sold, action, money…), not text; `describeWorldEvent()` writes the sentence, so wording can change without a save migration. Only the last 50 events are kept. The save format is now v2 (adds `world`); v1 saves migrate with a fresh world on day 1. NPCs can have `newsLines` keyed by their latest news (`newsKindFor()`), said after the usual lines once the player has met them. A dev-only `]` key skips to the end of the day. *(The shop rules were replaced by the food market simulation the same day; see the next entry.)*

- **2026-11-30 — Food market simulation and bank accounts.** `shop.ts` became `src/simulation/foodMarketSimulation.ts`. All markets share one rules table, `FOOD_MARKET_RULES`, and every cost is worked out from a market's `basePrice` (the usual price of its average product): rent is 200% of it per day, the supplier charges 25% per item, prices stay between 50% and 200%, and the credit limit and cash reserve are measured in days of rent. A new market only needs a base price to fit in. Marta's base price is 8 coins (so rent 16, supplier cost 2; three sales cover the rent), chosen so the supplier cost is a whole number of coins. The supplier cost is fixed from the base price, so when the owner changes the price the margin changes. A market's money is its till (`cash`), kept apart from the owner's personal money: `WorldState.people` holds each NPC's simulation state, currently a `bank` balance. At the end of each day, `settleWithOwner()` banks any cash above the working reserve (a full restock plus 2 days' rent) as the owner's profit, or takes money out of savings to cover a till in debt. `world.ts` is the coordinator (clock, seed, people, events) that runs each system once a day; later systems (gang, police, politics) will be added beside the food market rather than inside it. Events are now `market-day` and record the money banked, the till's cash, and the owner's balance. Save format v3; v2 saves keep their day and seed but start the market fresh under the new rules.

- **2026-11-30 — Fixed rent and the gang (Phase 6, step 1).** Each market now stores its `rent`, set once from its base price when the market is created; `dailyRent()` reads it, so price changes and later edits to `FOOD_MARKET_RULES` never change an existing market's rent. Markets can be `wrecked`: a wrecked market sells nothing but still pays rent, and its owner's only options are `repair` (costs 10 days of rent, paid from the till with savings covering the shortfall) or waiting. The gang lives in `src/simulation/gangSimulation.ts`, beside the food market rather than inside it, with its own rules table `GANG_RULES`. A `GangState` has a bank and a `RacketState` per target market (current demand, next collection day, refusals in a row, times punished, and `incomeSeen`). Each day `world.ts` lets every gang watch each market's profit (sales − supplier cost − rent) and, every 3 days, `collect()` runs two decisions with the same scored-and-weighted approach as the market: the owner pays or refuses (judging the demand as a share of `incomeSeen`, with fear from past punishments raising the willingness to pay but never enough to pay far beyond their profit), then the gang raises, keeps or lowers the demand, or punishes (half the stock, then all of it, then the building). Payments come from the owner's savings first, then the till; the gang never takes from a bank account. The racket's own `incomeSeen` is used instead of reading back the event history, because that history is trimmed and meant for display. A `ProtectionEvent` records each visit; NPC news kinds grew to cover gang visits and closures. Save format v4: v3 saves gain each market's rent, unwrecked buildings, and the Tin Street Crew (first visit 3 days after loading); news saved before v4 is dropped.

- **2026-11-30 — The police officer (Phase 6, step 2).** `src/simulation/policeSimulation.ts` holds an `OfficerState` (bank, and a `BeatState` per market: fee, the owner's `trust` from 0 to 1, and an optional `Bribe`) with its own rules table, `POLICE_RULES`. A collection day is now coordinated by `runCollection()` in `world.ts`. Before an officer is involved, the gang collects as before, then the officer offers protection. After that the owner makes a three-way choice (`scoreOwnerChoice()`): pay the gang, pay the officer, or refuse. The officer's fee is scored exactly like a gang demand, then multiplied by trust and a preference for the law. A paid, unbribed officer turns the gang away (`turnAway()` books its next visit without changing strikes); the gang may then offer a bribe (25% more than the owner pays), which the officer accepts with a chance that grows with how much it beats the fee. A bribed officer, next time the owner pays, takes the gang's money as well and the gang collects as usual, and the owner loses trust. Not paying the officer ends any bribe (there's no protection to buy off) and slowly restores trust. To allow this, `collect()` takes an optional owner decision made by the caller; paying from savings-then-till became `payFromOwner()`, and picking an option by its scores became `pickByScore()` in `random.ts`. The bribe has a generic `payerId` so a politician can later be the one paying. NPC dialogue now uses the most notable news from the NPC's latest day (`mostNotableNews()`), so a betrayal isn't hidden behind the gang visit that followed it. Save format v5: v4 saves gain Officer Pike with no beats, who steps in after the gang's next visit.

- **2026-11-30 — The politician's buyout (Phase 6, step 3, first part).** `src/simulation/politicsSimulation.ts` holds a `PoliticianState` (name, and an `OfferHistory` per market: last offer day and refusals) with its own rules table, `POLITICS_RULES`. It takes the owner's situation as plain numbers (`OwnerSituation`: money, stuck with a wrecked building, in debt, times punished, trust in police), so it doesn't depend on the gang or police modules. After collections, `endDay()` finds each market's worst `BadNews` today (`worstNewsToday()`: wrecked > betrayed > robbed > in debt) and `runBuyoutOffer()` lets each politician make an offer, if a week has passed since his last one and he can afford it. The price is `offerPrice()`: a share of `businessValue()` (50 days of rent), rising with refusals, less repair costs. The owner's choice is `scoreSellOffer()`: sell = `desperation()` × (price ÷ (price + their money)), keep = a fixed `attachment` of 6 (tuned so about 29% of 200-day worlds end in a sale, rarely in the first weeks). A `BuyoutOfferEvent` records each offer. On a sale the market's `ownerId` becomes the politician's, he takes on the business as it stands (stock, till and debt), the seller is paid and marked `homeless`, and the gang's strikes and fear (`newOwner()`) and the officer's trust (`newOwnerOnBeat()`) reset for the new owner; any bribe stays, since it's a deal between the gang and the officer. A politician's personal money lives in `WorldState.people`, like any market owner's, so the market, gang and police code works with him as owner unchanged (officers and gangs still keep their own `bank`). `PersonState` gained `homeless`. NPCs can have `dialogue.homeless`, a single set of lines used instead of `returning` once the simulation says they've lost their home (one set rather than a sequence, since players will usually have talked to them many times before), and the dialogue subtitle becomes "Formerly …". News names politicians by their title (the world scene falls back to `world.politicians` for names not in `NPCS`). Save format v6: v5 saves gain Councillor Voss with his starting savings, and everyone starts with a home.

- **2026-11-30 — One kind of person (Phase 6, careers step 1).** `src/simulation/people.ts` defines `PersonState` (name, `Role`, bank, homeless) for everyone the simulation tracks, with the starting cast created from data (`createStartingPeople()`) so the map can later decide who exists. A role is a career (`unemployed`, `shop-owner`, `gang-member`, `officer`, `politician`); owning a business is separate (`market.ownerId`). Organisations keep only their own arrangements, keyed by person id: `OfficerState` lost its `name` and `bank` (an officer's money is now in `people`, and `runCollection()` passes the officer's bank and news name in and out), `PoliticianState` lost its `name`, and `GangState` gained `memberIds` (a gang's `bank` stays: it's the gang's pooled money, apart from its members'). News names come from `knownAs()`: title and surname for officers and politicians, first name for everyone else, following their current role. `personOf()` throws on an unknown id, and loading a save checks that every market owner, gang member, officer and politician is one of `people`. After a sale, a seller with no other business becomes `unemployed`. The refactor was checked to be behaviour-identical: a fingerprint of 60 seeds × 200 days (every event, final balances and markets) matched before and after. Save format v7: v6 saves gain names and roles (from the starting cast, or the old stored names), Pike's money moves from his officer record to his person, and the Tin Street Crew gains its members.
- **2026-11-30 — Living costs and legit jobs (Phase 6, careers step 2).** `src/simulation/workSimulation.ts` holds `WORK_RULES` and pure functions for living costs, hiring, firing and a new owner's staff review. Following the user's direction, hiring and firing are simple threshold rules, not weighted choices: hire after a week of good profit, let go after a losing streak with little money left. Employment lives on the business (`FoodMarketState.workers`, plus `profitHistory`, the last 7 days of profit), and the person's role becomes `worker` (a new `Role`). Workers bring in more customers through `expectedCustomers()`. Each day `endDay()` pays wages from the till before the owner's decision, records the day's profit (now after wages, which is also what the gang sees), runs `runStaffing()`, reviews staff after a sale, and charges everyone's living costs last. New `JobEvent` (`hired`, `fired`, `fired-by-new-owner`, `pay-cut`), and `MarketDayEvent.wages`. Three job-seekers join the starting cast (`JOB_SEEKERS`). Save format v8: markets gain empty `workers` and `profitHistory`, the job-seekers arrive, and old market news gets `wages: 0`. Loading checks that every worker is a person, is paid at least the minimum wage, and that no more than 7 days of profit are stored.
- **2026-11-30 — Buildings found in the map text (expanding the map, step 1).** The user chose to keep editing towns as text, so the map text stays the single source of truth instead of a separate list of buildings. `src/world/buildings.ts` finds each building as a 4-connected block of `#` plus one door letter (`s` storefront, `h` home; `DOOR_CHARS`), with clear errors for no door, two doors, or a door outside a wall. `parseAsciiMap()` reads door letters as path, so saves (written by `toAsciiMap()`) store plain `=`, and buildings always come from the authored map, not the save. `TOWN_RULES.buildingsPerStorefront` (4) and `hasEnoughStorefronts()` enforce the storefront rule, checked by tests. Building ids come from the door position for now; the link from businesses to buildings comes with "people from buildings".
- **2026-11-30 — One continuous world of towns (expanding the map, step 2).** The user chose one continuous world over separate areas. Each town is a `Town` (id, name, text rows) in `src/world/towns/`; `src/world/worldMap.ts` places towns and road pieces (`WORLD_LAYOUT`) and `composeWorld()` stitches them into one text map, filling gaps with forest and throwing on overlaps. Everything placed in a town (NPC homes, wild spawns, the player spawn) uses town-relative positions through `inTown()`, so a town can be moved as a whole. One Phaser tilemap covers the whole world (58×82 tiles for now), and the camera follows the player within it. The save's `mapId` became `world`; a save made on a different map or size uses the new map, and the player starts at the spawn instead of an old position that would now be somewhere else. Tests check every door in every town can be reached on foot from the spawn. `testMap.ts` was replaced by the town files.
- **2026-11-30 — People from buildings, and townsfolk on the map (expanding the map, step 3).** `WORLD_BUILDINGS` (worldMap.ts) lists every building with world-stable ids (`tin-street/building-26-8`). `PersonState.homeId` (a building, or null exactly when `homeless`) and `FoodMarketState.buildingId` (a storefront, one market each) tie the simulation to the map. Tin Street's cast stays hand-written; `src/simulation/population.ts` generates the other towns (`TOWN_PROFILES`, only Crestview so far) from the world seed with its own random stream, so town generation doesn't shift the simulation's rolls: each home gets 1–2 residents, each storefront a shop whose owner lives above it (Voss owns `VOSS_SHOPS`), and some shops start with a worker. A seller loses their home only if they lived above the shop. `MAX_EVENTS` rose to 200 for seven shops, and `isNewsworthy()` keeps shops' ordinary days out of the news panel. On the rendering side, `src/npc/townsfolk.ts` (pure) turns everyone without a hand-written NPC into an `NpcDefinition`: outfit by role (`UNIFORMS`) with skin, hair and everyday colours hashed from the id, a standing spot found by searching outward from the door of the building they spend the day at (off paths, not in front of doors, not on taken tiles), role-based lines, and generic shop-owner news lines. `ensureCharacterTextures()` (entities/character.ts) draws textures on demand, for the player, hand-written NPCs at boot, and townsfolk when the world loads. Townsfolk are placed when the scene starts, so role changes show after a reload until daily life lands. Save format v9: people gain homes (the cast's from `HOMES`, null if homeless), Marta's shop its building, and Crestview is generated from the save's seed.
- **2026-11-30 — Daily life (expanding the map, step 4).** Movement within a day is presentation, not simulation: it isn't saved and doesn't affect outcomes, so it uses `Math.random` and can't make two players' worlds differ. `src/npc/dailyLife.ts` (pure) splits the day into parts (`DAY_PARTS`, by `msIntoDay`), decides each person's next stop from their live simulation state (`nextStop()`: role, shop, workplace, gang rackets, officer beats, owned shops, home), and finds routes (`findPath()`, breadth-first over walkable tiles). `src/scenes/DailyLife.ts` runs it each frame: walk, stay a while, decide again, with a new part of the day forcing a fresh decision. `NpcSprite` gained walking (moving its immovable body with `body.reset()`), facing the way it walks, and going indoors (hidden, body disabled). Townsfolk wait while the player stands on their next tile and freeze while talking. Hand-written NPCs aren't moved.
- **2026-11-30 — Turning to crime and gangs forming (closing the cycle, step 1).** `PersonState.traits` (ambition, ruthlessness, nerve; fixed) and `GangState.homeId` (the gang house). `src/simulation/careerSimulation.ts` holds `CAREER_RULES` and pure rules (struggling, the weighted choice, `willTakeOn`, `joinGang`, `formGang`, `richestUnclaimedShop`, `claimShop`, `shareTakings`). `endDay()` runs `runCareers()` after buyouts and before living costs: share-out, decisions, joining by town (local first; else gather same-boat neighbours via `leansToCrime()`; else, if homeless, any gang), forming, then claiming shops up to one per 3 members. Gang members living in their gang's house skip living costs. New events: `joined-gang` and `gang-formed` (about a person, so `marketId: null`) and `shop-claimed`. The town scene redresses townsfolk whose role changed when a day ends (`redrawCharacterTextures()`). Save format v10: the cast gets its written traits, others traits hashed from their id (stable), and the Tin Street Crew its house.
- **2026-11-30 — Consequences: reputation and arrests (closing the cycle, step 2).** `PersonState.notoriety` and `jailedUntil`. `src/simulation/justiceSimulation.ts` holds `JUSTICE_RULES` and the pure rules (`arrestChance`, `sentence`, `addNotoriety`, `fadeNotoriety`, `isHireable`). In `endDay()`, an `investigate()` pass follows the gangs' collections for every protection event with a punishment; releases happen before careers; the jailed skip living costs; notoriety fades last. `officerFor()` picks an officer by existing beat, then by town (officers police where they live), so a second officer doesn't take over Tin Street. `scoreBribe()` now takes the officer's ruthlessness. `runStaffing()` only hires `isHireable` people. New events: `investigation` (arrest, paid to look away, or no arrest) and `released`. The scene hides the jailed (`DailyLife` treats them as indoors) until release. Officer June Hale joins the cast (honest, Crestview). Save format v11: notoriety (gang members start known), nobody jailed, and Hale added if missing.
- **2026-11-30 — Visible gang visits (closing the cycle, step 3).** Rather than splitting the simulation into steps that run during the day, the scene previews the day: `endDay()` is a pure function of the world, and nothing the player does changes the world mid-day, so `endDay(world).events` at the start of a day equals the events the day will end with. (If the player ever affects the simulation mid-day, the preview must be recomputed after each such change.) `src/npc/gangVisits.ts` (pure) turns those events into a `VisitScript` per visited shop: start time, who comes (two members, plus anyone arrested), the officer, lines in order, and effects. `src/scenes/GangVisits.ts` stages them: gather at spots by the door (hand-written NPCs speak but don't walk), play `SpeechBubble`s, apply effects near the player (shake for a wrecking, red flash for a robbery), then release everyone except the arrested member, who stays hidden until the cells take them at the day's end. NPCs in a visit count as busy, so `DailyLife` leaves them alone. No save change: visits are presentation.
