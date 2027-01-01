# The next big changes (the user's list, 2026-12-31)

Item 1 and the nicer houses (part of item 2) are built. Each item says what the user asked for, what the game already has (checked in the code on 2026-12-31), and what's still to decide. Tick items off here as they're done. "Suggested" means Claude's idea, not agreed.

Suggested order: 1, 2, 3, 4, 5, 6. Compact towns come before shop insides because they change the buildings, and before real wages because they change the rents.

## 1. [x] NPCs train their creatures (built 2026-12-31)

**Asked for:** every NPC creature gains some experience every day. NPCs can pay for more, perhaps at a training company. An NPC creature should reach level 99 on its own after about 20 game years. (The user reckons a player training non-stop from level 5, without Legendaries, would need about 5.)

**Already there:** experience and levels 1 to 99 (level L to L + 1 takes L experience). NPC creatures only learn from fights. The player's guards get 4 a day on duty.

**The math:** level 5 to 99 takes 4,841 experience. Twenty years is 7,300 days, so about 2 experience every 3 days. Suggested split, before any fights:

| | Year 1 | Year 5 | Year 10 | Year 20 | Level 99 |
|---|---|---|---|---|---|
| Free only (1 every 3 days) | 16 | 35 | 50 | 70 | about year 40 |
| Free and paid (2 every 3 days) | 23 | 50 | 70 | 99 | about year 20 |

Creatures that also fight get there sooner.

**Built:** the split above. Training companies are a new kind of business the player can own (`src/simulation/trainingSimulation.ts`).

**Found while checking (2 worlds, 3 years, with and without training):** the economy held: nobody went hungry, wages and gang numbers stayed about the same, and 5 to 7 training companies stood per world. But fighting pits already grow champions far faster than 20 years. They fight almost daily for 15 to 26 experience a win. Before training, the best NPC creature was level 99 in one world by year 3 and 62 in the other; with training, both had one at 99 by year 2. Only 1 or 2 creatures per world were at level 50 or more.

**Decided 2026-12-31:** pits stay the fast way up, and there should be more champions. A creature at level 10 or higher no longer goes back to the wild for losing (`PIT_RULES.leavesBelowLevel`); weaker ones still do after two losses in a row, which keeps breeders and catchers in work. Creatures at level 50 or higher after 1, 2 and 3 years went from 1, 2 and 1 to about 10, 85 and 180 in a world.

**Still to decide:**
- The player's guards, at 4 a day, go from 5 to 99 in about 3.3 years. Lower that, or leave it?
- Should the player be able to send creatures to training? At 1 experience every 3 days it would barely show in a playthrough, so Training Treats (item 4) suit the player better.
- Gangs, pits and hired muscle get stronger as the years pass. Should anything hold them back near a new player?

**Watch:** a game day is 2 real minutes, so 20 years is about 243 hours of play. Seeing it means a fast run without graphics, longer than the agreed 3-year limit on test runs (ask first).

## 2. [ ] Compact towns that grow upward

**Asked for:** shrink every town to fit its buildings, with about 5 empty plots each. Every building can have endless floors, each owned and rented out on its own. Real estate grows up; resources grow out (item 3). Far less walking.

**Already there:** floors with no limit, each unit with its own owner and rent, and a floor list at the door. But only storefront buildings can rise, and only once a town has used all its streets. Towns are laid out with room for 4, 8 or 12 more streets, which is most of the empty green:

| | Average size (tiles) | Covered by buildings | Grass | Empty plots now | Plots on streets not yet laid |
|---|---|---|---|---|---|
| Farm town (16) | 42 × 84 | 4% | 54% | 0 | 22 |
| Suburb (8) | 81 × 166 | 6% | 80% | 4 | 100 |
| City (1) | 248 × 364 | 9% | 81% | 19 | 336 |

Walking the city from top to bottom takes about 65 seconds, and a suburb about 30.

**This changes earlier decisions:** "out, then up" (2026-12-10), floors on storefronts only (2026-12-11), and the city's green belts and growing room (2026-12-23).

**Decided (the user, 2026-12-31):**
- Homes grow upward too.
- 5 empty plots in each farm town and each suburb, and 5 in each of the city's five boroughs (25). Above all, no more huge patches of empty grass.
- [x] Houses look nicer than stacked bricks: pitched roofs, painted walls, windows, doors and chimneys; brick tenements in the city (`src/entities/homeArt.ts`, built 2026-12-31).

**To decide:**
- What goes on the floors of a building that starts as a home? (Suggested: homes only.)
- Do the roads between towns get shorter too? (Suggested: yes, or the walk between towns stays long.)
- Should a tall building look taller, not only say so on its sign? (Suggested: yes, a storey of windows for each floor, up to a few.)
- Do farms, mines and factories stay on one floor? (Suggested: yes.)

**Watch:** the biggest and riskiest item. It redraws the whole map, so story places, reserves, roads, ports and saved games are all affected. Suggested: new games only, with old saves kept on a copy of the old version.

## 3. [ ] Tree companies

**Asked for:** tree companies cut down the trees round each town and sell the wood down a supply chain to shops that use wood or paper. The cleared land becomes farmland, mines and so on, as needed. Farm towns are where the resources are.

**Already there:** two wood chains, whose first link is an ordinary farm growing timber or pulpwood:
- timber farm → sawmill → joinery → furniture store
- pulpwood farm → paper mill → printing press → newsstand

Of the 16 farm towns, 12 farm and 4 mine. Each suburb also has one small farm.

**So the new part is:** tree companies replace those timber and pulpwood farms, real trees disappear from the map, and cleared land becomes new farms and mines.

**Decided (the user, 2026-12-31):** whoever pays for the clearing owns the land. The tree company is a service, paid to clear it.

**The user's worry:** land may not be cleared steadily enough to keep a tree company in business; high prices might be needed. Suggested answer: two incomes. Clearing fees come in bursts, but the company also sells wood every day to the sawmills and paper mills, from woodland it replants. Its price then follows demand like every other business's. Check in the world report: how many tree companies open and close, and how many days each goes without work.

**To decide:**
- What happens when the trees run out? (Suggested: companies replant, or wood would end and take furniture and newspapers with it.)
- Are the reserves and Legendary places protected? (Suggested: yes, always.)
- Should builders need wood too? (Suggested: yes, so tall buildings drive the cutting.)

## 4. [ ] More items, and more useful ones

**Asked for:** items beyond medicine and revives that the player and NPCs can both buy. The user added five on 2026-12-31, isn't passionate about this part, and is happy for Claude to take the lead.

**Already there:** four creature foods, medicine, revives and nine black-market goods. `docs/GOODS.md` has ten new items, the user's prices, and the plan for building them.

**To decide:** are items made by a supply chain, or just stocked by the store? (Suggested: just stocked at first.)

## 5. [ ] Shops you can walk into

**Asked for:** the insides of stores, with a real NPC behind the counter to buy from.

**Already there:** walk-in rooms (Town Hall, the submarine), and real owners and workers for every business. Shops are a menu at the door.

**To decide:**
- Which stores first? (Suggested: creature stores, then one shared room design restyled for each kind.)
- On a tall building, does the door lead to the floor list first, then the shop?
- Who serves when the worker is off, and do shops close at night?
- Does the person at the counter treat you by how they feel about you (prices, refusing to serve)?

## 6. [ ] "Real America" mode

**Asked for:** a version that starts with realistic wages and rents, scaled from real American averages for each job and company. For fun and testing; it stays in the game if it works.

**Already there:** a minimum wage of 8 a day, food at 3, a room at 4, and one file of settings (`src/config/economy.ts`).

**Decided (the user, 2026-12-31):** a choice when starting a new game, once the exact prices are worked out. If it breaks the simulation, that's part of the fun.

**Suggested:** use real published figures with their sources, looked up when it's built.

**To decide:**
- Only the starting numbers, or held there for good? Wages and rents move with the market, so they'd drift. (Suggested: starting numbers only, then watch where they go.)
- Food, prices, savings and debt too? Real rents with game food prices wouldn't mean much. (Suggested: food and prices yes; debt later.)

**Watch:** money is in whole coins and there's a fixed amount of it, so the whole scale has to move together.
