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
- Mines, factories, luxury stores and builders still run on their old code; they move onto the engine next.
