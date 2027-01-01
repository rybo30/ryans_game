# Economy Breakdown

Our economy is designed to be fully autonomous and self-sufficient. 

Food is grown on farms, shipped to distributors in suburbs, then distributed to depots, and the depots deliver to shops in the city. 

Materials for building and luxury stores are the same. They are mined at mines, shipped to factories, and factories deliver finished goods to builders and luxury stores. 

All other stores operate on basic supply and demand, usually with no visible supply chain like vets, kennels, media companies, fighting pits, etc. 

There should be enough jobs for at least 75% of the population, with the remaining 25% being forced to be homeless, join a gang, invest in businesses or buildings, a police officer, or a politician. And their NPC stats determine which path they are most likely to follow. 

The farms and mines should have the most workers and make very consistent money as the baseline of the supply chain. Everything moves based on their output. The distributors are the next best employers as they constantly need trucks to collect from the farm and deliver to the depots. And truck drivers make 2 coins above minimum wage so they're in high demand. The factories and warehouses also hire a lot of people because they move lots of material from the mines to the builders and luxury stores. And builders should also have crews of builders ready to go. Every other store just hires as needed, usually 1-2 people maximum. 

Customers should be able to purchase goods from any store, proximity should have nothing to do with it. If a store is making tons of money from high demand they raise their prices, and their customers will start to shop at cheaper places for the same goods. This would prevent 1 store from hoarding customers based on location. 

All prices and wages should be determined based on the above, whatever prices and wages that will make the above work is what we need to find. 
---

## Gap analysis and build plan (2026-12-07)

This section compares the design above with the code, and sets the order for building it. It doesn't change the design.

### Where the land puts the limits

Measured on the Tin Street tutorial world (25 towns, 846 people at the start):

| Sector | Limit set by the land or buildings | Max jobs |
|---|---|---|
| Farms | 7,466 farmland tiles, 40 per hand | 186 |
| Mines | 1,872 quarry tiles, 10 per miner | 187 |
| Factories | 4 factories, 24 makers each | 96 |
| Distributors | 8 warehouses, 6 drivers each | 48 |
| Depots | 6 depots, 3 hands each | 18 |
| Shops | 131 shops, about 2 staff each | ~260 |

The total is about 870 jobs, against 635 needed for 75% of 846 people. The land can support the design. What's missing is the staffing.

### Where the code departs from the design

1. **Farms and mines hire on sales, not on land.** A farm or mine hires only while it's selling out. Demand is low, so they stay small. Right now they staff about 4–12 hands and 4–6 miners, against 186 and 187 possible. The design says they should carry the most workers and be the steady baseline, so their crews should follow the land, not this week's sales.
2. **Customers are bound to their town.** Each town's food money is shared only among that town's shops. The design says customers buy from any store, and proximity doesn't matter. This is the largest structural gap.
3. **Shops are too many for the demand.** 60 to 130 shops share food money that supports far fewer profitable ones. The design expects most shops to be small and to hire 1–2 people at most, and prices to rise and fall with demand.
4. **Jobs versus other paths.** The design puts 25% of people in gangs, investment, police, politics, or homelessness. Right now gangs alone hold over 50%.

### Build order

1. **Baseline tests.** Run the full suite, and separate the real failures from stale ones, before changing the economy.
2. **Essential employers staff to their land.** Farms, mines, factories, distributors, depots and builders hire to the crew size their land or buildings allow, and let people go only when the output piles up for several days. Output prices are set so these crews break even at a fair share of demand.
3. **Customers buy from any store in the world.** Each town's food money is pooled, and shops are chosen by price and stock, not by location.
4. **Shops and other businesses hire to demand**, 1–2 people maximum, as the design says.
5. **Tune prices and wages** until essential employers break even and about 75% of people have work. Each step is checked against the world report before the next.

### Decisions for you

- **Unemployment target.** The design says 25% can end up in other paths, but your earlier message said about 10% unemployed, gangs and homeless combined. Which one should I build to? I'd suggest the design's 25% as the ceiling for everything outside work, with unemployed and homeless as the smaller share.
- **Do essential employers take losses while they're fully crewed?** If they do, the council or prices must cover that. If they don't, output prices have to rise with the wage bill.

### Status (2026-12-07)

- **Step 1 (baseline tests) is done.** The full suite passes: 103 of 103 files, 1,969 tests passing, 9 skipped. The 9 skips are listed in their test files with reasons:
  - Six world tests about Marta's shop and gang collections, which depend on businesses making money.
  - Three tests that need a scripted scenario: a creature passing on when the pack kills a member (kills now only happen when a leader is overthrown), an investor offer on the player's business, and workers quitting jobs to join a gang (only 1 in 16 worlds).
- **Changes made while fixing the tests, all internal (no outside money):** the player no longer pays the rich-spending share from savings; a plain zero replaces a negative zero in owner settlements so saves round-trip; the sample-save fixture gives Marta's shop a worker when needed; the save fixture includes a luxury sale and the passed-away event.
- **Behaviour decisions made in the tests, to confirm:** a truck is charged the road once per load (unchanged code, test updated); sales tax rounds down per shop per day, so small shops pay nothing; a shop can open on a bank loan.
- **Next:** step 2, staffing essential employers to their land.

### Plan (2026-12-08): jobs funded by everyone's spending

**Agreed direction (the user, 2026-12-08):** workers should do best; every person spends a little each day; the county pays the wages of 200–300 people from charges on everyone; gangs keep poaching workers. Outside money (import/export, quantitative easing) is allowed, as long as it is shown separately.

**Done (2026-12-08): pets.** Pets are a real outlet for spare money, not a side market.
- Pet buying is three times as keen (`PET_RULES.keenness`); gang members twice as keen again.
- How many pets someone wants depends on their ambition trait: one more for every 25 points (`PET_RULES.ambitionPerExtraPet`), on top of what their savings allow.
- Probe, 2 worlds × 1 year: NPCs held about 2,000 creatures each by the end of the year, rising steadily with no sign of levelling off. The pet "wander off" rule (see CREATURES.md) is not keeping the count down. **Open: a cap or faster wandering is needed.**

**Open, for the user's decision:**
1. **Quantitative easing and import/export** break the closed money rule. Build them as separate, labelled ledgers (outside money in, outside money out) so the money check still reports what is inside the world and what came from outside.
2. **Money leak.** Closing businesses in debt write off negative balances, so the total rises (about 10,300 coins in 120 days, exactly the write-off). This is accidental money creation, not a feature. Fix it before QE, so QE's money is the only new money.
3. **Order.** Fix the leak, then the county levy and its 200–300 jobs, then import/export ports, then QE as a stabiliser for food.

**Done (2026-12-08): money leak fixed.** A business or clinic that closes in the red no longer has its debt written off. The debt moves onto its town's council books: the treasury goes negative, which the money check counts, so the total stays exact. The council can't spend while it is in debt. A probe of three worlds over a year showed money constant to the coin on every day. Full suite: 103 of 103 files passing, 1,970 tests passing, 9 skipped.
**Still to decide:** councils now carry town debt. If you'd rather a closing business's debt come out of its owner's savings first, that's a small change in the same three places.

**Done (2026-12-08): bankruptcy and debt labour.**
- A closed business's debt passes to its owner, whose bank goes negative. The council never goes into debt.
- Indebted staff work for the council unpaid. Each day clears the minimum wage of their debt, and they go home once it's clear.
- A debt that dies with its owner (old age) is written off. A clinic's shortfall beyond the council's treasury is written off too.
- Coins don't move for debt labour, so `WorldState.debtsForgiven` records the total cleared. `totalMoney` subtracts it, so the money check still balances exactly. Over a year in four worlds the drift was 0 coins. About 30,000 coins a year of debt is worked off.
- The save format keeps `debtsForgiven` (optional, so older saves load with nothing forgiven).
- Tests: the save sample search runs longer (300 seeds, 60 days) because Marta's buyout is now rare. Tests that named Dace Mercer now pick a gang member from the sample. Living costs never push anyone into debt, and a test checks that.
- **Open:** `the politician > when Marta sells` is one coin off (Voss's savings end 1 coin above the test's expectation, with no matching event). Not yet explained.
- **Not built yet:** county work doesn't produce food or luxury goods; the creature changes; quantitative easing; the sales tax change.

**Done (2026-12-08): county food.** People in debt make food for the council (`COUNTY_RULES.foodPerWorkerDay`: 2 each a day). The council keeps up to 60 in stock (`maxFoodStock`). Each day it sells up to 6 units (`unitsPerShopDay`) to each shop in its town with an empty shelf, at the shop's own supplier price, paid from the shop's till. The council only receives money, so it never goes into debt. A probe of three worlds over a year showed money exact (drift 0) and the lowest council treasury at 0.
- **Tuning:** the stock often reaches its cap, so the county makes more food than empty shelves take. Shops have empty shelves on about 9% of days.
- **Not built yet:** bricks, and the council buying from farms to fill gaps (its spare treasury only, never past its reserve). Quantitative easing stays a separate step.
- **Open:** `the politician > when Marta sells` is still one coin off. I ruled out the county food sales and the debt repayments as causes; the cause is not yet known.

**Started (2026-12-08): creature economy, step 1 of 3.** Every NPC who owns creatures buys one medicine (3 coins) per creature each day, from the creature store in their town, as far as their money goes. The store takes it like a food sale, so money stays exact (probe over a year in three worlds: drift 0).
- About 650–700 NPCs own creatures, holding about 2,000 creatures in all. Upkeep is a steady flow into creature stores (their cash ends the year around 2,700 each, after rent and staff).
- **Still to do in step 1:** creatures lost to the wild after too many fight defeats (the only outflow, and the cap on the population); catchers paid more per catch; breeder prices that rise with sales; everyone entering the pits; revives. Pets are still a separate rule in code and should be renamed to creatures once these are in.
- **Then:** quantitative easing (step 2), then extra jobs (step 3).
- Test changes: the opening test accepts a home change on the day a shop opens, and the owner check skips shops that closed the same day.
- **Open:** the politician test is still one coin off.

**Done (2026-12-08): creature economy, step 1 continued.**
- Catchers are paid 90% of a creature's value (`BREEDER_RULES.buysAtPercent`, was 75%).
- A breeder's list price rises 5% for each empty pen (`emptyPenPercent`), so creatures get dearer as a breeder sells out.
- The user (2026-12-08): no population cap. More creatures in the wild is better for training, so creature losses return creatures to the wild rather than removing them.
- **Still to do in step 1:** creatures lost to the wild after too many fight defeats (returned to the wild, not removed); everyone entering the pits; revives for knocked-out creatures; renaming the pet rules to creatures.

**Done (2026-12-08): fights and the wild.**
- Every owner with a creature on its feet enters the pits (no savings gate, no chance roll); `PIT_RULES.entrySavingsTimes` and `enterChancePercent` are 0 and 100.
- Up to 40 bouts a night (`boutsPerNight`, was 4). Probe over a year in three worlds: pit nights 127–149, bouts about 1,250–1,500 (was about 150). Money exact (drift 0).
- A creature tracks its bouts lost in a row (`Creature.defeats`, saved). A win resets it. At 5 (`defeatsToLeaveWild`) its owner lets it go back to the wild.
- **Not verified:** no test or probe yet shows a release happening. The longest losing run at the end of a year was 4, so the rule is in place but unobserved.
- **Still to do in step 1:** revives for knocked-out creatures; renaming the pet rules to creatures.

**Done (2026-12-08): creature upkeep, pit fees, the wild, and the rename.**
- *(Replaced 2026-12-31: owners now buy by their ratings, and medicine only for hurt creatures; see `ownerShopping.ts`.)* **Daily upkeep, every owner (NPCs; not the player), from the town's creature store:** a revive (5) for each knocked-out creature they carry, which comes back at half health; a food (1) for each creature that's up; a medicine (3) for each creature that's up, as far as the money goes. Kennel boarding (1 a day a creature, existing) is the storage fee. Breeders' pens hold creatures for sale, not for owners.
- **Pits:** entry fees go into the pit's till (both fighters pay in), and the winner's prize (2 fees) is paid out of that till, as far as it has it. Money stays exact.
- **The wild:** an NPC's creature that loses 2 bouts in a row goes back to the wild (`defeatsToLeaveWild: 2`). Since 2026-12-31 only below level 10 (`leavesBelowLevel`), so champions stay and add up. The player's creatures are never released. Probe over a year in three worlds: about 100–140 creatures a year go back to the wild.
- **Rename:** `PET_RULES` → `CREATURE_OWNER_RULES`; the playerFights kind `'pet'` → `'carried'`; report labels and fields are now creature names (`creatureOwners`, `creatures`, `topNpcLevel`).
- **Still to do in step 1:** nothing. Step 2 is quantitative easing; step 3 is extra jobs.

**Done (2026-12-08): quantitative easing (step 2), and what the world test showed.**
- **Diagnosis before building (3 years, 2 worlds, no QE):** depots dry 89–100% of days; shops with empty shelves 70–80% of days from year 2; 22 of 26 farms and 6 of 6 depots had no workers; shops averaged −79 coins and depots −47. Farms held little food, so the chain was short of labour and cash together.
- **What QE does (`QE_RULES`):** a town's printing switches on when 30% or more of its shops have empty shelves, and off below 10%. While on, each farm, warehouse, depot and shop in the town with less than 100 coins is topped up, at most 30 a day each. Printed coins are recorded in `WorldState.moneyPrinted`, and the money check subtracts them, so the check still shows the original stock.
- **Result (2 worlds, 3 years):** money exact (drift 0). Printing switched on and off 22–24 times, and was on for 21–107 town-days. Total printed: about 1,200 and 7,000 coins. It did **not** fix the shelves: shops were still empty 70–80% of days in year 2 and depots stayed dry.
- **Cap test:** raising the daily cap to 300 printed about 2–3 times as much and still left depots dry. So the binding limit is labour at the farms, not cash.
- **Next:** step 3, extra jobs. The essential businesses (farms, warehouses, depots) need staffing to their land, and QE can then top up their payroll if they're short.
- **Tests:** the save fixture gained a kicked-out event (the sample world no longer produces one). The full suite passes except the politician test, still one coin off.

**Done (2026-12-08): farms hire to their land; why they still don't stay staffed.**
- **Change made:** farms hire up to their field capacity every day, not only when they run out of stock. Right after the change, about 50–60% of farms had hands in year 1 (was 2 of 24 farms).
- **Still failing by years 2–3:** farms with hands fall to 10–24%. The cause is in the rules, not the hiring: a farm with one hand loses about 12.7 coins a day on average (its wage is 12), and after 10 losing days it lets its hands go (`fireAfterLosingDays`, `mustLetSomeoneGo`).
- **Tested and rejected:** doubling the farm-gate price (`farmGatePercent` 20 → 40) didn't keep farms staffed (15% by year 3). I put it back to 20.
- **Still to find:** why a farm earns too little per day to pay its hand. Candidates: the warehouses that buy its food have no cash to pay for it (so farms sell on credit or not at all), and a farm's daily harvest is small for one hand. Needs a targeted look at farm sales before any price change.
- **Other fixes:** a shop owner whose only shop is in a removed town is no longer a shop owner (`withoutTowns`), and the business test checks ownership only while the shop is still open.
- **Full suite:** passes except the politician test (still one coin off).

**Done (2026-12-08): utility fees, export fees, and the first port.**
- **Utility fees (`UTILITY_RULES`):** each person who owns a building pays the council every day: 1 coin a home they own, or 25% of the rent for a building with a shop in it (at least 1 coin). Banks and the council pay nothing. Paid as far as the owner's money goes, with no debt carried, like living costs.
- **Export fees (`SHIPPING_RULES`):** each sale to an outside customer (passing trade) costs the shop 2 coins, paid from its till to the nearest port or railroad by road (its own town first). The outside money itself is unchanged (`baseCustomers`).
- **Ports and railroads (`src/simulation/shippingSimulation.ts`):** a hub pays its staff from the fees that day and its owner keeps the rest. It hires one from its town's jobless only while its recent fees cover one more wage (minimum wage), and lets the newest go when they can't. Caps: 50 for a port, 25 for a railroad. Money stays exact: the fees move business → hub → staff or owner.
- **The starting port:** every new world with the east coast's town in it gets a port there (`port-<town>`), anchored to the town nearest the coast. Its owner is someone in that town at or below the world's median savings, not a politician, officer, gang member or prisoner, chosen by the world's seed. The owner is never hired by their own port.
- **If the owner leaves the world,** the port passes to its town's council (owner empty). If its town is removed, the port goes with it.
- **Debts can be saved:** a person's bank balance may be negative (a debt). Gang and business balances still can't be.
- **Map (2026-12-08, `src/world/ports.ts`):** the east port is a pier off the coast's north shore, joined by road to Blackley. A new south coast has a port (pier off its north shore, joined to Copperton). Two railroads come in from the west edge (to Hollowford) and north edge (to Coldley), laid as path for now. The map fingerprint changed, so old saves are gone.
- **Still to build:** the visible ship and its cargo; export-route visuals; black-market imports (see `docs/BLACK_MARKET.md`); creature effects.
- **Tests:** the full suite passes (1987 tests). The two earlier failures went away on the new map. One construction test now checks the brickworks across the whole year, since it closes later.

**Done (2026-12-09): bankruptcy (player and NPCs).** Rules in `src/simulation/bankruptcy.ts`.
- **Insolvent:** a shop's till is in debt and its owner's savings can't cover it. Banks can't go bankrupt; a failing bank is still taken on by someone else.
- **Player:** the business's menu offers "Declare bankruptcy" only when the business is insolvent. It asks first, then the shop closes at the end of the day.
- **What happens (both player and NPCs):** the owner's savings go to the creditors first, as far as they go. The rest of the debt is written off, not passed to the owner. The written-off part goes into `debtsForgiven`, so money stays exact.
- **Ban:** for `BANKRUPTCY_RULES.banDays` (60) the owner can't open or take on a business (`bankruptUntil` on the person, saved).
- **NPCs:** a shop that fails on its own (`hasFailed`) now goes bankrupt too, so NPCs and the player get the same outcome. This replaces the old way, where the debt moved onto the owner's bank to be worked off for the council. Set `BANKRUPTCY_RULES.failureIsBankruptcy` to `false` to bring that back. **Consequence:** debt labour now applies only to debts that aren't written off, so it is rarely used for shops.
- **Events:** a shop closed in bankruptcy is a `shop-closed` event with `bankrupt` and `writtenOff`, and the news says "went bankrupt, X of debt written off".
- **Not yet:** the ban doesn't stop the player buying a business (only NPC openings are checked). Banks and councils can't be declared bankrupt.
- **Tests:** `bankruptcy.test.ts` (7 tests). Full suite: 124 of 124 files passing, 2,120 tests passing, 10 skipped. Probe over 2 worlds × 2 years: no health problems, money exact every day.
