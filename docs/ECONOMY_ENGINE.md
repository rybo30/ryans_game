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
- **Each newborn gets 300 printed coins in their wallet** (the user's call; an average share since 2026-12-23). The game does this too now, for births and for people coming of age, counted as printed money.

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
- **Newborn money (done):** each newborn gets an average share of all the money, printed (`averageShare` in `healthChecks.ts`, 2026-12-23; it was 300 coins), counted in `moneyPrinted`.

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

**A gang in every town (done, 2026-12-23):** see WORLD_SIMULATION.md for the rules. Year 3, 2 worlds:

| | Before | A gang in every town |
|---|---|---|
| Gangs (per world) | 8 | 25.5 |
| In gangs | 93 | 98 |
| Workers | 618 | 739 |
| Can't afford a day's food | 0 | 0 |
| Richest 10% | 44% | 48% |
| Average wage | 23.3 | 19.7 |

Every industry's price still sits at the top of its range and about 1% of people are out of work: what holds growth back is people to do the work, not customers. A new industry spreads the spending and the work rather than adding to them, unless more people come or each worker makes more.

**Furniture, newspapers and coffee (done, 2026-12-23):** three more chains, as data (`FURNITURE_INDUSTRY`, `NEWS_INDUSTRY` and `COFFEE_INDUSTRY`).
- A piece of furniture costs 20 to start with: timber farm 30% → sawmill 25% → joinery 25% → furniture store 20%.
- A newspaper costs 3: pulpwood farm 25% → paper mill 25% → printing press 30% → newsstand 20%.
- A cup of coffee costs 3: coffee farm 35% → roaster 25% → café 40%.
- Wants are now split food 30%, jewellery 15%, clothing 15%, taverns 10%, barbers 10%, furniture 8%, coffee 7%, newspapers 5%.
- Up to 2 of a county's food farms start on each new crop, always leaving 3 growing food (`withNewCrops`, and a v32 save upgrade, which never turns over the player's farm).
- **Coffee makes work go faster:** a town that drinks a cup a day for each person gets 15% more done by each worker in its chain businesses, and less coffee gives less (`coffeeBoost`).
- **Papers expose rigged votes:** a voter a gang has beaten votes as they please after all if they read about it. The chance is the papers sold a day over the town's voters, at most 60%. Stands owned by a gang member, or by the candidate who paid the gang, print nothing (`readersShare` in `councilElections.ts`).
- The player can open every link of these chains in a storefront, and of clothing, taverns and barbers too.
- To add another storefront industry: its data, a place in `STOREFRONT_INDUSTRIES` and `INDUSTRIES`, its share of wants, its kinds of business, and a name for each kind wherever the type checker asks.

Year 3, 2 worlds (health checks clean):

| | Before | With the three industries |
|---|---|---|
| Hired workers | 739 | 663 |
| In gangs | 98 | 92 |
| Can't afford a day's food | 0 | 0 |
| Richest 10% | 48% | 47% |
| Average wage | 19.7 | 21.7 |
| Buildings put up | 501 | 611 |

Each world settles at about 20 furniture stores, 20 newsstands and 20 cafés, nearly all run by the owner alone, with 4 to 6 of each supplier and one farm for each crop. In year 1, about 8% of the voters gangs beat had read the paper and voted as they pleased.

**What if nothing had a cap? (tried on copies of the game, 2026-12-23; not in the game):** before the three industries above, 2 worlds for 3 years. "No caps" took the top off prices, wages, rents, advert prices, and gangs' cuts and size. "Faster births" had a baby every 2 days instead of 5. Year 3, average of the two worlds:

| | Game rules | Faster births | No caps | Both |
|---|---|---|---|---|
| People | 1,126 | 1,454 | 1,126 | 1,454 |
| Workers | 739 | 986 | 738 | 984 |
| In gangs | 98 | 116 | 109 | 123 |
| Average wage | 19.7 | 17.5 | 15.1 | 14.2 |
| Rent, % of the starting rent | 146% | 152% | 291% | 411% |
| Jewellery price | 60 | 60 | 139 | 155 |
| Can't afford a day's food (each world) | 0 and 0 | 0 and 0 | 43 and 0 | 0 and 105 |
| Richest 10% | 49% | 52% | 56% | 56% |

Nothing ran away. Without caps, landlords gained the most: rents doubled or more, wages fell, and hunger came back in one world of two. Faster births gave a third more workers with little harm.

**Keeping people in the city (done, 2026-12-23):** the city used to empty, from about 390 people to 90 in 3 years. It began with 58 food shops and no room for anything else, and the rules moved people out. Now:
- **Shops change trade:** where a town has too many food shops for any to be busy, one whose owner earns less than a hired hand can become a till the town has customers for, or a supplier the county has room for (`tradesToChangeTo`). It keeps its building, till and staff. The player's shops, shops with a bank loan, and Marta's never change by themselves.
- **Tills need customers:** a café, tavern, barber or other till opens only where enough people with money to spend live (`customersFor`), and a town that lacks one it could keep busy wants a storefront built.
- **Nobody moves for a job they could travel to,** newcomers go to towns by size, and locals are 30 times as likely as outsiders to take on a storefront (it was 3).

Year 3, each of 2 worlds (health checks clean):

| | Before | After |
|---|---|---|
| People in the city | 96 and 84 | 380 and 313 |
| People in the farm towns | 610 and 583 | 344 and 370 |
| Food shops in the city | about 55 (year 1) | 21 and 26 |
| Hired workers, whole county | 659 and 666 | 773 and 754 |
| Average wage | 21.6 and 21.8 | 15.9 and 18.4 |
| Buildings put up | 621 and 600 | 302 and 343 |
| Can't afford a day's food | 0 and 0 | 0 and 0 |

The city holds its people but doesn't grow yet: it already has rooms for about 360 in homes, and the county gains only about 90 people a year.

**Building where it's needed (done, 2026-12-23):**
- A town wants homes once 90% of its beds are taken (it was every bed), and can have one going up for every 30 it has (it was one at a time): `BUILD_RULES`.
- Where the county wants a builder firm, a struggling food shop in a suburb or the city can become one. A world could start with 25 sites and no builder, and wait about 50 days.
- The city is five boroughs, each with homes, shops and room for both (see WORLD_SIMULATION.md).

Year 3, each of 2 worlds (health checks clean). The birth rate decides how much the city builds:

| | Births as now | Births 2.5 times as often (not adopted) |
|---|---|---|
| People in the county | 1,097 and 1,070 | 1,589 and 1,562 |
| Buildings put up | 386 and 377 | 601 and 520 |
| Of them in the city | 8 and 9 | 75 and 60 |
| People in the city | 307 and 301 | 482 and 455 |
| Average wage | 17.9 and 17.4 | 13.5 and 15.1 |
| Can't afford a day's food (last day) | 0 and 0 | 179 and 0 |

"Can't afford food" counts people with less than a meal's money left, wallet and bank together, after paying for the day's food and rent. Many poorer people live payday to payday, and the President's food aid tops them up while the county fund has money.

**Births that rise with the population, and what holds wages up (2026-12-23):** what people spend depends on what they have, so wages follow the money per person. A newborn's 300 coins are less than the average person has (about 445 at the start), so each one thins the money out. Year 3, last 90 days, each of 2 worlds (health checks clean). "Left" is a day's wage less a meal and a room:

| | Births as before | Births rise with population, 300 coins each | The same, newborns given an average share (**in the game**) |
|---|---|---|---|
| People | 1,097 and 1,070 | 1,390 and 1,395 | 1,432 and 1,382 |
| Average wage | 18.4 and 17.8 | 15.9 and 16.2 | 20.8 and 21.1 |
| Left | 9.9 and 9.6 | 7.5 and 7.9 | 11.4 and 11.8 |
| Money per person | 424 and 427 | 398 and 398 | 468 and 475 |
| Buildings put up | 386 and 377 | 485 and 465 | 465 and 492 |
| Of them in the city | 8 and 9 | 38 and 47 | 58 and 36 |
