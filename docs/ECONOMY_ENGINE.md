# The new economy engine

Decided 2026-12-10. The game's economy is being rebuilt; the map, people, gangs, elections, creatures, battles and relationships stay as they are.

## Why

Three-year test runs employed at most about 30% of the people and ended with more than half of them in gangs. Most of the money (over 90%) sat in bank accounts, while spending was a fixed few coins of food a day. A job exists only while somebody spends money at the business that pays it, so the old economy couldn't employ everyone however its prices were set.

## The goals

- Feed, house and employ everyone in the game, with a fixed amount of money.
- **Spending grows with income and savings,** so everyone spends and the rich spend the most.
- **One engine for every industry.** An industry is data: a price, and a chain of links from the bottom (farm, mine, cotton field) to the till (shop, tavern, clothing store). Each link takes a share of the price and needs workers for what it handles. Food, bricks, clothes, drinks and luxuries all run on the same code.
- The bottom of a chain employs the most people, as a factory employs more than a corner shop. A link's jobs are its share of the money divided by the wage, so the bottom links take the biggest shares.
- Already in the game (2026-12-10): gangs take 10% of a business's earnings, failing NPC businesses close after a losing week, and chains open from the bottom up.

## The steps

1. **The economy calculator** (done): `src/economy/`. A model of the whole economy, with people counted in groups rather than one at a time, so 3 years take a moment. Change the numbers in `src/economy/economySettings.ts` and run `npm run economy`. It prints jobs, meals, money by group, and what every link of every chain earns.
2. **Find the numbers** with the calculator: wages, prices, shares and spending that employ everyone, feed and house everyone, and don't pile all the money up with the owners.
3. **The chain engine in the game:** one module running every industry from data, starting with food and replacing today's farm, warehouse, depot and shop code. Bricks and luxury goods follow.
4. **Spending in the game** that grows with savings, across every industry.
5. **New industries as data:** clothing (cotton farm → mill → workshop → clothing store, with clothes people wear to show their wealth), the tavern (grain farm → brewery → tavern, where people drink and build relationships) and the barber.

Older saves will probably not carry over into the new economy; that is to be decided when step 3 starts.

## What the calculator does (2026-12-10)

- **Wages and prices move within ranges**, like a real economy (the user's call).
  - A link short of workers raises its wage if it can afford to. A fully staffed one lowers it while people are out of work. Wages run from the minimum wage of 8 to 20.
  - An industry whose links can't find workers raises its price. One with people out of work around it lowers it. Prices run from half to double their starting price, but never so low that a link can't pay its workers the minimum wage.
- **Workers take the best-paying jobs first.** The council is the employer of last resort: it only hires people no business wants.
- **Each newborn gets 300 printed coins in their wallet** (the user's call). The game does this too now, for births and for people coming of age, counted as printed money.

## Results (1,000 people, 500 coins each, 10 years)

| Growth a year | Working in year 10 | Wage | Prices against the start | Businesses | Owners' share of the money |
|---|---|---|---|---|---|
| 0% | 100% | 13.1 | 120% | 182 | 20% |
| 5% | 100% (1,648 people) | 12.1 | 115% | 288 | 26% |
| 10% | 100% (2,717 people) | 9.7 | 103% | 448 | 32% |

Before prices moved and newborns got money, 10% growth fell to 59% working by year 10, with the owners holding 65% of the money.

## Bringing it into the game

Decided with the user, 2026-12-10:

1. **Whole coins.** Prices move in whole coins (a 3-coin meal goes to 4). The calculator does the same (`wholeCoins`).
2. **Saves.** First decided: only new games get the new economy. Then (2026-12-10, the user: "remove any legacy logic... a full reset of game logic") the old food code was deleted, so old saves run on the new engine too: their farms, warehouses, depots and shops carry on under the new rules.
3. **The order:**
   - spending (needs plus a share of savings above a cushion), replacing today's food spending;
   - then the chain engine with moving wages and prices, food first;
   - then housing as an industry;
   - then clothing, the tavern and the barber.

### Progress

- **Spending (done, 2026-12-10):** `src/simulation/spending.ts`, settings `SPENDING_RULES` in `src/config/economy.ts`. Needs (food) plus `wantsPercentOfSavings` of savings (wallet plus deposits) above a `cushion` of 100. Until the new industries exist, the wants go into the town's food money. The player pays only their needs. In the game 5% works better than the calculator's 2%, because most of the game's money sits idle in deposits.
- **Newborn money (done):** each newborn gets 300 printed coins (`MIGRATION_RULES.newbornMoney`), counted in `moneyPrinted`.

World report (2 worlds, year 3), before → after spending at 5%: workers 305 → 311, can't afford a day's food 439 → 293, in gangs 483 → 475, shops 88 → 115, deposits 666k → 591k. At 2%, every number got worse (workers 237, can't afford 530). The real gains should come from the next step, the chain engine with moving wages and prices.

- **The chain engine, food first (done, 2026-12-10):** `src/simulation/chainEngine.ts`, data in `FOOD_INDUSTRY` and `CHAIN_RULES` (`src/config/economy.ts`). It follows the calculator:
  - shops sell what people pay for at the food price, with nothing stocked or trucked;
  - every coin is shared up the chain (farm 40%, warehouse 20%, depot 15%, shop 25%), split evenly between a link's businesses near the shop, and a missing link's share stays with the shop;
  - each business hires one worker per `itemsPerWorker` meals a day (smoothed over 7 days) and lets go anyone beyond that;
  - wages move between 8 and 20; when nobody is out of work, a short business hires a worker away from one paying less (workers take the best-paying jobs);
  - the food price moves between 50% and 200% of 3 coins.
- **Removed with it:**
  - stock, harvests, trucks and carts for food;
  - shops' restocking and pricing decisions;
  - the formula staffing targets;
  - passing trade and its sales burn;
  - export fees on shop sales;
  - the council's food stock;
  - printing money for food chains (QE);
  - the food-money valve;
  - the old food spending rule (`foodSpendOf`).

  Trucks and drivers moved to `trucking.ts` for the mines and factories.
- **A town with no open shop buys at the nearest town that has one** (`routeToShops` in `spending.ts`). Without this, most of the world's money ended up waiting in the pools of towns whose shops had closed.

World report, 2 worlds, year 3, before the engine (spending at 5%) → with it:

| | Before | With the engine |
|---|---|---|
| Workers | 311 | 743 |
| Out of work | 114 | 3 |
| Can't afford a day's food | 293 | 33 |
| In gangs | 475 | 1 |
| Shops | 115 | 225 |
| Richest 10%'s share of savings | 83% | 49% |
| Average wage | 8–9 | 21 |
| Food price | 2 | 6 (the top of its range) |

Open points:
- With every want going into food, the chain needs more workers than there are people. The food price sits at its top, and shops stay short of staff because other links pay more. New industries (housing, clothing, the tavern, the barber) should spread the spending and the work.
- Gangs have all but vanished: nobody is broke enough to join one. The user wanted gangs to struggle to pull people from jobs, not to disappear.
- ~~Mines, factories, luxury stores and builders still run on their old code.~~ Moved onto the engine (below).

**Growth (the user, 2026-12-10):** towns grow forever, since the economy should last forever. They build out into the grass, with no street cap, and up, with high-rises for homes and businesses wherever there's demand (highest in cities). Cottage towns keep their look and add high-rises only when they need them. This comes after housing moves onto the engine.

- **Luxury and building on the engine (done, 2026-12-10):** `LUXURY_INDUSTRY` (gold, silver or gems: mine 40% → factory 35% → luxury store 25%) and `BUILDING_INDUSTRY` (stone: quarry 30% → brickworks 25% → builder 45%). Nothing is stocked or trucked. A builder lays what its crew can, so it never waits for bricks; every load it lays pays the quarry and brickworks their share. A builder hires for the work booked (`buildersWanted`: one builder for every 5 days of work waiting). Builders no longer need a brickworks before they open. Wages have no top any more (the user): a short business pays whatever it can afford.
- **Wants split (the user, 2026-12-10):** wants are 2% of savings above the cushion, as in the calculator, split food 40%, jewellery 20%, clothing 20%, taverns 10%, barbers 10% (`SPENDING_RULES.wantsSplitPercent`). Prices rise only when more than 3% of an industry's needed workers are missing; otherwise they fall a step.
- **Clothing, taverns and barbers (done, 2026-12-10):** the calculator's numbers, in `CLOTHING_INDUSTRY`, `TAVERN_INDUSTRY` and `BARBER_INDUSTRY`.
  - Clothing costs 5: cotton farm 35% → mill 25% → workshop 20% → clothing store 20%.
  - A drink costs 3: grain farm 30% → brewery 30% → tavern 40%.
  - A haircut costs 4, all to the barber.
  - About 1 farm in 9 in a county grows cotton and as many grow grain (`withCrops`, and a v29 save upgrade). A new farm grows whichever crop its county lacks.
  - Mills, workshops, breweries, clothing stores, taverns and barbers open in empty storefronts, from the bottom up, like food.
  - People spend each industry's share of their wants at the tills in their town, or the nearest town that has one (`buyWants` in `world.ts`).
- **Living wage (the user, 2026-12-10):** no chain business pays less than a meal at today's food price, plus a room's rent, plus 2 coins (`livingWage` in `chainEngine.ts`). Prices may rise above their usual top if that's what pays it.
- **Owners work their own business (2026-12-10):** the owner serves the first worker's worth of customers, and staff are hired only for a full worker's work beyond that (`workersNeeded`), so a business never pays wages its sales can't cover. Without this, the starting shops (too many for food's 40% of wants) each paid a full worker for a few coins of sales and almost all closed in the first month, Marta's included.
- **Empty storefronts (2026-12-10):** a storefront that could open as a food shop or one of the new chains' businesses picks one at random, weighted by spending (food 100, then each industry's share of wants), divided by how many of that kind the town already has.

World report with all six industries (2 worlds, year 3), before them (eng10) → with them:

| | Before | With them |
|---|---|---|
| Workers | 778 | 695 |
| Out of work | 8 | 18 |
| Can't afford a day's food | 379 | 279 |
| In gangs | 81 | 74 |
| Food shops (per world) | 65 | 25 |
| Richest 10%'s share of savings | 72% | 64% |
| Average wage | 9.1 | 10.4 |

Open points:
- Heavy churn: in year 3, 289 food shops opened and 322 closed (also 136 barbers opened and 110 closed, and 148 clothing stores opened and 137 closed). A new business opens as soon as the ones in its town are making a profit, splits their customers, and then one of them fails to cover its rent. Opening should look at whether the town's spending can carry one more till.
- Builder firms are down to about 1 per world, with little building booked (sites about 1).

**Tuning toward the user's targets (2026-12-10):** about 100 in gangs, the richest 10% at 50% or less, 700+ workers, and far fewer who can't afford food. Changes:
- The living wage follows each town's rent.
- A haircut costs 5 at most.
- Wants are 3% of savings.
- A business opens beside others only if each would keep its owner and a worker busy (`busyEnough` in `openingRules.ts`).
- Gangs bid for members like employers, with no cap on their cut (`nextCut` in `gangSimulation.ts`). A gang raises its cut while its members earn less than its county's average wage and it has room for the members its rackets need plus one more racket's worth (3 each). Once it has them, it lowers its cut.

Year 3, 2 worlds:

| | Gangs bid only for current rackets | Gangs bid for one more racket |
|---|---|---|
| In gangs | 0 (gangs died out) | 152 |
| Workers | 774 | 631 |
| Can't afford a day's food | 41 | 111 |
| Richest 10% | 48% | 50% |

Two members per racket instead of three changed nothing (151).

**Gangs prey on the lowest earners (the user, 2026-12-10):** a gang bids to beat the living wage where it's based, not the average wage, and lowers its cut once its members get more than 25% over it (`overWageToBeatPercent`): it pays no more than it must. Year 3, 2 worlds: 123 in gangs, 665 workers, 89 can't afford a day's food, richest 10% 46%, average wage about 20.

- **Housing on the engine (done, 2026-12-10, the user's choices):** 30% of every rent (`HOME_RULES.upkeepSharePercent`) goes into the county's upkeep pot (`world.upkeep`), and the rest to the landlord or council. Someone who owns their home pays only the upkeep share. The rent price still moves with how full a town's homes are. The next day, each builder firm uses the hands it has left after repairs and sites to lay its share of the pot as loads, at the load price, so the quarries and brickworks get their share too. A firm staffs for its upkeep share as well as its booked work, and a county wants another firm when its pot holds more than its firms can lay.

  Year 3, 2 worlds, before → after:

  | | Before | After |
  |---|---|---|
  | Builder firms (per world) | 1 | 6.5 |
  | Builders | 0–1 | 12–25 |
  | Upkeep waiting | — | about 2,000 coins |
  | Workers | 665 | 656 |
  | Can't afford a day's food | 89 | 89 |
  | In gangs | 123 | 113 |
  | Richest 10% | 46% | 51% |

Next (the user, 2026-12-10): endless streets, then high-rises, then a player "develop" menu. No new sites went up in this run (sites 0), so developers have nothing more to build until towns can grow.

**Room to grow (done, 2026-12-10, the user chose "out, then up"):** towns keep meadow for 4, 8 and 12 new streets (farm town, suburb, city), up from 1, 2 and 3. High-rises come next.

Year 3, 2 worlds, housing → room to grow:

| | Housing | Room to grow |
|---|---|---|
| Streets laid (per world) | at most 23 | 70 |
| Buildings put up | — | 425 |
| Builder firms (per world) | 6.5 | 11 |
| Workers | 656 | 693 |
| Can't afford a day's food | 89 | 73 |
| In gangs | 113 | 36 |
| Richest 10% | 51% | 52% |
| People | — | 1,120 |

Building jobs pull people out of gangs, so now there are fewer gang members than the user's target of about 100. Most of the building happens in year 1 (330 buildings), and it slows after that (+61, then +34).

**High-rises (done in the simulation, 2026-12-11, the user's design):** see WORLD_SIMULATION.md. Year 3, 2 worlds, room to grow → high-rises:

| | Room to grow | High-rises |
|---|---|---|
| Streets laid (per world) | 70 | 66 |
| High-rise units (per world) | 0 | 39 (tallest 5 floors) |
| Workers | 693 | 659 |
| Can't afford a day's food | 73 | 55 |
| In gangs | 36 | 66 |
| Richest 10% | 52% | 49% |

