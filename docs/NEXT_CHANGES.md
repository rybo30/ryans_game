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

## 2. [x] Compact towns that grow upward (built 2026-12-31)

**Asked for:** shrink every town to fit its buildings, with about 5 empty plots each. Every building can have endless floors, each owned and rented out on its own. Real estate grows up; resources grow out (item 3). Far less walking.

**What changed:**

| | Size before (tiles) | Size now | Grass before | Grass now | Empty plots |
|---|---|---|---|---|---|
| Farm town | 42 × 84 | 66 × 24 | 54% | about 40% | 5 |
| Suburb | 81 × 166 | 50 × 54 to 116 × 54 | 80% | about 52% | 5 |
| City | 248 × 364 | 204 × 136 | 81% | 53% | 25 (5 a borough) |

(Averages before. Crestview and Tin Street are drawn by hand and keep their shape, with no empty plots.)

- No streets to grow by, and no green belts. The roads between towns are shorter too.
- A town builds on its empty plots first. Then it grows upward: homes rise as well as storefronts, and every floor on top of a home is 2 homes. Farms, mines and factories stay on one floor.
- Tall buildings look taller: a storey of windows for each floor, as many as fit, with the true number on the sign.
- The rooms and islands that are somewhere else (the ranch, the mine's levels, the cave and so on) lie in a hidden strip south of the sea, which the world map doesn't show.
- Before an older save is converted, the game keeps an untouched copy of it ("Before the update" in the list of saved games).
- Older saves (v33 and before) move into the new towns: nobody loses a home, a business or a coin. If a town has more homes or shops than buildings, the rest go up on its empty plots, then as floors. Building work under way is dropped.

**Decided (the user, 2026-12-31):** homes grow upward too; 5 empty plots in each farm town, suburb and city borough; above all, no more huge patches of empty grass. Houses look nicer than stacked bricks (`src/entities/homeArt.ts`).

**This replaced earlier decisions:** "out, then up" (2026-12-10), floors on storefronts only (2026-12-11), and the city's green belts and growing room (2026-12-23).

## Levelling the creature businesses (the user, 2026-12-31; built)

Creature stores made about 290 coins a day and pits about 90, when a food shop makes 13; breeders made 3 and mostly went broke.
- **Pits:** when nobody had backed a bout's winner, the pit kept every bet. With a few bets spread over 40 bouts, that was most of its income. Now the stakes go back, less the pit's 5%. Pits make about 15 a day.
- **Creature stores:** each town had one, with every creature owner as a daily customer. Now another can open while a town's stores all earn very well (`CREATURE_STORE_RULES.competitorAtProfitMultiple`) and there are customers enough to go round (`customersPerHand` for each), and they share the customers.
- **Owners shop by their ratings** (the user, 2026-12-31, replacing daily food and medicine for every creature): `src/simulation/ownerShopping.ts`. Each creature is looked at on its own, so more creatures means more shopping. The ambitious buy food most often, the cautious medicine for hurt creatures, the kind revives. Medicine now really heals. Measured over 60 days from two 200-day-old worlds: a store made about 120 a day (it was about 225), most of it from black-market goods. Stores then went from paying smugglers 50% of a good's price to 70% (`storeBuyPercent`, the user), which brings a store to about 80 a day (30 days from the same two worlds).
- **Black-market goods moved from creature stores to the gangs** (the user, 2026-12-31): see `docs/BLACK_MARKET.md`. Stores made about 22 a day over the first 30 days, from about 80.
- **Breeders:** they pay catchers 75% of a creature's price again (it was 90%), sell to people from the nearest towns too, open only where none is in reach, and are judged on a month, not a week.

## 3. [x] Tree companies (built 2026-12-31)

**Asked for:** tree companies cut down the trees round each town and sell the wood down a supply chain to shops that use wood or paper. The cleared land becomes farmland, mines and so on, as needed. Whoever pays for the clearing owns the land; the tree company is a service.

**What was built** (details in `WORLD_SIMULATION.md`, "Tree companies"):
- The farms that grew timber and pulpwood are now tree companies, with their own sign, name and jobs (lumberjacks).
- Most farm towns have up to six woodland lots beside the roads. Coldley and Colddale have none: no road near them has enough plain forest beside it.
- When a county's farms or mines are busy enough to share their work, somebody with savings pays a tree company to clear a lot. Trees disappear from the map day by day, then builders put up the farm or mine.
- The player can hire one at its door: "Hire them to clear some land".

**The user's worry** was that clearing wouldn't keep them in business. They have two incomes, clearing fees and daily wood sales, and it's the wood that carries them. In two worlds over two years (`treeCompanies.ts`'s settings as they are): 11 lots cleared in each, 2 or 3 tree companies closed in each (4 or 5 open at a time), 3% to 6% of their days without work, and a profit of 36 to 50 a day.

**Settled by Claude, easy to change:**
- Companies replant what they cut for the chains, so wood never runs out. The lots do: at this pace, in about nine years.
- Reserves, Legendary places and the story's own places in the forest are never cleared.
- Builders don't need wood: the user's rule of 2026-12-10 is that builders are never held up for materials.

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
