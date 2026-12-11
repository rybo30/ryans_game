# Roadmap history (detailed notes)

This is the old, detailed roadmap, kept for reference: every decision and finding as it was made. The short, current roadmap is `docs/ROADMAP.md`.


## The vision (agreed 2026-12-01)

The simulation is the game. It runs by itself, outside any player involvement, and it never breaks. Everyone follows the same rules: names, traits and starting points are near-random, anyone can do anything, and everyone faces the same struggles.

- **One rulebook, any size.** One small town or a thousand must run on exactly the same code, with no special cases.
- **Built once, then shaped by the people.** The world (a big map of many connected towns, and its population) is generated once, not continually. After that, the NPCs change it themselves: the wealthy expand their towns (new housing, new businesses), and towns overrun by crime or poverty empty out as people leave. It must be possible to add onto the world later.
- **Wealth begets wealth.** As in the real world, the rich get richer: property, rent, investment and building.
- **A closed world.** Nobody and nothing appears from nowhere or vanishes. Money only moves between people, and people only move between towns: someone who leaves one town turns up at the nearest one with what they had. New people are born; people die and leave what they had to someone. Money flows up to the rich and back down through wages (especially building), spending, taxes and the gangs, so the world goes through cycles (towns rise, rot and are rebuilt elsewhere) rather than winding down for good.
- **From farm to city.** Food is grown on rural farms (honest work, decent wages, far from everywhere), smaller homesteads beside the suburbs, and shipped to dense inner cities that depend on the supply chain. The progression from rural to suburb to city is the world's economic hierarchy.
- **Gangs are packs.** Members pay nothing to live, but must provide: a member who stops bringing money in is killed, and a gang with nothing left to squeeze falls apart.
- **Marta's town is the tutorial.** Tin Street, with Marta and its hand-written cast, is a story seed placed into the world to teach the game. Everything beyond it is free range.
- **The story comes last.** Once the world runs on its own at full size, the player's story is built on top of it.

## Where we are

All phases up to and including *Closing the cycle* are complete (see *History*). Phase A steps 1 (the world runner and health checks) and 2 (everything generated, with Tin Street as a story seed) are done, and gangs work as packs. Step 3 was folded into step 4 (the user's decision, 2026-12-01). Phase A step 4 parts 1 to 3 are done: town types and farmland, the town builder, and the world board (counties as rings) in the game. Work moved on to **Phase B step 1, the supply chain**: farms, regional distributors with truck drivers, city-block depots and farm trucks are done. Then landlords (Phase B step 2), the user's choice (2026-12-02) so that rent stays in the world before passing trade is turned down: homes, mortgages and public jobs are done; commercial property is next, then **Phase B step 3, real customers** (limit money from outside the world as much as possible). Then **banks** (2026-12-02, Phase C step 1): the council stops lending, and privately owned banks lend out the towns' savings. Then **the property market** (2026-12-02): people buy and sell buildings among themselves, and rents follow each town. Then **luxury goods stores** (2026-12-02). Next, the rest of the user's plan to give people more to spend on, in this order: **mining towns**, then **manufacturing**, then **construction** (Phase C). Construction is done (2026-12-02): developers put up buildings on empty plots, and towns grow outward by private streets. **Now: Phase D, gameplay** (started 2026-12-03: the player lives in the world and can work), then the story (Phase E), then graphics (Phase F). Hierarchies and relationships moved to Phase G (the user's decision, 2026-12-02).

## Phase A — One rulebook, any size (next)

**Goal:** 1 town and 1,000 towns run on exactly the same code, and the world never breaks.

1. [x] **A world runner and health checks.** Run the simulation without the game, for years of game time, and check every day that nothing is broken: no money appearing from nowhere, no references to people, shops or gangs that don't exist, no impossible states (a worker with no job, a gang member in no gang, a shop with two owners). Report what the world looks like over time (population, wealth, crime) and how long each day takes to simulate. This is the "it never breaks" guarantee, and it measures the rest of Phase A. Built: `checkWorld()` and a daily money ledger (`checkMoney()`), `runWorld()`, `npm run world` (`WORLD_SEEDS`, `WORLD_YEARS`), and a test that runs 8 worlds for 2 years on every `npm test`. 100 world-years (10 worlds × 10 years) ran with no problems at about 0.1 ms per simulated day.

   **Findings from the first long runs** (10 worlds × 10 years, averages): the population grows from 28 to about 64, mostly into gangs (3 → about 47 members), and one gang often ends up squeezing every shop. Total money grows about 30-fold (passing trade brings in more than rent, suppliers and roofs take out), and the richest 10% end up holding about 75% of everyone's savings. Gang members, who pay nothing to live, pile up savings (over 1,000 coins each in one world) with nothing to spend them on, since every storefront is taken. Already changed: drifters only come to a town with a free room. The user's decisions (2026-12-01): gang members keep paying nothing to live ("a dog pack mentality"); a member who doesn't provide consistently is killed (built, see *Gangs as packs* below); and the money problem is solved by a real supply chain (Phase B).

   **Gangs as packs (built 2026-12-01).** Each collection sends two members, the bolder more often. Collecting the money, or punishing a refusal, counts as providing. A member who hasn't provided for 30 days (new members get 30 days' grace) is killed by the gang, the worst first, one a day, and the gang takes their savings. A gang where nobody has provided for 30 days falls apart and its members split the kitty. A gang with nobody free makes no collections, and a gang with no members left ceases to exist. In 10 worlds × 10 years: gangs stay at about 3–4 members (down from about 47), the population holds at about 20, and each world sees about 8 people join gangs, 4 killed and 10 leave each year. Money still grows (the remaining open finding), which Phase B addresses. (The user also mentioned enslavement as an alternative; not built.) The money ledger caught two leaks while this was built: a dead member's savings, and a disbanded gang's kitty, both now accounted for.
2. [x] **Everything generated, with Tin Street as a story seed.** Every town comes from the same generator, with police officers, a council seat and gangs set by ratios (like the storefront rule) instead of a hand-written cast. Tin Street, Marta and her cast become an optional story seed placed into the generated world as the tutorial. The rules never depend on any named person. Built: each town's file has a `profile` (people per home, savings, prices, starting workers, empty storefronts, starting gangs), and `generateWorld()` fills every town the same way, each from its own random stream: one officer per 20 buildings (rounded up), one council seat per 12 (rounded down), councillors owning about a third of the storefronts nearest the road in, starting gangs in houses of their own aiming at the first shop along the street. The Tin Street story seed (`TIN_STREET_STORY`) only names people, a shop and a gang the generator creates anyway. Fully generated worlds (`createWorldState(seed, { story: null })`, or `WORLD_STORY=none npm run world`) run for 10 years with no problems and look like the tutorial worlds.
3. [-] **Towns simulate themselves** (folded into step 4, 2026-12-01). This was plumbing to keep a huge world fast. Rather than a step of its own, step 4 gets a speed check: a generated world of 100+ towns must run years with no problems and a simulated day must stay quick, and whatever turns out slow gets fixed then.
4. [ ] **A generated world of connected towns.** A large map of many towns built from text templates, joined by a road network. Town types (the user's rules, 2026-12-01), enforced by the tests like the storefront rule:

   | Type | Buildings | Farmland | Character |
   |---|---|---|---|
   | **Rural** | fewer than 10 | surrounded by it | mostly honest farm work, decent wages, far from everything |
   | **Suburban** | 10–100 | some (small homesteads) | like Crestview: shops, homes, a little farming |
   | **Urban** | 100+ | none nearby | dense, many shops and jobs, depends on food shipped in |

   Farmland becomes a character in the map text (fields), worked by farm hands and (in Phase B) supplying the shops. Each town file states its type; each type has a default profile that a town only overrides where it's special. The generator builds from templates per type and lays farms out around the cities at a distance, so the world has the shape of a supply chain. **Tin Street becomes a rural farming hamlet** (the user's decision, 2026-12-01): a few buildings ringed by fields, the local farm for Crestview and its neighbours, and the tutorial's starting point. Crestview, the suburb up the road, is a bustling distribution town: it handles the food moving from farms like Tin Street to the towns beyond, and its trade trickles out to its neighbours (the distribution trade itself is built in Phase B). Includes the speed check folded in from step 3. Only the towns near the player are drawn; the rest run in the simulation alone. Includes **the world map**: a high-level view of where the towns are and how the roads join them.

   Parts, in order:
   1. [x] **Town types and farmland** (2026-12-01). Farmland is the map character `f`. Every town file has a `type`, and the tests check the rules above (rural: 1–9 buildings, at least 25% farmland, fields on all four sides; suburban: 10–99 buildings, some farmland but under 25%; urban: 100+ buildings, no farmland). Each type has a default profile (`DEFAULT_PROFILES` in `src/world/townTypes.ts`); a town file lists only what's different. Tin Street grew east and south into a ring of fields (its buildings didn't move, so nothing about its people changed), and Crestview gained two homestead fields.
   2. [x] **Templates and the town builder** (2026-12-01). Building templates are text (`src/world/templates/buildingTemplates.ts`: cottage, farmhouse, house, villa, tenement, stall, shop, hall). `buildTown(seed, type)` (`src/world/townBuilder.ts`) lays out a whole town from its type's plan (`TOWN_PLANS`): a main avenue from the gate, crossing streets, and plots holding buildings, fields or gardens; storefronts nearest the road in; farm towns ringed by fields. Farm towns come out with 1–8 buildings, suburbs 16–60 plots, cities 100–200 buildings. The tests build 60 towns of each type and check every rule (type, storefronts, every door reachable from the gate). `npm run towns` prints them.
   3. [ ] **The generated world: the chessboard** (the user's idea of the layout, 2026-12-01). Done so far:
      - [x] **Roads out on any side.** Towns have `gates`, at most one per side (north and south along the avenue, east and west along the middle street); the first is the main road. Every town's edge must be trees except at its gates (`edgeProblems`). Crestview gained a road east.
      - [x] **The board** (`src/world/worldBoard.ts`). The world is counties side by side, each the same 3×3 pattern (`COUNTY`, editable text): a city in the middle, a suburb on each side, a farm town in each corner. Because the pattern repeats, **the mix of farmland to town stays the same at any size** (the user's point: get the food ratio right on one county and it holds for a million towns). Cities and suburbs are joined to every neighbouring city and suburb (so a city has a road on every side); each farm town gets exactly one road, to a neighbouring suburb or city. Hand-drawn towns keep the roads they were drawn with. Rows and columns are as wide as their biggest town, with a 10-tile gap for the roads. `npm run board` prints a sketch. Built: 9 towns in 47 ms, 81 in 0.3 s, 900 in 31 s (the last needs the speed check, and more town names).
      - [ ] **Into the game.** Tried with one county (9 towns, about 400 people) on 2026-12-01: every health check passed and a day took 1.8 ms, but (1) a city has far more people than jobs (275 out of work on day 1, since each shop hires one worker; within a year 160 people left the world and gangs grew from 6 to 83 members), so cities need work before or alongside Phase B; (2) tests written for the two-town world need a tutorial-world mode (only Tin Street and Crestview populated); (3) the game must only draw the people near the player.
        - [x] **Tutorial-world mode** (2026-12-01): `WorldState.towns` lists the towns a world is made of; `tutorialWorld()` is Tin Street and Crestview, used by the tests about rules. Save v15.
        - [x] **Bigger shops hire more** (2026-12-01, the stopgap until the supply chain): room for one worker per 12 tiles of floor, at most 2 per shop (and only if sales pay for it). On the one-county board, year 1 (3 worlds): 134 workers instead of 70, 56 in gangs instead of 83, 277 people left of 396 instead of 237. Allowing up to 4 per shop gave the board more work still (156 workers, 45 in gangs), but in the tutorial world nearly everyone found honest work and new gangs stopped forming, so 2 it is for now.
        - [x] **Only draw the people near the player** (2026-12-01): someone is drawn once where they spend the day is within 48 tiles of the player, and stops being drawn beyond 72 (`src/npc/nearby.ts`). The simulation runs everyone either way. Gang visits near the player bring in anyone taking part who isn't drawn; NPCs' memories of the player are kept while they're not drawn.
        - [x] **Switch the board on** (2026-12-01): the world is one county, 9 towns (Tin Street and Crestview on their squares), about 390 people, a 246×226 tile map, saves of about 170 KB. Saves from before upgrade to v16, which adds the new towns and their people from the world's seed (`withEveryTown`). In the city, about 120 people are drawn around the player.
        - [x] **Counties as rings** (the user's design, 2026-12-01): each county is 5×5, a city in the middle, a ring of 8 suburbs, and a ring of 16 farm towns, "like a real city". Farm towns at the ring's corners join a neighbouring farm in their county (which then carries two roads), and highways join neighbouring counties through the middle of each shared edge. Tin Street and Crestview moved to squares 1,4 and 1,3. One county: 25 towns, about 920 people, a 472×346 tile map, 5.8 ms a day, saves of about 420 KB. Save v17 drops towns from the earlier board that are no longer on the map (`withoutTowns`) and fills the new ones. Buildings are now looked up by id and by town from an index, which a bigger map needed.
        - [-] Then **Phase B step 1, the supply chain** (farms, warehouses and depots done, see Phase B), as the user described it (2026-12-01): farm hands working the fields in farm towns; regional distributors in suburbs hiring several people; truck drivers moving goods between towns; a small distributor on each city block receiving the trucks and supplying the neighbourhood shops; and shops staffed by their sales.
   4. [x] **The world map** view (2026-12-03): **M** opens a popup of the whole world as it is now (damage and new streets included), one pixel a tile, with the towns named, the player as a pulsing red dot and their businesses in gold.
   5. [ ] **The speed check**: a world of 100+ towns runs for years with no problems, and a day stays quick.
5. [ ] **Storage that grows.** Saves big enough for a large world (beyond the browser's ~5 MB local storage), news kept per town, and enough names for a large population.

## Phase B — A closed world (agreed 2026-12-01)

**Goal:** Nothing appears from nowhere or vanishes: money only moves between people, and people only move between towns, are born, or die. Today some money appears from nowhere (passing trade) and some vanishes (suppliers, rent, roofs), and the long runs show the world's money growing about 30-fold in 10 years. Closing the loop keeps a world of any size stable. A closed population needs many towns within reach, so this comes after Phase A has generated the big connected world. The health checks gain "every person accounted for" alongside the money ledger.

1. [ ] **Farms and the supply chain.** In parts, the user's design (2026-12-01): farms, then regional distributors in the suburbs (several workers each) and truck drivers moving food along the roads, then a small depot on each city block receiving the trucks and supplying the neighbourhood shops, then shops. One kind of goods to start: food.
   - [x] **Farms** (2026-12-01): farm buildings (`b`) in farm towns and suburbs; owners and farm hands; the harvest grows from the fields; shops buy from their county's farms instead of the invisible supplier; farm jobs follow the demand for food (see WORLD_SIMULATION.md, *Farms*). Save v18.
   - [x] **Regional distributors and truck drivers** (2026-12-01): warehouse buildings (`w`) in every suburb; their owners and truck drivers carry food from the county's farms to the shops along the roads, limited by how much road a driver covers in a day; farms sell to them at 15%, shops buy at 25%; a shop buys from its own town's farm first (see WORLD_SIMULATION.md, *Warehouses and truck drivers*). Trucks aren't drawn on the map yet. Save v19.
   - [x] **City-block depots** (2026-12-02): depot buildings (`d`) on every city block with shops; they buy from the warehouses, and their owner and hands cart food to the shops nearby; farm-gate price raised to 20% (the user's decision); warehouses and depots price off their town's cheapest prices (see WORLD_SIMULATION.md, *City-block depots*). Save v20.
   - [x] **Farm trucks** (2026-12-02, the user's design): farms hire drivers to bring their food to the warehouses; warehouse owners no longer drive, they hire drivers. About 43 drivers in a county (from 7). Save v21.
   - [ ] **Trucks on the map** (later; the user is happy for drivers to be simulated only for now): draw the trucks driving the roads to the warehouses and depots.

   The original description: Shops buy their stock from farms instead of an invisible supplier. Rural farms grow most of the food and offer plenty of honest, decently paid work, but they're far from everywhere. Suburbs have small homesteads that supply their local shops. Inner cities have no farmland and depend on food shipped in along the roads. Suburbs can take part in the supply chain too (homesteads, and the businesses that move food). Crestview is the first distribution town: Tin Street's farm produce goes through it to the towns beyond.
2. [ ] **Landlords.** Homes, storefronts and farms are owned, and rent and the roof part of living costs go to their owners. The user's design (2026-12-02): councils own everything at the start; homes are bought on a 4-coin-a-day mortgage (3 payments saved to buy), worth more where shops do well and less where gangs are; 7 missed payments and the home goes back; storefronts priced at a year's rent / 50%, also bought on a mortgage; the councils' money pays for public jobs.
   - [x] **Homes, mortgages and public jobs** (2026-12-02; see WORLD_SIMULATION.md, *Homes, mortgages and councils*). Save v22.
   - [x] **Commercial property** (2026-12-02): storefronts, farms, warehouses and depots bought from the council on a mortgage at two years' rent; their rent goes to the owner. With it, the user's three changes: council jobs capped at 1 per 10 residents, councils feed their homeless from what they have spare, and rents halved. Save v23.
   - [x] **Sales tax and repair crews** (2026-12-02, the user's decisions): shops pay their council 1 coin per item sold; council crews repair wrecked buildings, the owner paying half to the council. Councils keep about 230 public jobs in a county. No property tax (the user: no taxing what people already own).
3. [ ] **Real customers.** Passing trade "from outside" is replaced by real people: travellers along the roads, and city folk buying from farther afield.
   - [x] **Passing trade is a switch** (2026-12-02, the user's rule: on or off, and if on, only the least that keeps the world afloat). Off, the world collapses (money pools with the few who save it, and nothing brings it back down), so it's on at 3 customers a shop a day (half of before), the least a county stays healthy on. See WORLD_SIMULATION.md, *Passing trade: on or off*.
   - [x] **The council's allowance** (2026-12-02, the user's design): councils share what they have beyond a week's wages among their poorer half (below the town's median savings, or 30 coins), up to 6 coins a day each; coming of age every 10 days per county. With passing trade off, the world now declines slowly instead of collapsing.
   - [ ] Switch it off for good, once money flows back down from savers (the rich spending, investing and building: Phase C) and people have more to spend on than food.
4. [x] **A closed population** (2026-12-02, the user's design): nobody leaves or arrives; people move between towns (to work, or the nearest town with a room); one person per county comes of age every 20 days, with no money. See WORLD_SIMULATION.md, *A closed population*. Someone who leaves a town walks to the nearest town by road and arrives there with only what they had. Drifters stop appearing from nowhere; towns with work pull people in from neighbouring towns. People drift from town to town looking for work or a gang, save up, and buy shops, property or farms, and the rich can go into politics.
5. [ ] **Births, and death with inheritance.** Families in towns that are doing well have children, so the population renews itself from within; people who die (of old age, or killed) leave what they had to someone.

## Phase C — Wealth begets wealth

**Goal:** The rich get richer, and the world changes shape as they do.

The user's direction (2026-12-02): satirise capitalism, not a council-run economy. Councils keep sales tax, public jobs and the allowance, but private businesses (banks, landlords, shops) run the economy. And food is the only thing anyone can buy today, so the rich have nothing to spend their money on: new layers give them something, one at a time, each built the way food was (source to shop first, the middle steps after).

1. [x] **Banks** (2026-12-02, the user's design; see WORLD_SIMULATION.md, *Banks*). A bank in every suburb and city, owned and run by an ordinary person (anyone with the money can take over a failing one), with tellers. Everyone's savings beyond 100 coins go into the nearest bank; depositors earn nothing. Buyers borrow the whole price of a building from the bank, which pays the seller at once; they owe 15% on top, paid off daily; 7 missed payments and the bank takes the building and lets it until it sells again. The bank lends only above a 20% reserve. Prices lowered (homes 200, business buildings a year's rent). Save v24.
2. [x] **The property market** (2026-12-02, the user's design; see WORLD_SIMULATION.md, *The property market*). Without it, every building was sold by the council in the first year and then never changed hands. Now rents follow each town (more people than its homes were built for push them up, people leaving bring them down, and so do the shops' fortunes and the gangs); a building is worth 30 days of its rent (the user's change; it was a year); buyers offer within 15% of the value and owners sell only for at least 10% more than it's worth (and enough to clear their loan, paid off in full, interest and all); the council sells what it still owns at half its value; anyone with 20% of the price saved can buy as many buildings to let as they like.
3. [x] **Luxury goods stores** (2026-12-02; see WORLD_SIMULATION.md, *Luxury stores*). One in every suburb and two in every city, making their own fine goods in the back for now; people with savings above 200 spend 1% to 25% of the excess a day, more the more ambitious and bold they are; a competitor opens when a town's stores all do very well. **Known problem, the user's decision to leave it (2026-12-02):** the goods cost nothing but wages to make, so the store owners become the new rich (richest tenth 66%, from 50%). Mining and manufacturing should fix it: stores will pay for materials, and the margin will go to miners and factory workers.
4. [ ] **Mining towns and manufacturing** (the user's design, 2026-12-02, built in parts; see WORLD_SIMULATION.md, *Mining towns and factories*): mines dig raw materials and sell them to factories in small suburbs, which make goods that the luxury stores of the other suburbs and the city buy. Three lines: gold (rings, pocket watches; jewellers), silver (cutlery, candlesticks; silversmiths), gems (necklaces, brooches; gem dealers).
   1. [x] **The map** (2026-12-02): in each county, one generated farm town for each material is a mining town (barns are mine heads, door `m`; fields are quarry, `q`), and the three smallest generated suburbs each have a factory (door `k`), one per material. The hand-drawn towns are never picked. The buildings stand empty for now.
   2. [x] **Mines, factories and stores** (2026-12-02, one step, since none works without the others): mines dig and store their material with truck drivers of their own, like farms; factories buy it from their county's mines and make goods, with makers and drivers; every luxury store sells one line and buys from its line's factory instead of making its own. Owners kept about 90% of what's spent on luxuries (wages about 8.5%), so the richest tenth rose to 79% (from 68%).
   3. [x] **Labour per piece** (2026-12-02, the user's choice): 1 unit a day per miner, 1 piece a day per maker, and mines and factories hire while one more worker brings in more than their wage. About 100 more jobs in the chain; the richest tenth fall to 73%.
   4. [x] **Price competition** (2026-12-02): luxury stores undercut each other within a town (towards cost plus 20%), buyers lean to the cheaper, and a store that sells out wins back its cuts up to list. Little effect yet with one or two stores a town; waits on construction.
   6. [x] **Gangs squeeze the rich; owners bid for workers** (2026-12-02, the user's design and choice): owners pay gangs from their savings, demands are weighed against a share of the owner's fortune, and a business that can't find anyone raises its wage offer. Richest tenth 57% by year 5 (from 69%).
   7. [x] **The rich buy going businesses** (2026-12-02, the user's design; about 19 sales a county a year): value = average daily profit ÷ a required daily return (the banks' loan rate a day + a market risk premium from the share of businesses losing money, scaled by the buyer's nerve); owners sell when the offer beats their own valuation by an attachment premium.
   5. [ ] **Gangs as a career, not only a last resort** (the user, 2026-12-02): poor workers weigh their low fixed wage against a gang's share of what it squeezes from businesses doing well; members save, buy property and businesses, then the next one. The user's decisions: low-paid workers weigh it too, not just the desperate; a gang member who buys a business stays in the gang, and it's a front their own gang never squeezes; anyone may own more than one business.
      1. [x] **Workers weigh the gang life** (2026-12-02): about 1 in 10 a day compare their wage with a gang's real recent share; if the share beats the whole wage, the ruthless and bold may walk out and join (or form a gang). About 90 in gangs, few jobless, richest tenth 67%; population about 734 after 3 years (from 846), from gang killings.
      2. [x] **Gang fronts** (2026-12-02): gang members buy buildings to let and open or take on businesses, staying in the gang; no gang squeezes a gang member's business; members who own something are never killed for not providing.
      3. [x] **Anyone may own several businesses** (2026-12-02): owners may open or take on another; they stay where they live. Few empty buildings come up, so this matters more once construction and investing exist.
5. [ ] *(Merged into step 4.)*
6. [ ] *(Idea, the user, 2026-12-02; not yet planned in detail.)* **Forced labour and black-market goods:** instead of killing members who bring nothing in, a gang puts them to work unpaid, making illicit, unsafe versions of goods for creatures (healing and revival), sold off the books: a new income for gangs, fewer deaths, and, with no wages, a bigger margin than any honest business. Needs creature goods in the stores first.
7. [ ] **Investing.** Anyone with money (not just politicians) buys struggling businesses, property and farms, and builds up several. Loans for opening businesses.
8. [ ] **Construction, which pays.** The user (2026-12-02): physically build new buildings into the towns, growing and shrinking the market; shady builders tied to organised crime. Building is how wealth flows back down: the rich pay builders to put up homes, businesses and whole new towns. Towns have empty plots. When homelessness and unmet demand pile up, the wealthy build housing and businesses on them, and the town grows on the map. Towns overrun by crime and poverty empty out and decay.
   The user's decisions (2026-12-02): buildings go up on empty plots first (towns growing outward with new streets is later); rich developers commission them when the expected rent pays, by the same return formula as buying a business; builder firms are businesses that hire builders and are paid per job (gangs can run them as fronts); developers follow the money (storefronts where businesses earn well, homes where people sleep rough or rents are high); a plot becomes a fenced building site while it's built, then the finished building.
   1. [x] **Plots and buildings put up on them** (2026-12-02): generated towns record their gardens as empty plots (53 in the world, in 14 of 25 towns); the world remembers what's been built on them (`built`), and those buildings count like any other: homes for newcomers, rents, empty storefronts to open, property to buy. The game draws them on the map. Nothing builds them yet.
   2. [x] **A stone line for the builders** (2026-12-02; the user chose a new line over reusing gold, silver and gems): in each county one more farm town is a stone quarry and one more small suburb has a brickworks; quarries sell stone to the brickworks like any mine and factory, and bricks never go to the luxury stores. Save v27 regenerates any town whose buildings changed.
   3. [x] **Developers, builder firms and building sites** (2026-12-02, the user's design): builders buy bricks from the brickworks; a building costs a load of bricks per 5 tiles, each charged at the bricks plus a builder's day, with a 25% margin; developers build where a home or storefront is wanted and the rent it brings, over their required return, beats the cost. Sites show as a fence round dug ground. About 35 buildings go up in a county's first year, most of its 53 plots by year 5; the richest tenth hold 50% by year 5 (57% before).
   4. [x] **Towns grow outward** (2026-12-02, the user's design): each generated town keeps meadow below its last street for the streets it may grow by (a farm town 1, a suburb 2, a city 3), so the map never changes size. Once a town has no plot left and a building is wanted, a private developer pays builders to lay its next street and owns its plots; anyone else building there pays them for the land. By year 5: about 127 buildings put up (40 without growth), 191 shops, about 824 people, the richest tenth 49%, almost nobody sleeping rough.

## The order from here (the user's decision, 2026-12-02)

The economy works and the world can grow, so the next work is what the player sees and does: **gameplay, then the story, then the graphics**. Hierarchies and relationships wait until after those. They're good features, but right now they don't make the world more stable or more expandable, and they don't feed into anything the player does yet. Once there's gameplay for them to touch, they'll matter more.

## Phase D — Gameplay

**Goal:** The player joins the world as one more person and can do what NPCs do, inside the same rules.

The user's approach (2026-12-03): build the story by playing the simulation. Put the player fully into the world first (a job, squeezing shop owners, buying buildings, running a store), play it, and let what turns out interesting decide the storyline (Phase E).

- [ ] The player can take any role: work, open a business, join a gang, offer protection, invest, build. In slices:
  1. [x] **The player is a person in the world, and can work** (2026-12-03). The player is `world.people.player`, living by the same rules as everyone (wages, food, rent, banks, the allowance, being let go), but the simulation never chooses for them. They start like anyone coming of age in Tin Street: no money, a room if there's one, otherwise sleeping rough. Talking to any business owner offers *Ask for work* (answered by the same hiring rules owners use at closing time, with the reason if not) or *Quit my job*. The corner shows the day, the player's money and their work; the morning notice shows how their money went. See WORLD_SIMULATION.md, *The player in the world*.
  2. [x] **Threats and gangs** (2026-12-03, the user's design). Walking up to anyone gives *Talk / Threaten / Mob up / Never mind* (and *Ask for work* or *Quit my job* with a business owner). Threatening an owner offers *Demand a job* (always works: one more on the staff, nobody fired) or *Extort for cash* (what a gang would ask, from the till then the owner's pocket); threatening anyone else robs them of the cash on them. *Mob up* joins their gang, recruits them into the player's, or starts a new gang with them that the player names. The player can lean on people alone or in a gang; a gang throws out a player who brings nothing in for a month, never kills them. See WORLD_SIMULATION.md, *The player's threats and gangs*.
  3. [x] **Owning businesses** (2026-12-03, the user's design). *Make an offer* buys a business outright at its owner's asking price, or a 25% share of its daily profit as a silent partner. Threatening an owner adds *Demand a cut* (a share for nothing) and *Force a sale* (half the asking price); the owner may hold out, and is likelier to give in each time the player has leaned on them before. The player's businesses pay them at closing like anyone's, and nobody buys them out from under the player. See WORLD_SIMULATION.md, *The player's businesses*.
     - [x] **Bank loans for businesses** (2026-12-03, the user's design, after the SBA's 10% down): pay cash, or put 10%, 25% or 50% down and borrow the rest over 100, 200 or 300 days. The bank lends only if what the business (or share) makes covers the daily payment; the payment comes out of the player's savings every day, and 7 missed in a row lose it to the bank.
     - [x] **Creature powers as a threat** (the user's idea): using a creature's power near a business brings its owner running to pay up, as if extorted.
     - [x] **Real damage, distressed sales, cheaper businesses** (2026-12-03): the power wrecks businesses it reaches (shut until repaired; repairs now take 3 days for everyone), a wrecked business sells cheap, and businesses are valued at a few weeks' profit (one making 30 a day: 800 to 1,000 coins). Loans run 30, 60 or 90 days.
     - [x] **Your businesses** (2026-12-03): **B** opens a panel of what the player owns, their shares and loans, the expected cash flow a day, and what needs attention (wrecked, losing money, or weak). The corner shows the cash flow. Next, the user's idea: selling a business, and changing how one is run.
     - [x] **Media companies; no jail** (2026-12-03, the user's idea): a bad name is the cost of crime, and anyone can pay a media company to clean it (40 off for about 96 coins). Nobody goes to jail; fines are 15. The player uses I in the businesses panel. See WORLD_SIMULATION.md, *Media companies*.
     - [x] **Selling** (2026-12-03, the user's design): from the businesses panel, S sells a business or share to one of the 3 best bidders in its county (each bids its worth to them less 10%), paying off any loan in full first; investors with nothing to buy outright send offers for the player's businesses, good for 2 days. Offers came on about 15–65% of days for a player with 4 businesses, at fair value (below the attached owner's asking price). See WORLD_SIMULATION.md, *The player's businesses*.
     - [x] **Buying buildings** (2026-12-03, the user's design): P in the B panel buys a home or business building in the town you're in (cash or 10/25/50% down), L lists yours to raise a tenant business's rent (up to 300%) or sell (best of 3 bids, or an NPC's 2-day offer). See WORLD_SIMULATION.md, *The player's businesses*.
     - [x] **Running a business by hand** (2026-12-03, the user's design: from the B panel, remotely): R in the panel sets a shop's or luxury store's price, the wages, and hires or lets go; whatever isn't set, the manager decides. See WORLD_SIMULATION.md, *The player's businesses*.
     - [x] **Repairs by builder firms** (2026-12-03, the user's design): owners pay a private builder firm the whole repair (75% of the old full cost) load by load instead of half to the council; the county wants a firm when it has none free. Council treasuries about 38% lower; the richest tenth unchanged in NPC-only worlds. See WORLD_SIMULATION.md, *Repairs by builder firms*.
  4. [ ] Buying buildings (homes and business buildings, on a bank loan).
  5. [ ] Opening a new business, and running one by hand (prices, wages, staff).
- [ ] Consequences never mean waiting (no jail time for the player; fines and reputation instead).
- [ ] Creatures in the living world: how they fit the economy and the player's life outside battles (to plan with the user).

## Phase E — The story

**Goal:** A story built on top of the world, using what the world actually does.

- [ ] Marta's town as the tutorial.
- [ ] Storylines and subplots drawn from what the world actually does.

## Phase F — Graphics

**Goal:** The same simple, retro, top-down 2D look, with a little more detail everywhere. It must be our own look, not a copy of any existing game. (The user, 2026-12-02.)

- [ ] Plan the look with the user, then replace the code-drawn placeholder shapes one kind at a time (ground and roads, buildings, people, creatures).

## Phase G — Hierarchies and relationships (after gameplay, story and graphics)

**Goal:** Gangs, police and politics become organisations with ranks, territory and power over each other.

1. [ ] **Relationships.** The user's picks (2026-12-02): grudges and revenge only, for now. People hold grudges against whoever wronged them (a boss who fired them, a gang that squeezed their shop, the officer who arrested them), and act on them (tipping off the police, steering their gang at an old boss). No family, friends or inheritance yet.
2. [ ] **Gangs.** Leaders and lieutenants, territory across towns, and wars between rivals.
3. [ ] **Police.** A force per town with ranks and a chief; joining the police is a career (limited badges, an entry fee or a politician's backing); corruption.
4. [ ] **Politics.** Council seats and a mayor; seats are bought or won; politicians appoint police chiefs; gangs pay politicians, who order officers to look the other way.

## Phase H — Let it run

**Goal:** The full-size world runs by itself.

- [ ] Generate the big world with its random people and connected towns, run it, watch it, and tune it until it stays interesting without breaking.

## Phase I — Multiplayer and community hosting (later)

- [ ] Decide the multiplayer model and player authority rules.
- [ ] Add a dedicated authoritative server, with the shared world state persisted on it.
- [ ] Synchronise player movement and interactions.
- [ ] Add access rules, permissions, moderation and grief protection.
- [ ] Test world backup, export and restore; evaluate self-hosting.

## Ideas not yet scheduled

- Other deaths (old age, gang wars). Gangs already kill members who don't provide.
- Enslavement as an alternative to killing (the user's idea; not built).
- Health, injury and hospitals; courts and justice beyond fines and the cells.
- Creature breeding, trading and expanded abilities.
- A longer world day (night currently lasts about 18 seconds of a 2-minute day).

---

## History (completed, for reference)

### 2026-12-11: the player's develop menu

- The user's choices: walk up to the plot (not a list panel); pick the builder firm from a list (not automatic); build even when the town doesn't want it, with a warning. Laying new streets isn't offered to the player. A firm owner choosing its job order comes next.
- The rules are in `simulation/playerDevelop.ts`, the menus in `npc/developMenu.ts`. To keep the player on NPC developers' code, the town's demand for a building (`buildingDemand`) and a load's price (`loadPriceOn`) moved from the day in `world.ts` into `constructionSimulation.ts`; NPCs behave as before. The player's site is an ordinary `BuildingSite`, so the day's building work lays it, charges them, and hands it over.
- The player must have the whole cost saved before work starts, so a site isn't left half built. Floors follow "out, then up": only in a town with no plot or street left.
- Checked in the running game: the prompt on a plot, the plot menu, the firm list (with the player's own firms), the fenced site, and "Build 2 floors on top" at Marta's shop.
- Four tests already failed before this change (save upgrade, gang-house money, shipping hub wages, market cash after a day); they still fail and need looking at.

### 2026-12-11: walking up to a high-rise

- The user asked to see the whole building by walking up to it. The sign shows the floors ("Shop · 5F"), and Space lists every storefront and home (`floorsMenu`, `homeMenu` and `highRiseOf` in `npc/storefrontMenu.ts`), 8 to a page. Storefront and business menus inside get "Back to the floors", and buying a floor's unit says "this storefront" or "this home".
- Checked in the running game with a save made at Marta's shop, which had grown to 3 floors by day 10: the sign, the prompt, the floor list, a floor 3 storefront, going back, a home, and buying it.

### 2026-12-11: high-rises in the simulation

- The user's design: floors go on top of storefront buildings, never replacing them. Odd floors hold 1 storefront, even floors 2 homes, with no limit. Floors go up in even batches by kind of town (2, 4, 6). The owner builds up for free; anyone else buys air rights. A town builds up only once every plot and street is taken.
- Floors are buildings worked out from their id (`…/floor-3`, `…/floor-2-a`), like plot buildings, so homes, rent, shops and sales work on them unchanged. A batch going up is a site `…/floors-2-5`.
- Bug found by the world report and fixed: towns built up while a street was still being laid.
- Two tests made the wrong assumptions and were corrected: someone who cleans their name at a media company can be hired the same day, and a worker can be hired back the same day by the business they left. The tutorial world now grows up, so it's bigger, and one test got a 60-second time limit.
- Year 3, 2 worlds: 66 streets and 39 high-rise units per world, 659 workers, 66 in gangs, 55 can't afford food, richest 10% 49%.

### 2026-12-10: room to grow

- The user chose "out, then up" over a map that grows as the game runs. Towns keep meadow for 4, 8 and 12 new streets (farm town, suburb, city), and high-rises take over once it's used up.
- The board moved into `worldSquares.ts`. Reserves, the coast, the cave, the volcano ledges and the mine levels are now placed from their board square, so the map stays right when towns change size. With the old street numbers, the map comes out tile for tile as before.
- Save v30 regenerates farm towns whose buildings moved. The world report now counts streets laid.
- Year 3, 2 worlds: 70 streets laid per world, 425 buildings, 693 workers, 36 in gangs, 73 can't afford food, richest 10% 52%.

### 2026-12-10: the economy rebuild, all industries and housing on the chain engine

- Food went onto the engine first (commit 7798b00). Luxury, building, clothing, taverns and barbers followed, with the living wage and gangs bidding for members (commit 3e0fc8a). Housing upkeep came last (commit a571c14).
- The user's decisions:
  - wants split food 40 / jewellery 20 / clothing 20 / taverns 10 / barbers 10;
  - no wage cap;
  - a living wage above the cost of living;
  - each farm grows one crop, and the new businesses open in storefronts;
  - a haircut costs at most 5;
  - gangs bid like employers and target the living wage;
  - owners pay only the upkeep share of rent, and rent follows how full homes are;
  - growth should be endless, with high-rises where there's demand.
- Results at each step are in `docs/ECONOMY_ENGINE.md`. Next: endless streets, then high-rises, then a player "develop" menu.

Details of each decision are in `docs/TECHNICAL_ARCHITECTURE.md` (the decisions log) and `docs/WORLD_SIMULATION.md`.

- **Phase 0, foundation (2026-11-29).** TypeScript + Vite + Phaser project, build and type-check scripts, setup instructions.
- **Phase 1, first playable slice.** A tile map typed as text, a player with four-way movement, camera follow, collision.
- **Phase 2, a living place.** Marta Quill, the first NPC, with conversations and memory.
- **Phase 3, creatures.** Dragon, Sharky and Rhino; wild encounters, turn-based battles with type matchups, recruiting with food scraps, Marta healing; a creature's big move destroys map tiles outside battle (Q).
- **Phase 4, persistence.** Versioned, validated saves with migrations (now v13), autosave, export/import backups.
- **Phase 5, the first autonomous loop.** World days (2 minutes each), Marta running her shop by weighted, seeded decisions; the Town news panel (N).
- **Phase 6, an interconnected society (2026-11-30).** Shared food market rules and bank accounts; the Tin Street Crew's protection racket; Officer Pike selling protection and taking bribes; Councillor Voss buying struggling shops; everyone made one kind of person with a role; living costs, scarce minimum-wage jobs, hiring and firing, and new owners cutting pay.
- **Expanding the map (2026-11-30).** Buildings found in the map text (storefront `s` and home `h` doors, one storefront per 4 buildings); towns as separate text files joined into one continuous world (Crestview, the richer uptown, north of Tin Street); people generated from buildings; townsfolk on the map dressed by role; daily life (walking to work, wandering, home at night).
- **Closing the cycle (2026-11-30 to 2026-12-01).**
  1. Fixed personality traits; the broke turn to crime, join gangs for a share of the takings and a free bed, or band together as new gangs that go after the richest unclaimed shops.
  2. Consequences: notoriety that keeps people from honest work, arrests, fines and the cells; honest Officer Hale (Crestview) and bent Officer Pike (Tin Street).
  3. Gang visits staged on the street from a preview of the day, with speech bubbles.
  4. Money that goes round (townsfolk are their shops' customers); shops close for good when they fail, and anyone with savings can open one.
  5. People come and go with the work: the broke may leave town, and newcomers arrive for jobs nobody can take or for a fresh start.
