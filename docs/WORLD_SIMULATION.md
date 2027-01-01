# World Simulation

## Purpose

The world simulation is the system that makes the game feel like an autonomous society rather than a collection of static NPCs and scripted quests.

It should create believable chains of cause and effect. NPCs and organizations pursue goals under constraints. Their choices change the world, and those changes become inputs to later decisions. The player can alter those conditions through action.

This is a long-term design goal. The first playable prototype should not attempt to simulate an entire society.

## Core principle: incentives, state, and probabilities

NPC behavior should be driven primarily by ordinary game logic:
- Current state and circumstances.
- Goals and needs.
- Personality traits and risk tolerance.
- Resources, wealth, and available options.
- Relationships, loyalties, and rivalries.
- Faction interests and institutional pressures.
- Perceived risk, possible reward, and likely consequences.
- Recent events and the NPC's knowledge of them.

A decision can be represented as a set of possible actions with scores or probabilities. The simulation evaluates the context, chooses an action, and records the result. Player actions modify the state and therefore influence future decisions.

The game should not rely on a separate language-model call for every NPC. Use deterministic rules, utility scores, weighted probabilities, state machines, and event-driven logic. This is easier to test, cheaper to run, and more predictable.

## Example feedback loop

A possible chain:

1. A gang needs money and pressures a business for protection payments.
2. The business owner weighs payment, refusal, relocation, private protection, and reporting the gang.
3. The gang's response depends on its resources, leadership, rivals, and perceived risk.
4. Police decide whether and how to intervene based on evidence, staffing, loyalties, corruption, fear, incentives, and political pressure.
5. Politicians respond to public reaction, donors, alliances, elections, and opportunities.
6. If violence damages property, business operations and property values change.
7. Owners, investors, politicians, gangs, and residents respond to those changed conditions.
8. The resulting changes affect future decisions and may create new conflicts or opportunities.

The player may intervene at any point: protect the business, join the gang, investigate the crime, accept a bribe, expose corruption, buy property, or pursue another option. Each action changes the world state and future possibilities.

## Simulation entities

Over time, the simulation may model:
- Individual NPCs and their relationships.
- Gangs and other factions.
- Police departments and individual officers.
- Political offices, candidates, and administrations.
- Businesses, owners, employees, and customers.
- Properties, buildings, and neighborhoods.
- Creature populations, ownership, breeding, and ecology.
- Players and their relationships with the world.

Do not implement all of these at once. Add a system when gameplay needs it and when its inputs and outputs can be clearly defined.

## NPC decision model

A useful conceptual NPC record may include:
- Stable ID and identity.
- Occupation, faction, and role.
- Personality traits and priorities.
- Needs, goals, and current plan.
- Wealth, income, assets, and obligations.
- Relationships and reputation.
- Health and relevant abilities.
- Location, schedule, and current activity.
- Knowledge of relevant events.
- Decision history needed for debugging or gameplay.

Not every NPC needs every field at the beginning. Start with the smallest model that supports the current feature.

A decision system should:
1. Identify relevant circumstances.
2. Generate a small set of plausible actions.
3. Score actions using goals, traits, resources, relationships, risks, and rewards.
4. Select an action using a controlled random process where appropriate.
5. Apply the state changes.
6. Record a meaningful event.

## Randomness and reproducibility

Use a seeded random-number generator for simulation decisions. A seed allows a test or bug to be reproduced. Randomness should create variation, not make outcomes inexplicable.

Prefer probabilities influenced by visible factors over arbitrary coin flips. For example, an officer's likelihood of accepting a bribe might depend on the offered amount, salary, greed, fear, loyalty, ambition, detection risk, and pressure from superiors.

Players should be able to understand important outcomes after the fact, even if they cannot predict every NPC decision.

## Time and performance

Do not simulate every NPC every frame. The game should use a suitable mix of:
- Real-time updates for nearby actors and immediate gameplay.
- Scheduled or discrete simulation ticks for broader world activity.
- Event-driven processing when something important changes.
- Catch-up calculations when a world has been offline.

The simulation should be designed so that inactive distant areas do not consume unnecessary processing. The world time rate and offline progression rules remain to be decided.

## Event history and observability

Maintain a world event history for important actions and state changes. This is useful both for player-facing history and for development/debugging.

An event should ideally record:
- What happened.
- When it happened in world time.
- Which entities were involved.
- Where it happened.
- The important cause or factors, where appropriate.
- What state changed as a result.

Example: "Business owner refused a protection demand; gang intimidation risk increased; police investigation opened after a witness report."

Avoid logging every trivial movement. Record meaningful events that help explain how the world changed.

## Simulation boundaries

Keep simulation rules separate from rendering and user interface code. The same core rules should be reusable by a local single-player runtime and, later, a multiplayer server.

In multiplayer, the server must be authoritative for shared world state and important decisions. A browser client should not be trusted to decide outcomes that affect other players.

## Development sequence

A sensible long-term sequence is:
1. A small deterministic world state and a single NPC.
2. NPC goals and a simple decision loop.
3. Relationships and reputation.
4. A small business/faction interaction.
5. Event history and reproducible simulation tests.
6. A limited economic or property feedback loop.
7. Additional institutions and factions.
8. More advanced time progression and offline catch-up.

Each stage should be playable or testable before adding the next.

## People and careers (agreed 2026-11-30)

Every NPC in the simulation is the same kind of thing: a person with money, a home, a role and a personality. A role is something a person *has*, not something they *are*, so anyone can change careers when their circumstances change. A shop owner who is bought out is not a special case; they become an ordinary person who has to find a way to live.

**The person.** Each person has:
- **Money:** their own bank, kept apart from any business or organisation they belong to.
- **Living costs:** a daily cost for food and a roof. This pressure drives career changes.
- **A home:** rented, owned (for example, the flat above their shop), or none. Being homeless is cheaper, but it closes doors (see barriers).
- **A role:** unemployed, worker, shop owner, gang member, police officer or politician. The role decides where their income comes from and what they do each day. Owning a business is separate from the role: a politician can own a shop.
- **A personality:** a few fixed traits set when the person is created, such as ambition (wanting more than survival), ruthlessness (willingness to hurt or betray) and perhaps nerve (risk tolerance). Two people in the same situation can choose differently.

**The career decision.** When a person's situation changes (they lose their income, their savings run low, or at a periodic check), they score each role they are eligible for, with the same weighted-choice approach as every other decision: expected income times how well the role suits their personality. Then they pick one.

**Why people end up where they do.** This is the intended shape of the society, and it should emerge from the rules rather than be scripted:
- **Gang** is the default for the desperate. Surviving pushes most people towards crime, and criminals who stick together become a gang. It is the easiest path to enter.
- **Police** attract the particularly corrupt (high ruthlessness), because an officer can take money from both sides.
- **Politicians** are the most ambitious. They make the most money and are indirectly behind the most corruption without extorting anyone directly. They profit from what gangs and police do to owners: buying businesses cheap, paying gangs off, and paying for their own protection.
- **Legitimate work** exists but is scarce and badly paid. Jobs exist only as long as a business can afford wages, and wages barely cover living costs. When jobs disappear, crime becomes the rational choice.

**Organisations hold the barriers.** The gang, the police force and the council each have members and their own rules for letting people in, so barriers come from scarcity and gatekeepers:

| Path | Barrier |
|---|---|
| Gang | The gang must accept you, which it does when it can use more hands. A low bar. |
| Police | A limited number of badges. Joining costs an entry fee, or the backing of a politician (who therefore controls appointments). |
| Politics | A large sum to run for or buy a seat, and few seats. Only people who already have money get in. |
| Legit work | A business must have an opening and be able to pay the wage. |

**The intended story path** (example): a worker is employed at a shop. A politician buys the shop. The new owner fires the worker or cuts their pay. They can't cover their living costs, lose their home or fall into debt, and join the gang.

**Starting population.** Worlds start with a small seeded cast of varied backgrounds and personalities (a few gang members, an officer, a politician, workers, drifters), not everyone at zero, so every path is occupied from the start. Newcomers (like a bought-out owner) enter with whatever they actually have: an ambitious owner who sold for a good price might go into politics rather than the gang.

**Living costs and jobs (built 2026-11-30).** The numbers are in `WORK_RULES` (`src/simulation/workSimulation.ts`):
- Everyone pays 6 coins a day for food and a roof, or 2 while homeless, as far as their money goes. Savings never go below zero.
- The minimum wage is 8 coins a day, so a minimum-wage worker saves about 2 coins a day. Nobody may pay less, and nobody pays more than 10.
- An owner remembers the last 7 days of profit (after rent and wages). After a full week averaging at least 16 coins a day (twice the minimum wage), they take on someone looking for work, chosen at random. The wage is the minimum plus 10% of the average profit above that line.
- Each worker brings in 20% more customers, so a worker roughly pays for themselves. Bigger shops hire more people: a shop has room for one worker per 12 tiles of floor (its building's width times height), at least one and at most two. A farm stall has room for one; a town shop, a Crestview shop, a market hall or Marta's shop for two. An owner only takes on another worker if the last week's profit, after the wages already paid, clears the hiring line, so the second job depends on sales. Jobs are still scarce in a small town.
- After 3 losing days in a row, if the till and the owner's savings wouldn't cover the wages for 10 days, the owner lets the newest worker go. A rich owner can carry losses for a long time.
- A new owner owes the old staff nothing: wages above the minimum are cut to it, and workers are kept only while recent profits cover their wages.

**Turning to crime (built 2026-11-30).** The numbers are in `CAREER_RULES` (`src/simulation/careerSimulation.ts`):
- Everyone has fixed traits from 0 to 1: ambition, ruthlessness and nerve. Ruthlessness is used so far.
- Someone out of work with under 3 days of living costs is struggling, and on about 1 day in 5 rethinks: keep looking for work (weight 1 + 3 × (1 − ruthlessness)) or turn to crime (0.5 + 3 × ruthlessness, plus 1.5 if homeless).
- They join a gang from their own town if it will have them: a gang takes a recruit if the split of its takings (current demands ÷ 3 days) still comes to 3+ coins a day each, or if the extra member lets it work another shop and one is free. Joining means moving into the gang's house, which is free.
- With no local gang, they gather broke neighbours who lean to crime; 3 or more start a new gang, led by the most ruthless, based in the leader's home. Otherwise they wait, unless homeless, in which case they join any gang with a bed.
- A gang works one shop per 3 members and claims the most profitable shop nobody squeezes. Each day it keeps 100 coins in reserve and shares the rest equally.

**Gangs as packs (built 2026-12-01).** Members pay nothing to live. Each collection sends `GANG_RULES.collectorsPerVisit` (2) members, chosen with weight 0.2 + nerve; a visit where the owner pays, or where the gang punishes a refusal, counts as providing for the members who went. A member who hasn't provided for `provideWithinDays` (30) days (joining resets the count) is killed, the longest-idle first, one per gang per day, and the gang takes their savings. If nobody in a gang has provided for that long, it falls apart instead: the members split its kitty and return to ordinary life. A gang with nobody free (all in the cells) makes no collections, and one with no members left ceases to exist.

**The gang life against a low wage (built 2026-12-02, the user's design).** Not only the desperate weigh the gang. Each day, about 1 in 10 people in work (`CAREER_RULES.temptedChancePercent`) compares their wage with what a gang would give them: the recent share of a gang in their town that would take them on (`recentShare`, a running average of each day's share-out, split one more way), or, if none would, what gang members get on average. The pack feeds and houses its members, but those free meals and the bed only make up for the danger (killed for not providing, the police, a name that closes the way back), so the share has to beat the **whole wage** before anyone is tempted. Where it does, the weights are keep the job 1 + 3 × (1 − ruthlessness) against crime (0.5 + 2.5 × ruthlessness + nerve) × the gap as a share of a minimum wage (at most 1). The tempted join a local gang that will have them, or band together with others as a new gang, and walk out of their job (news: `job` with change `quit`). Since each joiner splits the takings one more way, the gangs grow until their share comes down to about a wage.
- Judging the gang life by what gangs **demand** (or by a new gang's first demand) instead of what members actually get sent most workers into gangs within a year, and the gangs killed the members they couldn't use: from 858 people to about 420 in 3 years.
- **Result** (one county, 3 worlds, 3 years): about 90 in gangs (from about 49), 0 to 28 jobless (from 65 to 96), the richest tenth hold 67% (from 73%), about 14,000 luxuries sold a year (from 18,000); but the population ends at about 734 (from 846), as gangs kill members who don't provide. A day takes about 18.5 ms.

**A gang in every town (built 2026-12-23, the user's goal: about 1 gang member for every 10 workers, as an outcome and never a quota).** This replaces parts of the three passages above:
- **Turf:** a gang claims shops only in its own town, so its size follows what that town's businesses can bear. (It used to claim the richest shops anywhere.)
- **Starting one for the money:** a tempted worker in a town with no gang that would take them on reckons what a new crew would make (`crewProspect()`: the richest shops there nobody squeezes, as many as 3 founders can work, times `expectedTake`, split 3 ways). If that beats their wage, they may turn, and they talk round the most ruthless workers in town who would also do better (`leansToGang()`), only as many as a gang needs to start.
- **Hands:** each member can work `racketsPerMember` (2) shops, instead of 3 members to a shop. A gang takes on a recruit only if the shops they'd let it squeeze would bring in at least what each member gets now, or if it's short of hands for the shops it has (`willTakeOn()`).
- **Going straight:** on about 1 day in 10, a member weighs their share against the living wage in their town, less a room's rent if they sleep in the gang's house (`scoreGoingStraight()`). Where honest work pays better, the honest and timid leave first (news: `left-gang`). Business owners stay.
- **The cut** never goes past the one that brings in the most (`bestCut`, 59%): beyond it, refusals cost more than the gang gains. Without this, gangs climbed to 100% and starved.
- `npm run gangs` prints every town's gangs, workers and elections. Results are in ECONOMY_ENGINE.md.

**Gang fronts (built 2026-12-02, the user's design).** Crime money buys like any other: gang members may buy buildings to let and the building their business trades from (not a home to live in: the pack houses its own). A gang member who opens or takes on a business **stays in the gang** and in its house, and the business is a **front**: no gang squeezes a gang member's business (`isFront()`), and any racket on it is dropped. A member who owns a business or a building is worth more to the pack alive: it counts them as providing every day, so they're never killed for slacking. Anyone who leaves a gang (it falls apart, or they're jailed) while owning a business becomes its shop owner. Since then (below), anyone may own several.
- **Result** (one county, 3 worlds, 3 years): gang members save hard (their share is theirs to keep, the pack feeds them): by year 2 the richest members hold 10,000 to 40,000 coins, and they buy property; but empty storefronts are rare and keenly sought, so fronts are rare. About 105 in gangs, 4 to 17 jobless, about 767 people after 3 years (from 734: fewer killings), the richest tenth 69%. A day takes about 20 ms.

**Several businesses each (built 2026-12-02, the user's design).** Owning a business no longer stops anyone opening or taking on another (`canOpenShop()`: only officers and politicians are tied). Someone who already owns one stays where they live; a gang member's new business is another front. Who gets an empty building is still weighed by ambition and savings.
- **Result** (one county, 2 years): only 9 empty buildings were taken on, 2 of them by someone who already owned one; the 25 people with several businesses are mostly politicians, through buyouts (up to 9 each). Empty buildings are the bottleneck: construction (step 8) and buying going businesses (investing, step 7) are what would let fortunes grow this way. Over 3 years: about 122 in gangs, 1 to 21 jobless, about 771 people, the richest tenth 68%.

**Price competition between luxury stores (built 2026-12-02, the user's design).** The numbers are in `LUXURY_RULES`. A store pays the factory a fixed share of its **list price** (the luxury price in its town, `wholesalePrice()`), whatever it charges, so its price cuts come out of its own margin. Buyers pick among the stores in reach by `luxuryAppeal()` (one over the price squared: half the price, four times the draw). Each day the owner sets tomorrow's price (`nextLuxuryPrice()`): sold out, up 5%; outsold by a cheaper luxury store in town (of any line, since buyers take any), down to its price; sold nothing with goods on the shelves, down 5% (empty shelves are the factory's doing). Never below what a piece costs plus 20%, never above list.
- Allowing prices above list (up to double) made things worse: most towns have one store of a line and supply is tight, so stores sold out and climbed, a local monopoly's windfall (richest tenth 77%). Cutting on days the shelves were empty (for want of supply) sent many stores to the floor for nothing.
- **Result** (one county, 3 worlds, 3 years): little change yet (richest tenth 68%, about 15,000 pieces sold a year, about 40 miners and 40 makers), because a town has only one or two luxury stores to compete. Competition should bite once construction lets new stores open where profits are high.

**Gangs squeeze the rich, and owners bid for workers (built 2026-12-02, the user's design).**
- **Paying from savings:** when a gang comes to collect, the owner brings what the demand and any police fee need from the bank, so a rich owner with little cash to hand can pay rather than be forced to refuse.
- **Demands follow wealth:** the gang and the owner both judge the demand against what the owner can bear (`bearable()`): the business's income since the last visit plus `GANG_RULES.savingsSharePercent` (0.1%) of the owner's savings, shared out over every business of theirs being squeezed. A rich owner keeps paying, and the gang keeps raising, until the demand bites into the fortune, not just the till.
- **Bidding for workers** (`WORK_RULES.bidStepCoins`, `plentyOfSeekers`; the user's choice, refining the "no wage fixes" rule: competition for scarce labour is fine): a business that wants a hand when nobody is looking for work raises its offer (`wageOffer`) by a coin for next time, up to what the hand is worth (`mostToBid()`: a coin under a miner's or maker's day of output, or for others the usual offer plus the business's average daily profit); hiring with 3 or more looking for work brings it a coin back down. Those already in work keep their wage; as they leave for gangs, they're replaced at the higher one.
- Without bidding, any squeeze on savings broke the economy: gang shares rose above wages, workers left for the gangs with nobody jobless to replace them, and the mines, factories and luxury trade emptied (at 0.5%: richest tenth 48% but 638 people, 1 miner and 1,439 pieces sold in year 5). With bidding, 0.5% still shrank the world (610 people by year 5); 0.2% and 0.1% give about the same equality, 0.1% the steadier world.
- **Result** (one county, 3 worlds, 5 years): the richest tenth fall steadily, 62% in year 1 to 57% in year 5 (69% without); about 40 miners and 40 makers throughout; 100 to 120 in gangs; about 728 people by year 5 (753 without); about 15,000 pieces sold a year. A day takes about 19 ms.

**The rich buy going businesses (built 2026-12-02, the user's design).** The numbers are in `INVEST_RULES` (`src/simulation/investmentSimulation.ts`).
- **Worth:** a business is worth its average daily profit over the last week divided by the daily return someone requires, plus its till. Losing businesses, banks and ones without a week's record are worth nothing to a buyer.
- **The required return** is the market's interest rate plus a risk premium. The interest rate is the banks' charge on a loan spread over its days (15% over 30 days: 0.5% a day). The premium moves with the market: the share of businesses losing money on average this week (`marketRisk()`, about 0.1 in a running county) times 2% a day, weighed by nerve (×0.5 for the boldest, ×1.5 for the most timid).
- **Asking price:** the owner's own worth of it plus 25% for attachment, and another 25% if they live above it.
- **Buying:** each day, anyone (not an officer or in the cells) with 1,000 coins or more has a 5% × (0.5 + ambition) chance of looking over every business in their county, and buys the one they value furthest above its asking price, if they can pay it and keep 200. They pay the asking price: a premium over what the owner thinks it's worth, but less than it's worth to them. A business changes hands at most once a day. The seller is paid (and loses the home above it, if they lived there); the buyer leaves any job, and a gang member's purchase becomes a front; the gangs and police start afresh with the new owner, who reviews the staff (pay cut to the minimum, or let go, as councillors do). News: `business-bought`.
- **Result** (one county, 1 world, 1 year): 19 sales, at about 130 to 165 days of profit; every seller a councillor (timid, so they value what they bought cheaply after bad news lower than the bold shop owners who buy it from them). Over 5 years (3 worlds): the richest tenth 61% by year 5 (57% without investors: buying going businesses is how fortunes grow), about 47 miners and 50 makers, about 108 in gangs, about 729 people. A day takes about 24 ms.

**Consequences (built 2026-11-30).** The numbers are in `JUSTICE_RULES` (`src/simulation/justiceSimulation.ts`):
- Notoriety (0 to 100): +20 for joining a gang, +40 for an arrest, fading 1 a day for anyone not in a gang. Shop owners won't hire anyone at 30 or more, and people who know they can't get hired weigh honest work at 30%.
- **Only crimes an officer saw are looked into** (since 2026-12-27; see *What the police know* below). An officer who saw one arrests one of those who came: 90% × honesty (1 − ruthlessness); 0 if the gang pays that officer to look away.
- Someone arrested pays a 15-coin fine, or whatever they have if that's less, and goes back to their gang with a worse name. **Nobody goes to jail** (the user, 2026-12-03: "remove jail from the equation ... reduce the fines so that crime really pays"). Until then the fine was 60, and anyone who couldn't pay spent 10 days in the cells and was dropped by their gang; `jailedUntil` stays so older saves let their prisoners out. A bad name is the real cost now, and a media company sells a way back (see *Media companies*).
- Bribes: an officer accepts with weight 3 × (offer ÷ fee) × 8 × ruthlessness³, against 3 to refuse. That's about 85% for Pike (0.8) and about 3% for Hale (0.15).

**Money that goes round (built 2026-12-01).** Living costs are 4 coins of food and 2 of roof (homeless: 2, all food). The food money goes into the town's `spending` (in the world state); the next day it's shared among the town's open shops by appeal (`appeal()`: price and staff), and each shop's share buys one item per townsperson as far as it goes (regulars come in before passing trade, and anything not spent waits). Passing trade from outside is about 6 customers a shop at its base price. So poverty spreads: when a town is broke, its shops lose customers. The numbers for shops closing and opening are in `BUSINESS_RULES` (`src/simulation/businessSimulation.ts`): a shop closes when its debt passes 10 days of rent and its owner has nothing left; opening costs 15 days of rent (all of it into the first stock and the till).

**People coming and going (built 2026-12-01).** The numbers are in `MIGRATION_RULES` (`src/simulation/migrationSimulation.ts`). Someone struggling who rethinks their life weighs leaving town (0.3 + 1.5 × nerve) alongside looking for work and turning to crime; leavers are removed from the world and remembered by name in `departed`. A town gets a newcomer 40% of days when a shop there wanted to hire and found nobody, and 2% of days otherwise (drifters looking for a fresh start). Newcomers bring 20–150 coins and take a room in the emptiest home with space (3 to a home), or sleep rough.

**Growing with the map.** People and businesses are created from data, not hard-coded, so that later the map can decide how many there are: for example, so many shops and residents per building. As the map grows (bigger cities, a road to another town), the population grows with it. The user's longer-term picture is an NPC database: lots of varied characters, each starting somewhere on the map with fixed personality traits, free to move anywhere, take any job and choose any career.

## Farms (Phase B, step 1, part 1, 2026-12-01)

The start of the supply chain the user designed: farms, then regional distributors and truck drivers, then city-block depots, then shops.

- **Farms are businesses in farm buildings** (barns, door `b` on the map). Farm towns have 1 to 3, suburbs 1 or 2 (homesteads), cities none. Each of a town's farms works an equal share of its farmland.
- **The fields set the work:** one person per 40 tiles of farmland, the owner included. Each person working the fields grows 20 food a day. A farm's store holds 3 days of its full harvest.
- **Shops buy their stock from the farms of their county**: their own town's farms first, then the fullest. They pay what they would have paid a supplier (25% of their usual price per item), so that money now goes to the farms, and on to the farm hands and owners, instead of out of the world. Only what the county's farms can't supply comes from outside.
- **Farm jobs follow the demand for food.** A farm takes on a hand when its store ran low (less than a day's harvest left after the shops bought) and it's making enough, and lets one go when food piles up (more than 2 days' harvest unsold). Either way, at most one change a week.
- **Farms are like shops in every other way:** they pay rent, pay wages, settle up with their owner, can be squeezed by gangs, bought by councillors, close when broke, and be taken on again by someone with savings.
- **Result** (one county, 3 worlds, years 1 to 3): about 100 farm hands; 393 workers and 61 in gangs by year 2, against 285 and 95 before farms; about 650 people stay, against 580.
- Since warehouses (below), a shop buys straight from the farms of **its own town** only; the rest of the county's food reaches it by truck. A wrecked farm (or warehouse) is repaired as soon as the till and the owner's savings together can pay (before, only the till counted, so a wrecked farm whose owner banked its profits stayed wrecked for good).

## Warehouses and truck drivers (Phase B, step 1, part 2, 2026-12-01)

The middle of the supply chain. The user's decisions (2026-12-01): trucks are simulated, not drawn yet; warehouses are a new kind of building; farms sell cheaper so shops keep paying what they always did; a shop buys from its own town's farm first.

- **Warehouses are businesses in warehouse buildings** (door `w` on the map). Every suburb has one or two (the town builder puts one just past the storefronts, near the road in; Crestview's is where its eastern pond was). Farm towns and cities have none.
- **Truck drivers drive; owners don't** (the user's decision, 2026-12-02; at first the owner drove too). Each driver covers 800 tiles of road a day. Every run is a round trip along the roads, gate to gate (20 tiles inside the warehouse's own town), and a truck carries 100 items. Orders from several shops in one town ride on the same truck. Far-off farms and shops use up more of a driver's day than near ones.
- **Prices:** a warehouse pays farms the farm-gate price, 20% of its base price per item (15% at first; raised by the user on 2026-12-02), and sells to shops at the price they have always paid a supplier (25% of theirs), and to depots at their buying price (below). The difference pays its rent, its drivers and its owner. A farm selling to a shop in its own town still gets the full 25%. Warehouses and depots don't sell to the public, so their base price is the cheapest in their town's range (`middlemanPrice`): that way they always buy for less than any shop they supply pays them.
- **Shops buy** from their own town's farms first (fullest first), then from the depot nearest them (in the city), then from the county's warehouses that have food in store and road left to deliver it (nearest first). Only what none of them can supply comes from outside the world.
- **Warehouses buy** at the end of the day, after the shops: they fill their store (4 truckloads) from the county's farms, nearest first, as far as their money goes and **the farms' own trucks** can bring it (see *Farm trucks* below). The owner dips into savings to buy stock when the till is short.
- **Drivers follow the hauling.** A warehouse takes on a driver (at most 6) when it had food or work it couldn't get to for want of drivers and it's making enough; it lets one go when two drivers' days of road went unused. At most one change a week.
- **Like shops in every other way:** rent, wages, settling up, gangs, buyouts, closing, and being taken on again.
- **Result** (one county, 3 worlds, 2 years, at 15%; see *City-block depots* for the numbers since): food from outside the world falls to almost nothing; about 9 truck drivers and 73 farm hands (against about 100 farm hands before, since farms now earn 15% instead of 25% on food going to other towns, and fewer clear the hiring line); the busiest warehouses make 400–600 coins a day. A day takes about 8 ms.

## City-block depots (Phase B, step 1, part 3, 2026-12-02)

The end of the supply chain's road, as the user described it: "a small distributor on each city block receiving the trucks and supplying the neighbourhood shops".

- **Since 2026-12-23** a city is five boroughs, and has one depot in each and a second Downtown.
- **Depots are businesses in depot buildings** (door `d` on the map). The town builder puts one on every city block (a street, one side of the avenue) that has storefronts: the block's home nearest the road in, or else its farthest storefront (with homes opening as shops if that leaves too few for the storefront rule). A city of 115-160 buildings gets 4-6. Other towns have none.
- **Depots buy from the warehouses**, nearest first, at the end of the day, at 22% of their base price, filling a store of 150. The food rides on the warehouse's runs to the city, alongside its other deliveries. The owner dips into savings when the till is short.
- **The owner and hands cart food to the shops nearby.** Each person handles 60 items a day. A city shop buys from the depot nearest its door first; when that depot is empty, wrecked or swamped, the warehouses deliver straight to the shop, so a city is never left hungry because a depot failed.
- **Hands follow the work** (the same rule as drivers, `wantsHelp`/`helpTooMany` in workSimulation.ts): a depot takes on a hand (at most 3) when it had more to cart than it could and is making enough, and lets one go when two people's carting went unused. At most one change a week.
- **Wealth, without touching wages** (the user, 2026-12-02: rich owners shouldn't raise wages, as real businesses don't): the 20% farm-gate price and the depots' share cut the richest warehouses' takings from 400-600 coins a day to about 150-225; depots make about 20-100.
- **Result** (one county, 3 worlds, 2 years): about 10 depot hands, 7 truck drivers and 70 farm hands (farm jobs follow how much food is actually bought, so the higher farm price didn't add hands); food from outside the world stays at about none; no health problems; a day takes about 8 ms.

## Farm trucks (Phase B, step 1, 2026-12-02)

The user's design: "The farms have their own trucks, and the warehouse drivers no longer drive their own trucks, they have to hire truck drivers." Depots still work on foot.

- **Farms hire truck drivers** to bring what the warehouses buy to them; field hands only work the fields (a worker's `duty` is `'driver'` for a farm's driver). A farm takes at most 2. A farm only needs a truck to sell beyond its own town: shops in its own town buy at the farm gate.
- **Nobody drives without a driver.** A warehouse's or farm's trucks cover 800 tiles a day per hired driver, and none at all without one.
- **The first driver comes as soon as there's something to deliver.** A business with nobody to drive can't earn anything, so it doesn't wait for profits: the day a warehouse has food a shop or depot wants, or a warehouse wants a farm's food, it takes on a driver. After that, more drivers follow the usual rule (more to haul than they can manage, and making enough to pay), and one goes when two drivers' days of road go unused.
- **Result** (one county, 3 worlds, 2 years): about 43 truck drivers (from about 7), 400 workers (from 370), 700 people staying (from 680); no health problems; a day takes about 8.5 ms.

## Homes, mortgages and councils (Phase B, step 2, part 1, 2026-12-02)

Landlords, as simple as possible to start with (the user's design, 2026-12-02), so that what people pay for a roof stays in the world. Commercial property comes next.

- **The councils own everything at the start.** Every building belongs to its town's council until someone buys it. Only bought buildings are recorded (`WorldState.property`).
- **Rent:** everyone living in a home they don't own pays the roof part of their living costs (2 coins) to its owner: the person who bought it, or the council. Before, that money left the world.
- **Buying a home:** anyone with the first 3 payments saved (12 coins) may buy, except gang members (the pack houses its own), people in the cells and people who already own a home. Each day about 2% of them do (more if ambitious). They buy the home they live in if the council owns it, or else an empty council home in their town (a way out of sleeping rough). They pay the council 4 coins a day until it's paid for, wherever they live, then live there free.
- **Prices:** 400 coins in an ordinary town; each coin the town's shops make a day on average above the hiring line adds 1%, each coin below takes 1% off (at most 50% either way); a town whose shops are all squeezed by gangs has homes worth half as much. Never under 200 or over 600.
- **Falling behind:** 7 missed payments in a row and the council takes the home back, keeping what was paid; the owner stays on as a renter. An owner who leaves or dies loses it to the council too.
- **Public jobs** (the user's decision: the council's money goes back into circulation, not to the police or the councillors): a council takes on one of its town's jobless at a time, at the minimum wage, when its income over the last week would pay everyone including the new hire and it has a week of wages put by. When its income falls short and the reserve is spent, the newest goes.
- **Result** (one county, 3 worlds, 2 years): about 280 people own their homes; more people stay (about 730, from 700) and fewer are in gangs (about 45, from 68). Council jobs rise to about 150 in the first months, then fall to about 25 as homes are paid off and the councils' income dwindles (paid-off homes pay the council nothing), and the smallest farm towns never take in enough for one wage, so their money sits. A day takes about 10 ms. Money still grows, from passing trade (Phase B step 3).

## Sales tax and council repair crews (2026-12-02)

The user's decisions: councils need an income that doesn't dry up as homes are paid off, but no tax on what people already own ("there's nothing worse than paying taxes on something you already own"); and repairs shouldn't send money out of the world.

- **Sales tax:** a shop pays its town's council 1 coin for every item it sells, out of its takings (the customer's price doesn't change). Only shops: food moving along the supply chain isn't taxed, so the same food isn't taxed over and over.
- **Repair crews:** when a wrecked building is repaired, the council's crews do the work. The owner pays half of the cost to the council (out of the till, topped up from savings); the council bears the rest with its crews' labour. Before, owners paid the whole cost, and it left the world. *(Replaced 2026-12-03: builder firms do repairs now, paid in full by the owner; see* Repairs by builder firms *below.)*
- **Result** (one county, 3 worlds, 2 years): councils keep about 230 people in public jobs (from about 25 as homes were paid off); about 890 people stay (from 730), 26 are in gangs (from 45) and 32 are jobless (from 57). A day takes about 11 ms.

## Commercial property, and keeping councils modest (Phase B, step 2, part 2, 2026-12-02)

The rest of landlords. Business rent no longer leaves the world: it goes to whoever owns the building.

- **Business buildings** (storefronts, farms, warehouses, depots) belong to the council until someone buys one. The business inside pays its daily rent to the building's owner: the council, or the person who bought it (who may be the business's own owner, paying themselves).
- **Buying:** a business building's price is a year's rent at a 50% return (two years' rent), paid off to the council at the rent each day. Anyone with 3 payments saved (not in a gang or the cells) may buy: each day a business owner has a 1% chance (more if ambitious) of buying the building they trade from, and anyone a 0.2% chance of buying one in their town to let. There's no limit on how many someone owns. Seven missed payments and the council takes it back, as with homes.
- **Rents halved** (the user's decision): a new business's rent is now its base price a day (it was twice that while rent left the world). Saves halve rents set by the old rule. Cheaper rent also halves a building's price, repair bills, and what it costs to open a shop.
- **Councils kept modest** (the user: "we really don't want our government to make that much money"): a council employs at most 1 person for every 10 in its town, so it never soaks up all the jobless; and what it has beyond a week's wages in reserve pays for its homeless people's food, bought at the town's shops.
- Without the cap, councils with every business's rent hired nearly everyone (about 470 jobs, 6 jobless in a county), no new gang ever formed (0 in 30 tutorial worlds over 2 years), and over a million coins piled up unspent in a year.
- **Result** (one county, 3 worlds, 2 years): about 480 home owners and 200 business buildings owned (76 by the business in them after a year); about 74 council jobs, 37 jobless, 46 people in 7 gangs, 31 homeless. Councils still save far more than they spend (about 1.4 million coins in a year, mostly sales tax on passing trade); this is to be looked at again once passing trade is off. A day takes about 11 ms.

## A closed population (Phase B, step 4, 2026-12-02)

The user's decision: "no leaving and no arrivals, only people moving between towns", and someone new now and then.

- **Nobody leaves the world.** Someone broke and jobless who rethinks their life may choose to move to another town instead (the same choice as leaving was: the bold are likelier to). They go to the liveliest town, the one with the most different kinds of business (2026-12-23; it was one that wanted workers), then the nearest by road, into a room in a home there, taking their money with them. Home owners stay put. If no other town has a room, they stay.
- **Nobody arrives from outside.** When a town has work nobody there can take, there's a 40% chance a day that someone jobless and homeless (and hireable; 2026-12-23: people with a home stay in it, since businesses hire from their whole county) from the nearest town that has one moves over for it, if there's a room.
- **Coming of age:** every 20 days, someone in each county comes of age (a stand-in for births until Phase B step 5): a new adult, in a town with a room. Babies and people coming of age are drawn to towns by size (2026-12-23), so big towns grow by more people than small ones (`townOfNewcomer`). One per county keeps it the same at any size.
- People leave the world only by being killed (gangs kill members who don't provide).
- **Result** (one county, 3 worlds, 2 years): the population falls from 863 to about 780 in the first year (gang killings outpace one new adult every 20 days) and then holds; no health problems; a day takes about 11.5 ms.

## Passing trade: on or off (2026-12-02)

The user's rule: passing trade (customers from outside the world, bringing money from nowhere) is either on or off, never a dial; and if it's on, only the least that keeps the world afloat. It's a switch, `FOOD_MARKET_RULES.passingTradeOn`, with `baseCustomers` passing customers a shop gets on an average day.

**Switched off, the world collapses today.** With everything else closed (rent, roofs, repairs and people all staying in the world), the money stays put at about 435,000 coins, but it pools: shop takings go to their owners, and the rich only ever spend 4 coins a day on food. Within a year the richest tenth hold 93% of all savings, nearly every shop and farm has closed, the broke pile into gangs, and gangs kill the members who can't bring money in (from 863 people to 170 in a year; no shops or farms left by year 3).

| Passing customers per shop per day | After 3 years (one county) |
|---|---|
| 0 (off) | collapse: 133 people, no shops or farms |
| 1 | slow collapse: 280 people, shops closing |
| 2 | survives, grimly: 583 people, ~120 jobless, ~125 homeless |
| 3 | healthy: ~750 people, 33 jobless, 48 homeless |
| 6 (before) | healthy |

So it's **on, at 3** (half what it was): the least a county stays healthy on. What's missing for it to go off is money flowing back down from those who've saved it: the rich spending more than food, investing, and paying builders (Phase C). Then it can be switched off again.

## Banks (Phase C, step 1, 2026-12-02)

The user's design: the council stops being a lender ("I don't necessarily want it to have a communist economy"), and local banks use the towns' savings to make loans, on simple rules tilted toward the bank. See `src/simulation/bankSimulation.ts`.

- **A bank is a business** (kind `bank`) in a storefront: one in every suburb and city, in the last storefront before the empty ones, run by someone living above it. Farm towns use the nearest bank by road. It pays rent, hires tellers when it makes money, and its owner takes the profit. A bank never closes: when its owner goes broke, anyone with the money to open a shop can take it over, paying its debts (`bank-taken-over`).
- **Deposits:** at the end of each day everyone keeps 100 coins to hand (`cashOnHand`) and the rest goes into their account at the nearest bank; anyone short tops up from their accounts. The coins really move into the vault, so the money ledger counts vaults (and income not yet settled), not accounts. Depositors earn nothing. Anyone who needs more than they have to hand (to open a shop, or a politician buying one) takes it out first. When someone dies, their account stays with the bank (until inheritance, Phase B step 5).
- **Loans:** the council (or a bank holding a repossessed building) still sells, but the buyer borrows the whole price from their town's bank, which pays the seller at once. A council's sale money goes to its treasury but doesn't count as income for hiring. The buyer owes the price plus 15% (flat), paid at 4 coins a day for a home and the rent for a business building. Each payment is split in proportion between interest (the bank's till) and principal (back into the vault).
- **Limits:** a bank lends only while it keeps 20% of its deposits in the vault.
- **Falling behind:** 7 missed payments in a row and the bank takes the building; it collects the rent until someone buys it. A borrower who dies still owing loses it to the bank too. Loans from before the banks keep being paid to the council.
- **Lower prices** (the user: "really low"): homes 200 coins in an ordinary town (from 400), business buildings a year's rent (from two).
- **Result** (one county, 3 worlds, 3 years, passing trade at 3, compared with before): every building for sale is bought in the first year, as before (484). Loans peak at about 226,000 coins owed in year 1 and are all paid off by year 3. After that the banks have nothing to lend for: about 9.4 million coins sit in the vaults, tellers fall from 5 to 1, and the richest tenth's share of savings is 49% (45% before). Council treasuries are lower (110,000 against 318,000 in year 3), since sales pay them once instead of over months, so the allowance is smaller; homeless 32 (19 before), jobless 188 (170). A day takes about 13.5 ms (10 before). As expected, the bank alone doesn't bring money back down: it needs things to lend for (luxury goods, construction, new businesses), Phase C steps 2 onward.

## Mining towns and factories (Phase C, step 4, 2026-12-02)

The user's design: "the mining towns mine the raw materials, sell those raw materials to manufacturers in small suburbs, and those manufacturers produce goods that get sold to luxury stores in other suburbs and in the city." Three materials (src/world/industry.ts), each its own line: gold, silver and gems. Built in parts:

- **The map (part 1).** In each county, the world board (worldBoard.ts) picks one generated farm town for each material at random (from a random stream of its own, so no other town changes); it's built as a **mining town**: the same layout, but its barns are mine heads (door `m`) and its fields quarry (`q`, a new tile: grey broken rock). The three smallest generated suburbs (fewest buildings) each get a **factory** (door `k`, a warehouse's shape for now), one per material, in place of the first home past the warehouse. A town's `industry` says which material. Hand-drawn towns (Tin Street, Crestview) are never picked. Result: 29 farms in a county instead of 34, and no change in farm hands, food or anything else that matters (food was already limited by what people buy, not by the farms).
- **Mines, factories and stores (part 2; industrySimulation.ts).** A **mine** works its town's quarry as a farm works its fields (one miner per 40 tiles, the owner included, 4 units a day each, a store of 3 days; see part 3), hiring miners while it sells what it digs and drivers to take what the factories buy to them. A **factory** buys its material from its county's mines of its line (nearest first, on the mines' trucks) at 20% of its luxury price a unit, as far as its store of 3 days' work and its money go; the owner and each maker (at most 6) make 4 pieces a day, a unit each (see part 3); it takes on a maker while material is left over for a whole day's work and its goods sell, and lets one go when more than 2 days of goods sit unsold, or it ran out of material with a maker's day to spare; its own drivers take the goods to the stores. Every **luxury store** sells one line (a jeweller: gold rings and pocket watches; a silversmith: cutlery and candlesticks; a gem dealer: necklaces and brooches; each new one takes the line its county has fewest of) and fills its shelves (20) from its line's factories in its county, at half its price a piece; nobody needs a truck within one town. Stores no longer make their own goods. The news of each sale names the pieces. Save v26: existing luxury stores take up lines, and empty mines and factories are taken on as anyone can afford to.
- **Result** (one county, 3 worlds, 3 years): about 22,000 pieces sold a year (from 12,600 when stores made their own); 5 mines, 9 to 13 miners; 3 factories, 10 to 15 makers; 11 drivers for the mines and factories; jobless 81 (from 92). But of about 2,000,000 coins spent on luxuries in a year, only about 172,000 (8.5%) goes in wages: the 17 owners of the stores, factories and mines hold 48% of everyone's savings, and the richest tenth hold 79% (from 68%). A day takes about 14 ms.
- **Labour per piece (part 3, the user's call, 2026-12-02).** So that wages are a real cost and there's more work: a miner digs 1 unit a day (one miner per 10 tiles of quarry, the same dig per quarry as before), and the owner and each maker make 1 piece a day (at most 24 makers). Since one piece a day earns too little for the old rule (a week's profit over the hiring line) ever to let a new mine or factory grow, they hire on what one more worker brings in (`workerEarns`: a miner's dig at what factories pay, or a maker's piece at what stores pay less its material) against the wage they'd offer: while each pair of hands pays for itself and the work is there, they take someone on.
- **Result** (one county, 3 worlds, 3 years): 44 to 60 miners and 40 to 61 makers (from about 10 and 13); about 540 workers (from 450), 65 to 96 jobless (from 81), about 850 people (from 780); about 18,000 pieces sold a year; the richest tenth hold 73% (from 79%). A day takes about 14.5 ms.

## Luxury stores (Phase C, step 3, 2026-12-02)

Somewhere for people with money to spend it on something other than food (luxurySimulation.ts; the user chose where they go, where the goods come from, and who buys):

- **Where:** one luxury store in every suburb and two in every city (`LUXURY_RULES.storesPerTown`), in the storefronts farthest from the road in. Farm folk shop at the nearest town that has one. A town that has fewer than it should gets one in the next empty storefront to open; and while all of a town's luxury stores make at least 3 times the hiring line a day, an empty storefront there opens as a competitor.
- **Goods:** made in the back, for now: the owner and each worker (a "craftsman") make 1 item a day, up to 10 on the shelves. They sell at 10 times the town's usual food price (about 100 coins). The store's costs are its rent, wages and the sales tax on each item.
- **Who buys:** anyone (gang members included) with savings above 200 coins buys an item a day with the chance that spends a share of the excess: from 1% for the timid and content to 25% for the ambitious and bold (the average of their ambition and nerve; the user's change), from a store picked at random; they take the money from the bank if they need to. Each store's day of sales is news (`luxury-sales`).
- A luxury store fails, is wrecked, hires and fires just like a shop.
- **Result** (one county, 3 worlds, 3 years): 12 luxury stores (10 at the start, plus 2 competitors), 24 craftsmen, about 12,000 items sold a year. Jobless 102 (from 137), homeless 25 (from 38), in gangs 50 (from 52). But **inequality is worse**: the richest tenth hold 66% (from 50%). The shelves sell out every day and each item costs only about 10 coins of wages, so a store makes about 160 coins a day: in the tutorial world after a year, the two Crestview luxury store owners (Councillor Voss bought one) hold 68% of everyone's savings. The user's decision: leave it until mines and factories exist, when stores will pay for their materials. With spending from 1% to 25% by person (the user's change), sales hardly move (about 12,600 a year): the shelves were already the limit, so far more is wanted than the stores can make. Richest tenth 68%. Gangs now often try Crestview's luxury store first, whose officer, Hale, almost never takes a bribe. Population 765 (from 832). A day takes about 13 ms.

## The property market (Phase C, step 2, 2026-12-02)

Why it was needed: with the council the only seller, every building was bought in the first year (284 of 286 homes and all 200 business buildings in a county by day 365) and nothing changed hands again. Owners never sold, nobody fell behind (payments were small), and nobody could buy a second home, so about 430 people rented for good from those who had bought early. The user's design:

- **Rents follow the town** (`rentLevels`, worked out each morning). The level starts from how many people live in its homes against what they were built for (each town type's people per home), so rents rise as people come for work and fall as they leave; each coin the shops make on average above the hiring line adds 1% (at most 50% either way); a town whose shops are all squeezed by gangs is 50% lower. Between 50% and 200%. Each person in a home pays the usual 2 coins at that level, in whole coins. Business rents stay fixed for now.
- **Value** is 30 days of the rent a building brings in (`MARKET_RULES.valueDaysOfRent`, the user's change; it was a year): a home's is its town's rent for as many people as homes are built for. Loan payments are a day of that rent, so a loan is paid off in about 35 days.
- **Buying:** every day some people look: a home to live in (as before, 2% a day for those who don't live in their own), the building their business trades from (1%), or any home or business building in their town to let (0.2%, needing savings of 20% of the price; no limit on how many). The council sells at half the value, a bank at the value. Anyone else's building is bought by an offer within 15% either side of its value, which the owner takes only if it's at least 10% above the value (`sellAbovePercent`, the user's change) and covers what they still owe; they pay their loan off in full (all the interest included) and keep the rest. Tenants and businesses stay on and pay the new owner. A building isn't sold twice in a day, and gang houses aren't for sale.
- **Result** (one county, 3 worlds, 3 years, against banks alone): about 800 to 930 buildings a year sold from one person to another, so the banks keep lending (about 810,000 coins owed in year 3, against nothing) and keep about 15 tellers (from 1). Rents hold at about 100% (the population is steady). About 30 homes are let by landlords who live elsewhere (the biggest has 2). Inequality rises again: the richest tenth hold 54% (49% with banks alone, 45% before), as each sale pays the bank all its interest and the seller a profit. Homeless 26 (32), jobless 168 (188). A day takes about 13 ms.
- **With 30 days' rent and a 10% margin** (the user's changes, same runs): about 500 resales a year (from about 900); homes cost about 150 coins and loans are paid off in weeks, so only about 5,000 coins are owed to the banks at a time and they keep 1 teller; council treasuries fall to about 35,000 (from 71,000), since the council sells at half of a much lower value. The richest tenth hold 50% (from 54%). More people end up in gangs (52, from 31) and homeless (38, from 26), and the population falls to about 830 (from 870). Still about 22 homes let, the biggest landlord with 2.

## The council's allowance, and a growing population (2026-12-02)

The user's goals: councils spend all their earnings on their people in a way that puts money back into the hands of the poor; the rich never get extra money from the government; and the population grows.

- **A daily allowance** replaces feeding the homeless. Whatever a council has beyond a week's wages in reserve is shared, at the end of each day, among its town's poorer people: everyone with less saved than the town's median (or than 30 coins, if that's more), and not in the cells. Each gets up to a day's living costs (6 coins), shared evenly in whole coins when there isn't enough. The line moves with the town, so the rich never qualify. (A fixed line of 30 coins alone wasn't enough: the allowance lifted people over it within days, only about 10 people a day qualified, and councils still piled up nearly 2 million coins in three years.) The news reports it once a day per town (`allowance-paid`).
- **Coming of age every 10 days** per county (it was 20), so the population grows. (Since 2026-12-23 it rises with the population: see Births.)
- **Result** (one county, 3 worlds, 3 years, passing trade at 3): the population grows from 863 to about 886; about 385 people a day get the allowance; council treasuries peak at about 650,000 coins in year 2 and fall to about 320,000 by year 3; the richest tenth's share of savings falls from 62% to 45%; about 19 homeless, 34 in gangs and 170 jobless. A day takes about 12.5 ms.
- **With passing trade off**, the allowance turns a collapse into a slow decline (503 people after 3 years instead of 133; shops stay open), and a trial of the rich spending 1% a day of their savings above 200 coins at their town's shops helps further (626 people; the richest tenth's share 57% instead of 91%). It still isn't enough: with food the only thing anyone buys, shops make too little to employ many (about 100 workers, hundreds jobless). That trial wasn't kept.

## Plots, and buildings put up on them (Phase C, step 8, part 1, 2026-12-02)

Construction's groundwork (the user's design: buildings go up on towns' empty plots).
- **Plots:** the town builder records each generated town's gardens as plots (`Town.plots`, in town tiles, with which side its street is). There are 53 in the world, in 14 of the 25 towns; the hand-drawn towns have none.
- **Built buildings:** `WorldState.built` maps a building's id to the day it was finished. The id says where and what it is (`ashford/plot-3-shop-stall`: town, plot, use, template), so the building's tiles, door and kind come from the id alone (`plotBuildingTiles`, `buildingById`), like any building on the map.
- **They count:** `buildingsInWorld(townId, built)` lists a town's buildings with those built, and is used for homes with room, rent levels, buildings to buy or let, and empty storefronts that open as businesses.
- **Checks:** a built building must be on a real plot in one of the world's towns, one to a plot; nobody lives or trades in one that hasn't been built. Saves keep `built` (left out when empty; older saves have nothing built).
- **On the map:** the game draws built buildings on their plots when a day ends, and on a fresh copy of the map when a game loads.
- Nothing builds yet: that's the next part.

## A stone line for the builders (Phase C, step 8, part 2, 2026-12-02)

The user chose builders who buy their materials from the mines and factories, through a new line rather than the luxury ones.
- **Stone** is a fourth material (`MATERIALS` in `world/industry.ts`). In each county one more farm town is a stone quarry (its barns mine heads, its fields quarry) and one more of its smallest suburbs has a brickworks. The three luxury lines' towns are exactly where they were.
- Quarries and brickworks work exactly as the other mines and factories (same rules and prices: a load of bricks costs what a fine piece does). A brickworks never sells to a luxury store: those sell only `LUXURY_LINES`.
- Until the builders come (part 3), a brickworks makes bricks nobody buys, so it runs with its owner alone.
- Result (3 worlds, 3 years): health checks clean; 7 to 8 mines and 4 factories per county; population and the richest tenth's share much as before (about 751 people and 60% by year 3).

## Developers, builder firms and building sites (Phase C, step 8, part 3, 2026-12-02)

The user's design: rich developers pay builder firms to put up homes and storefronts on empty plots, following the money; builders buy their bricks from the brickworks. The numbers are in `BUILD_RULES` (`src/simulation/constructionSimulation.ts`).
- **What's wanted:** a home in a town where 90% of the beds are taken (2026-12-23; it was every bed, so a city almost never built); a storefront where every storefront is taken and either the town's shops earn, on average, at least the hiring line, or its people would keep a kind of till it lacks busy (2026-12-23, `missingTills`). One of each can be going up in a town at a time, or one for every 30 it has already (2026-12-23), so a city builds several. Each town builds its first kind of home and storefront (a cottage and a stall in a farm town, a house and a shop in a suburb, a tenement and a shop in a city).
- **Worth and cost:** a developer values a building as investors value a business: the rent it would bring a day (a full home at the town's rent level; a storefront at what a business there pays) over their required return (the banks' rate a day plus the market's risk premium, weighed by nerve). It costs a load of bricks for every 5 tiles of it (3 for a cottage or stall, 6 for a shop, 9 for a tenement), each at what the builder pays for bricks plus a builder's day's wage, with a 25% margin, agreed at the start. Anyone who could buy a business (5% × (0.5 + ambition) a day, with 1,000 coins or more) may put up the building worth most to them above its cost, if they can pay for all of it and keep 200.
- **The work:** the owner and each builder lay a load a day at the firm's sites, oldest first, while it has bricks; the developer pays for each load as it goes in (work waits if they can't). The last load in finishes the building: it joins the town (`built`), and the developer owns it (its rent goes to them). Each evening the firm buys the next day's bricks from its county's brickworks, pays rent and wages, and takes on a builder when it has more work than hands, or lets one go when hands stand idle.
- **Builder firms** (kind `builder`, line `stone`) open in empty storefronts in suburbs and cities, where a county has none, or every one it has has 10 days of work or more booked. A site agreed while its county has no builder waits for one ("once there's a builder in the county to do it"). At the end of each day, sites whose developer is gone are given up (`building-abandoned`) and sites whose builder closed go to another.
- **Sleeping rough:** someone homeless who can pay three days' rent now takes a room in a home with room in their town (before, only buying a home or moving town ended it), so new homes fill.
- **On the map:** while it's going up, the plot shows a fence (a new solid tile) round dug ground, the path to the street laid; then the building. If a fence or wall goes up where the player stands, they're moved to the nearest open tile.
- **News:** `building-started`, `building-finished`, `building-abandoned`.
- **Result** (3 worlds, 5 years, one county): about 2 builder firms; about 35 buildings up in year 1 (most of the 53 plots by year 5), then only as plots free up; shops 159 (131 at the start, 132 before construction); the richest tenth 50% by year 5 (57% before); about 783 people. A day takes about 29 ms.

## Towns are compact, and grow upward (2026-12-31)

The user's design, replacing towns that grew outward by private streets (2026-12-02 to 2026-12-31): far less walking and no big patches of empty grass.
- **Empty plots:** each generated farm town and suburb has exactly 5, and the city 5 in each of its boroughs (`TOWN_PLANS[type].emptyPlots` in `townBuilder.ts`). No land is kept to spread into.
- **The city is five boroughs (2026-12-23, the user's design):** Downtown in the middle round the two landmarks, and Gilded Heights, Lantern Quarter, Rustwater and Kettle End in the corners. Each has homes, a high street of its own, a depot and its 5 plots. See `rowsFor` in `townBuilder.ts`.
- **Growing up:** once a town's plots are all taken, developers put floors on its storefronts or its homes, whichever is worth more, the lowest building first, in even batches (`HIGH_RISE_RULES` in `constructionSimulation.ts`). On a storefront, odd floors are 1 storefront and even floors 2 homes; on a home, every floor is 2 homes. There's no limit to the floors. The owner builds up free; anyone else pays the owner or council air rights (20% of the floors' cost). Farms, mines, factories and public buildings don't rise.
- **The map:** the reserves, the coast, the cave and the mine are placed from the corner of a board square (`onSquare`, `pastSquare` in `worldSquares.ts`), so they keep their places among the towns. Rooms and places that are somewhere else lie in a strip south of the sea (`underground`), which the world map view leaves out.
- **Older saves** (v33 and before) move everyone into buildings of the same kind (`src/save/movedCity.ts`): nobody loses a home, a business or a coin. What doesn't fit goes up on empty plots, then as floors. Building work under way is dropped.

## Tree companies (2026-12-31)

The user's design: tree companies clear the forest for land, and whoever pays for the clearing owns it. Code: `src/simulation/treeCompanies.ts`, `src/world/woodland.ts`; settings: `TREE_RULES`, `WOODLAND_RULES`.

- **What they are.** A business in a farm building growing `timber` or `pulpwood` (`isTreeCompany`). The furniture and newspaper chains pay it for its wood each day like any farm, and it replants, so wood never runs out. New ones are called `<town>-tree-company-<n>`; saves from before keep their `farm` ids.
- **Woodland lots.** Rectangles of plain forest beside the roads near farm towns, worked out from the map (`findWoodland`), at most six a town. They never touch a town, a reserve, each other or anything the story lays in the forest (a test checks each). They aren't among a town's five plots.
- **When land is wanted** (`landNeeded`). The county's farms of one crop (or a mining town's mines) are all doing well, and sharing their work with one more would keep them all busy. None may be standing empty.
- **Who pays.** Developers weigh it against their other building choices, counting the building's rent and half of what such a business makes. A county clears one lot at a time, then waits 60 days to see how the newcomer does.
- **The work.** A building site with a `clearing`: the company's owner and workers fell 10 trees a day each (135 to a lot), at 3 coins a tree, paid as they come down. The builders start when the last is down. If the company closes, another takes over.
- **After.** The landowner owns the building, and has first go at opening the business on it if they can.
- **The player** hires one at its door and picks the builder as for a plot (`playerDevelop.ts`, `wood` targets).

## Repairs by builder firms (2026-12-03)

The user's design: owners "should pay private building firms and have to pay by themselves", at 25% less than the full cost so it isn't double what they paid the council; and owners should be able to start a building firm if there's a need. In `constructionSimulation.ts` (`RepairJob`, `WorldState.repairs`).

- **Calling the builders in.** A wrecked business's owner books the county's least busy builder firm once the till and their savings cover the estimate (`repairBill`: 75% of `repairDaysOfRent` days of rent, `repairPricePercent`). Every owner does it as soon as they can, shops included: a wrecked shop's owner's first priority is the repair (`decideMarketAction` in `foodMarketSimulation.ts`, no weighted roll), so it's booked the same day the till and savings cover the bill. Farms, warehouses, depots, banks, mines, factories, luxury stores and builders do it on their own as soon as they can. Nothing is paid up front.
- **The work** is a job of loads, like a building: about the estimate at the firm's price per load (bricks plus a builder's day, with its 25% margin), at least one. Firms lay repairs before buildings, oldest first, from their bricks; the owner pays for each load as it goes in, from their own pocket and savings (none of it goes to the council any more). The business opens again the morning after the last load (`repaired` event in the news).
- **No firm in the county**: the job waits, and the county wants a builder firm (as it does when all its firms are booked up, or now wrecked); anyone with the money, owners included, opens one in an empty storefront in a suburb or city. A fresh world has none on day 1; in the first test one opened on day 3 and the shop opened on day 6.
- **Wrecking again** while the builders work starts the repair over (the builders are paid twice). Repairs the council crews had started in older saves finish as before.
- **Prices** of wrecked businesses (`damageOf`) take off what's left to pay the builders and the takings lost for the days left at the firm's pace.
- **What it did** (4 generated worlds, 3 years, against the same without): council treasuries about 38% lower (they lost the repair bills), everything else within noise (richest tenth 46% against 47%). NPC gangs seldom wreck, so it's about 45–190 repairs a county a year, 4,000–16,000 coins to builders, about 2 days from ordering to the last load. The player's creature wrecking is what will feed the builders.
- **Known limit:** builders need bricks, so in the two-town tutorial world (no brickworks) a repair never finishes. Every generated county has one.

## Vets (creatures step 2, 2026-12-03)

The user's design (see CREATURES.md): a vet in every town, a private business anyone can open, charging **2 coins to heal every creature a customer has, fully**, as many as come in a day. No supplier: its costs are rent and any staff. The numbers are in `VET_RULES` (`src/simulation/vetSimulation.ts`).

- **Opening:** an empty storefront in a town with no vet opens as one (a builder firm, when one is wanted, comes first; then the vet; then a media company or luxury store).
- **Customers:** each day, anyone (not the player) with a hurt creature pays their own town's vet, if it's open, and every creature they have is healed. A vet takes someone on when more than 10 customers a hand came in, up to 2 staff, and lets them go when it's quiet.
- **Resting:** a hurt creature nobody took to a vet heals 10% of its full health a day on its own (at least 1), knocked out or not. The player's too.
- **The player** uses the vet from the creatures panel (**C**, then **V**) only while standing in a town with one.
- **For now** NPCs own no creatures (until catchers and breeders), so vets earn almost nothing and their owners pay the rent (16 a day) out of savings. In 2 generated worlds over 2 years, about 23 vets stood and 2 or 3 closed a year. Health checks clean.

## Creature stores (creatures step 3, 2026-12-04)

The user's design (see CREATURES.md): a creature store in every town, a private business anyone can open, selling foods, healing, revives and treats (the list is in GOODS.md). No supplier: its costs are rent and any staff. The prices are in `ITEMS` (`src/creatures/items.ts`); the store's rules in `CREATURE_STORE_RULES` (`src/simulation/creatureStoreSimulation.ts`).

- **Opening:** an empty storefront in a town with no creature store opens as one (after a builder firm and a vet; before a media company or luxury store). While a town's stores all earn very well, another may open and share their customers (2026-12-31).
- **Customers:** the player, at its door, or from the creatures panel (**C**, then **G**) in a town with one; catchers, for food; and owners, who shop each day for every creature they have, by their ratings (2026-12-31, `ownerShopping.ts`): food for those on their feet (the ambitious most often), healing for the hurt (the cautious), revives for the knocked out (the kind), and now and then a Training Treat (the ambitious with plenty). The least caring buy `leastCarePercent` as often as the most. Vets see a town's hurt creatures first.
- **Using them:** foods are put out in battle (a food of the wild creature's own element doubles its chance to eat, up to 95%; free scraps halve it; below 3 health it eats anything; facing a creature of 3 times its level it always eats, and the chance climbs toward that as the gap grows). Healing goes to the most hurt creature still standing and a revive to the first knocked-out one, with **U**, anywhere.
- **For now** stores, like vets, earn almost nothing and their owners pay the rent. In 2 generated worlds over 2 years, about 13 stores stood after the first year and 1 to 3 closed a year. Health checks clean.

## Creatures at creature stores (the user, 2026-12-31; breeders until then)

Creature stores buy and sell creatures (`src/simulation/creatureStoreSimulation.ts`; the player's side in `playerCreatureTrade.ts`; settings in `CREATURE_STORE_RULES`; the design in CREATURES.md). **Where the older sections below say "breeder", read "creature store"**, and there is no level 10 limit.

- **Two lists:** `pens` (its own, up to 6) and `consigned` (on display for somebody, up to 3). A sale off the display pays the seller three quarters and makes the news (`creature-sold`). The store's profit counts only its margin on creatures.
- **NPCs:** catchers sell each day. Someone with under 50 coins may offer their best creature from level 10 up (20% a day, never gang members). Buyers take the strongest they can afford at half their savings, from any store within reach.
- **Older saves** (v36): breeders become stores; an NPC's closes that night if its town already has one.
- **Measured** (30 days from two 200-day-old worlds, before and after): stores' profit 24 to 35 a day and 21 to 26; 23 and 18 stores to 27 and 24, as the 11 and 13 breeders went; about as many creatures and catchers as before. Few dear creatures sold (3 and 1), since few people that poor own one yet.

## Catchers (creatures step 4, part 2, 2026-12-04)

The user's design (see CREATURES.md): catching wild creatures is a self-employed career, like joining a gang. The numbers are in `CATCHER_RULES` (`src/simulation/catcherSimulation.ts`).

- **Taking it up:** someone out of work and nearly broke weighs it beside looking for work, crime and moving away, if their town has a breeder to sell to and fewer than 4 catchers. The bold like it best.
- **A day's catching:** two trips. For each they buy one of the four creature foods at their town's creature store (1 coin) if they can afford it, or use scraps. A trip with food catches something 40% of the time, with scraps 20%: a level 4 wild creature, any species.
- **Selling:** to their town's breeder at half the list price (10 coins for a level 4), while its pens have room and it can pay (till first, then its owner's pocket). Unsold creatures they keep, up to 3; with 3 they stay home.
- **Giving up:** only when they can't afford even one food, 20% a day; back to looking for work, keeping what they hadn't sold.
- **What it earns:** about 0.8 creatures a day, so about 6 coins after food, roughly a day's living. In 2 generated worlds over 2 years there were 3 or 4 catchers a world at a time (few people stay out of work long), and the breeders' pens held about 15 to 20 creatures between them, waiting for NPC buyers (part 3). Health checks clean.

## Fighting pits (creatures step 7, part 1, 2026-12-04)

Rules in docs/CREATURES.md (step 7); numbers in `PIT_RULES` (`src/simulation/pitSimulation.ts`).

- **Opening:** an empty storefront opens as a pit after the vet, breeder, kennel and creature store, in a town with none and at least 30 people owning a creature.
- **Fight night** (once a week, each pit its own day), before the creature businesses settle: owners from the town and the 2 nearest enter their strongest standing creature for 10 coins (if they have 50), paired by strength, up to 4 bouts. Spectators with comfortable savings come (25% at an even nerve, more for the reckless: `attendChance`), pay admission, and bet on one bout for a stake of 1% to 75% of savings with a 10-coin minimum, by their record at the pits (`stakeFor`, `BET_RULES`; each win in a row multiplies the share by 1.6, each loss divides it, up to 5 either way; the record is `PersonState.pitStreak`). Fights are real. The winner takes both fees; each bout's pool goes to its winner's backers after the pit's 5% cut (rounded down; odd coins to the pit; nobody backed the winner, the stakes go back less the cut).
- The pit's cut is 10% unless its owner sets another (`FoodMarketState.cutPercent`). The pit's takings (admissions and cuts) settle with the other creature businesses; it judges its staff by its fight-night crowds (30 to a pair of hands, up to 3 staff).

**The card and the player (creatures step 7, part 2, 2026-12-04).** Rules in docs/CREATURES.md; code in `src/simulation/playerPit.ts`.
- **The card:** each night's pairings are drawn at the end of the day before and stored on the pit (`FoodMarketState.card`, a `PitCard` with the bouts and the player's bets). Fighters are recorded by owner, slot, species and level. Nothing is paid at that point.
- **On the night:** a bout runs only if both fighters are still there (the same species and level, standing) and both can pay the fee. Those that can't are dropped. Then the player's bets are taken from their savings (void if they can't pay by then), and the NPC crowd comes and bets as before.
- **The player's own fight** runs on the battle screen during the day, against a challenger (not on the card) from the town or the nearest towns, of similar strength. Both pay the fee at the end; the winner takes both; the winner learns from the health taken, as in other battles.
- **Money:** nothing is in transit overnight. The player's stake moves from savings only when the bout runs, so the world's money check holds.
- **Saves:** `card` is optional on a market, so older saves load with no card.

## Keeping creatures and kennels (creatures step 6, part 3, 2026-12-04)

Replaces pets (below, kept for the record). Rules in docs/CREATURES.md (step 6, part 3); numbers in `KENNEL_RULES` and `PET_RULES`.

- **Each day, for everyone:** a scuffle may hurt an NPC's first creature; an NPC who wants more creatures than they keep may buy the strongest they can comfortably afford at their town's breeder; an NPC carries their strongest 6 and boards the rest at the cheapest kennel in reach (their town and the 3 nearest), staying there while it's open. Everyone, the player too, pays the board; what they can't pay for is turned out. With no kennel in reach an NPC lets the extras go.
- **At the end of the day:** anyone carrying more than 6 (a stolen guard, a closed business's creatures) boards the rest; boarders of a kennel that closed move to another.
- **Kennels** take the board as takings, staff by boarders (40 to a pair of hands, up to 2 staff), and review their fee every 30 days.
- **Opening:** an empty storefront opens as a vet, a breeder, a kennel, then a creature store, whichever its town lacks first.
- **Speed:** the creature store and breeder of each town are looked up once a day (a simulated day now runs a little faster than before kennels).

## Pets (creatures step 4, part 3, 2026-12-04; replaced by keeping creatures, above)

Why ordinary people buy creatures until guards come (step 5). The numbers are in `PET_RULES` (`src/simulation/petSimulation.ts`).

- **Buying:** anyone (not a catcher) with fewer pets than they want may buy the cheapest creature for sale at their own town's breeder, by the same rule as luxuries (the more spare savings, the likelier). They want one with savings above 200, and another for every 500 more, up to 3 (the rich collect). Gang members are twice as keen.
- **Wandering off:** about once a year (0.3% a day) an NPC's pet slips its lead and goes back to the wild, so its owner may buy another. Never the player's.
- **Scuffles:** on 3% of days a pet is hurt in a street scuffle (1 to its full health); its owner takes it to the vet or it rests.
- **Breeders** now pay catchers **75%** of the list price, and count their profit as their margin on creatures sold.
- **Catchers** sell to the nearest breeder with room, their own town's or one of the 3 nearest. **Workers** may leave a job to go catching when catching (about 10 coins a day when everything sells) pays more than their wage and a breeder within reach is short of stock (3 or fewer penned). A catcher whose hands are full with nowhere to sell gives up 5% a day.
- **Results:** with one pet each and none wandering off (the first pass), demand saturated within a year and catching stopped paying. With collecting and wandering off, in 4 generated worlds over 2 years there were about 10 to 17 catchers a world throughout, about 2,000 pets, and none above level 4. Compared with the same worlds before pets: more people out of work at year 2 (about 49 against 21: some who leave jobs to catch come back out of work) and fewer in gangs (about 60 against 72). Health checks clean.

## Clues (2026-12-25)

The user: "let the world leave clues". Hints, never announcements; everything in them is true.

- **What towns remember** (`simulation/townStories.ts`): the event log holds the last 200 events, under a day of news once 25 towns are busy. So `endDay` keeps each town's best few events (`STORY_RULES`: 4 a day, one of each kind, for 3 days) as short `world.stories`, about 10 KB in a save. Nothing in the simulation reads them, so they change no outcome.
- **The local paper** (`npc/newspaper.ts`, N): each town's own title, its stories, what people are saying, and small ads, some of which mean something. Whoever owns the press serving the town never has bad news printed about them. N again shows the plain list, the player's own news first; once more closes it.
- **Gossip** (`npc/gossip.ts`): wars, strikes, boycotts, stolen guards, elections, a gang's visit still to come today, and recent stories, with whereabouts in town. Two people near the player pass one on now and then, and anyone the player talks to may add one. Nobody tells the player the same thing twice in a sitting, or gossips about themselves.
- **Traces** (`npc/traces.ts`, `entities/traceArt.ts`): flowers, placards, planks, paint, glass, boxes, bunting and more outside the buildings concerned. Space looks closer. People with nothing to do drift over to a strike, an opening, flowers or a wreck (`crowdSpots` in `dailyLife.ts`).

## Badges (2026-12-25)

`src/badges/badges.ts`, J in the game. Side successes, 39 of them (3 secret until earned). The four for assassinations (5, 10, 25 and 100; the user, 2026-12-30) count only people the player kills themselves, not ones they hire somebody for; an older save starts from the kills the world already has on record for the player. Each badge says how far along the player is; most are read straight from the world, and a few count things as they happen (`BadgeCount`: pit wins, wars won as boss, guards' wins and so on). Earned badges are kept for good, in the save beside the story (`badges`, optional). Counting starts when a save first has them. The simulation never reads them. To add one, add an entry to `BADGES`, and a `BadgeCount` if it needs counting.

## Guards and gang muscle (creatures step 5, 2026-12-04)

`simulation/guardSimulation.ts`, `creatures/fight.ts`. Rules and results in docs/CREATURES.md (step 5).

- **Buying:** each day, once businesses have settled, an NPC owner whose business a gang squeezes buys a guard for it at the breeder in its town: the strongest for sale (up to level 10) costing at most half their savings. Unsqueezed owners buy one now and then (a tenth of the luxury keenness). One guard per business. The player posts their own (below).
- **Healing:** a hurt guard goes to the vet in its town (the owner pays the fee), or rests.
- **At a collection:** a guard on its feet fights the strongest beast the two collectors brought, before any money changes hands. Guard wins: the gang is turned away. Gang wins: the guard is stolen and the collection goes ahead as usual. No beast: turned away. A `guard-fight` event goes in the news.
- **Stolen guards:** the member whose beast won keeps it if they have fewer than 3 creatures; otherwise fences it to the breeder in town at 75% (if it has room and money), or it runs off.
- **The player's guards** (2026-12-25, `simulation/stolenGuards.ts`; rules in docs/CREATURES.md): `stationGuard` and `recallGuard` move a creature between the player and a business. One a gang wins goes into `world.stolenGuards` with its holder, not into the holder's own creatures; `keepStolenGuards` heals it and passes it on each night, and `endRescue` settles the player's fight to get it back. `endDefence` settles the player seeing collectors off in person. A business's `grudge` counts visits turned away running, and past `GUARD_RULES.grudgeAfter` the gang hires muscle.
- **In gang wars** (`wreck` in `gangWars.ts`): a ready guard fights the night's winners, and saves its business if it wins.
- **Fights:** each side uses a random move of its own, as wild creatures do; who starts is a coin toss; the winner gains experience from the health it took.

## Training companies (2026-12-31)

The user's idea: NPCs' creatures should be able to reach level 99 in about 20 years. Code: `trainingSimulation.ts`; numbers: `TRAINING_RULES`.

- **By themselves:** every NPC's creature (carried, boarded, or guarding a business) learns 1 experience every 3 days. The player's don't: they learn from fights and on guard.
- **Training:** a training company (kind `trainer`, in a storefront) teaches 1 experience a session, for 3 coins at first. An owner sends their strongest creatures, one for every 100 sessions their savings would buy, once every 3 days, to the cheapest company as near as they'd go for a kennel. People's sessions fall on different days.
- **The fee** moves as a kennel's does: reviewed every 30 days, up a coin when busier than one pair of hands can teach (15 creatures), down a coin when nearly empty.
- **Opening:** after a vet, breeder, kennel and creature store, in a town where 20 people own a creature and no company is in reach. The player can open, buy or run one.
- **A knocked-out creature** learns nothing until it's back on its feet.

## Media companies (Phase D, 2026-12-03)

The user's idea: instead of fines, a bad name stays (fading a little each day), and "anyone with a bad name (the player, gang members, anyone) can pay a media company to clean up their image, so people will work with them again". The numbers are in `MEDIA_RULES` (`src/simulation/mediaSimulation.ts`).

- **A business like any other** (kind `'media'`, ids `<town>-media-<n>`, in a storefront). Someone opens one in an empty storefront of a county with none, once at least 2 people there have names too bad to be hired; or when the county's media companies all make 3 times the hiring line a day. A builder firm, when one is wanted, comes first; a media company before a luxury store.
- **No suppliers:** a campaign costs the company only its people's time, so nearly every coin is margin. Each hand (owner and workers) runs 2 campaigns a day. It takes someone on when it turned customers away (up to 3 staff, a week between changes) and lets someone go when 3 or more campaigns' worth of time went unused.
- **Customers:** anyone in the county with notoriety 30 or more (too much to be hired) and the price in savings has a 30% chance a day of paying for a campaign, at a company chosen with the cheaper ones likelier (as at luxury stores). Each campaign takes 40 off their notoriety. Mostly freshly arrested gang members (an arrest adds 40).
- **Price:** starts at 12 times the town's usual food price (about 96 coins). An owner who turned anyone away puts it up 5%; one who ran no campaigns brings it down 5%; always between 50% and 200% of the list price. A player who owns one can set the price by hand (R). Each campaign pays the council the sales tax.
- **The player** pays from the businesses panel (**I**, *clean your image*): the media companies in the county they're standing in, cheapest first; any notoriety above 0 can be cleaned, and the player never waits for a free hand (`playerMedia.ts`, `npc/mediaMenu.ts`).
- News: `media-sales` ("Ada's media company polished the reputations of Milo, Fen, at 96 coins a time. \"Misunderstood local entrepreneurs.\"").
- **Result** (2 generated worlds, 2 years; and 2 tutorial worlds, 1 year): about 2 media companies per world with 1 or 2 staff; 31 names cleaned in the first year and 224 in the second (66 in the tutorial worlds' first year). Health checks clean.

## The player in the world (Phase D, slice 1, 2026-12-03)

The player is one more person: `world.people.player` (`PLAYER_ID`, `isPlayer` in `people.ts`). Everything that *happens* to people happens to them by the same rules: wages at closing, food and rent, the bank, the council's allowance, a room once they can pay for one, and being let go (a business losing money, or a new owner reviewing the staff). Nothing that is a *choice* is made for them: the simulation never hires them, tempts them into a gang, moves them to another town, makes them a council worker, opens or buys a business for them, buys property or luxuries for them, or has them develop a plot. They act through `playerActions.ts` instead (and, for building, `playerDevelop.ts`: a site on a plot or floors on top, with a builder firm they pick, run as any developer's site).

- **Arriving** (`withPlayer`): the way anyone comes of age, with no money, in Tin Street (`PLAYER_START_TOWN`), in a home with room if there is one, otherwise sleeping rough. The game adds the player to a new world, and to saves from before (the save format didn't change: the player is an ordinary person record).
- **Asking for work** (`jobAnswer`, `askForJob`): an owner takes the player on, at once, by the same limits as at closing time (`runStaffing`): room for another hand (shops by floor space; farms, mines and factories by their fields and benches; warehouses, depots and builders by their staff limit), work for them (a farm selling all it grows, a factory with material and no pile of goods), open at least a week, no hire in the last few days, and enough profit to pay another wage (or, at mines and factories, a hand's work worth more than the wage). Nobody hires the notorious or someone in the cells. The wage is what the owner would offer anyone today. Taking a job leaves any other. The player always does the business's usual work (never driving).
- **Leaving** (`leaveJob`): a new kind of job news, `left` ("You left Cal's farm, giving up 10 coins a day.").
- Actions happen between days and move no money, so the daily money ledger still holds.
- **In the game:** talking to any business owner offers *Ask for work* / *Quit my job* / *Never mind* (`npc/playerTalk.ts`); the owner answers with the reason if not. The corner shows "Day 3 · 14 coins · Farm hand, 10 a day"; the morning notice shows the change in the player's money, or news of their own job. The news calls the player "you". The player is never drawn as one of the townsfolk.

## The player's threats and gangs (Phase D, slice 2, 2026-12-03)

The user's design. Walking up to anyone the world knows opens *Talk / Threaten / Mob up / Never mind*; with a business owner, *Ask for work* (or *Quit my job*) sits after *Talk*. *Talk* is the person's usual conversation (Marta's starter creature and healing included). All of it is in `playerActions.ts` (`PLAYER_RULES`) and `npc/playerTalk.ts`.

- **Threats always work.** Nobody resists yet, and there are no police for the player's crimes yet; the cost is notoriety (robbery and extortion +15, demanding a job +10, joining a gang +20 as for anyone). At 30 owners won't hire the player when asked nicely; it fades by 1 a day out of a gang.
- **Demand a job** (`demandJob`): the owner always takes the player on, as one more on the staff (nobody else loses their job, even past the shop's room), at the wage they'd offer anyone. After that the usual rules apply: a business losing money still lets its newest worker go.
- **Extort for cash** (`extort`, `extortionDemand`): what a gang would ask (what the business made over 3 days, plus a sliver of the owner's fortune, at least 20), as far as the till and then the owner's pocket go.
- **Rob** (anyone who owns no business): every coin they have on them; what's in the bank is safe.
- **Once every 3 days:** someone the player squeezed for money has nothing more to give until then (`threatenedDay` on the person). The player can't squeeze their own gang's members.
- **Money only changes hands.** In a gang, half of what the player takes goes into the kitty (`gangCutPercent`), and taking anything counts as providing.
- **Mob up** (`mobUpAnswer`): with a gang member, the player joins their gang (and moves into its house, as anyone does); with anyone else, they're asked to start a new gang with the player, or, if the player is in a gang, to join it. They say yes if they're hard or desperate enough (`willMobUp`: ruthlessness, plus 0.25 if struggling and 0.1 if out of work, at least 0.6); officers, councillors and business owners never do. A new gang is named by the player (`gangNameProblem`: 2–24 letters, numbers, spaces, hyphens and apostrophes, not taken; "the" is added), with a suggestion if left blank.
- **Never killed:** the gang never sends the player on its collections, so providing is up to them. A player who brings nothing in for 30 days is thrown out (`kicked-out` news, and they lose the gang's free bed), never killed. If nobody in the gang provides, it falls apart as any gang does.
- **News:** "You robbed Abel of 40 coins." "You leaned on Bea and walked out of the farm with 60 coins (30 of it to the gang)." "You threatened Edda into a job at the farm, for 8 coins a day." "You and Abel banded together as the Night Owls." "The Night Owls threw you out: nothing brought in for a month." The corner shows the player's notoriety once they have any.

## The player's businesses (Phase D, slice 3, 2026-12-03)

The user's design: "invest my money somewhere and collect passive income", by buying in, or by threatening the owner into making the player a silent partner or selling. "I don't think it should be 100% of the time like demanding a job ... the more I threaten them the more likely." All in `playerActions.ts` (`PLAYER_RULES`); the menus in `npc/playerTalk.ts`.

- **Prices** follow the world's own investors (`priceOf`): what the owner would ask anyone (`askingPrice`: the business's average profit over the required return, plus the till, plus their attachment), never less than the till plus 100. Banks aren't for sale; a business needs a week's takings to be priced, and a wrecked one can't be.
- **Make an offer** (any business owner): *Buy the farm (N coins)* or *Buy a 25% share (N coins)*, the share costing that part of the price. The owner always agrees if the player has the savings (pocket, then bank accounts). Nobody sells a share in a business losing money, and partners never hold more than half of one business between them.
- **Silent partners** (`partners` on a business): after every business settles up for the day, each partner is paid their share of that day's profit, from the owner, as far as the owner can pay. Nothing on a losing day. A partner who leaves or dies loses their share; if the business is sold, its partners keep theirs (except the buyer's).
- **Owning one outright:** the player is its owner like anyone else (`handOverBusiness`, shared with the investors): the seller loses their living and the flat above, the player leaves any job, and spare takings come to them at closing. The simulation keeps running it; the world's investors and politicians never buy or seize it from the player.
- **Threatening an owner** adds *Demand a cut* (a 25% share for nothing) and *Force a sale* (half the price). Neither always works (`giveInChance`): 15%, plus 20% for each time the player has threatened that person before (for anything: robbing, extorting, demanding a job or these), less up to 20% for nerve, at most 90%. Each try adds notoriety (10 for a cut, 15 for a sale), counts as one more threat, and can be made once a day per owner.
- **The corner** shows how many businesses the player has a share in, and each morning's notice how much of the day's change came from shares.
- **Bank loans** (the user, 2026-12-03: "the SBA program allows loans with 10% down payment as long as the business is cash flowing"). Choosing to buy a business or a share asks *Pay cash* or *Bank loan, 10% / 25% / 50% down*; a loan then asks how long: *Over 100 / 200 / 300 days*, each showing its daily payment and warning when it's more than the business makes. The terms are the banks' own (`BANK_RULES.interestPercent`, 15% flat on what's borrowed), from the bank that lends in the player's town. The bank lends only if what the player would make a day (the business's average profit, or the share of it) covers the payment, and only what it can spare above its reserve. The bank pays the owner at once; each day after that the payment comes out of the player's savings, good days and bad, interest into the bank's till and the rest into its vault (`BusinessLoan` in `WorldState.loans`). Seven missed in a row (`LOAN_RULES.missedPaymentsToLose`) and the bank takes it back: a share is cancelled, a business goes to the bank's owner, and the rest owed is written off. The corner shows what the player owes; the morning notice what went to the bank.
- **Cheaper businesses** (the user, 2026-12-03: "a business that only cash flows 30 coins shouldn't cost 7,000 coins ... somewhere between 800-1000 coins maximum, especially since a good percentage of businesses fail"). Buyers now want `businessRiskMultiple` (8) times the return they'd want of a loan or a building (`businessReturnPercent`), so a business pays for itself in a few weeks; nerve and the market's risk still move the price as before, so investors and owners still disagree about it. Developers' sums for new buildings are unchanged. With prices this low, loans run 30, 60 or 90 days.
- **Repairs take time.** *(Superseded the same day by builder firms; see* Repairs by builder firms*.)* Every repair took `repairTakesDays` (3) days counting the day it was paid for.
- **Wrecking with a creature.** A creature's power wrecks every business whose door is within its reach (plus a tile): shelves emptied, shut until the owner pays for repairs and the crews finish (a repair under way starts over), +10 notoriety. The player's own businesses aren't spared.
- **Distressed sales.** A wrecked business can still be bought (not a share of it): for half of what's left of its worth to its owner after the repairs still to pay and the takings lost while it's shut (`priceOf`), never less than its till plus 25. The offer says so: "Mind, it's wrecked: shut 3 more days, and 40 coins to pay for repairs." Wreck it, then buy it.
- **Creature powers as a threat** (the user's idea). When the player's creature uses its power and breaks something, the owner of the nearest business within 6 tiles beyond the blast comes running, at a sprint, and pays as if extorted ("FINE! FINE! Take everything!"): the same amount, notoriety and gang cut as *Extort for cash*. Only someone who would pay (not the player's own, not their gang's, not someone squeezed in the last 3 days). Scene-only: `panicNearby` in WorldScene.
- **Your businesses panel** (`portfolio.ts`, key **B**; the user, 2026-12-03, reshaped 2026-12-09). A summary at the top: Businesses, Buildings, Net Worth, Total Assets (property's market value plus the player's savings in every bank), and Total Debt (bank loans plus mortgages). Then the *What you own* spreadsheet, in two groups, *Businesses* (shares included) and *Buildings*, one row each: market value (a business's sale price today, its share of it for a share; a building's value), daily income, loan payment, and cash flow (income less payment), with a total row. A business in trouble or a negative cash flow is drawn in red. Below: *Needs attention* (trouble, empty buildings, loans the holding doesn't cover), *Bank Loans & Mortgages* (owed and days to go, missed payments), and offers. The sheet draws the table at fixed columns (`TABLE_X` in `UIScene`), since the font is proportional.
- **Selling** (the user, 2026-12-03: sell "to the highest bidder, like normal businesses", or "get approached when an NPC wants to buy theirs ... only valid for 2 days"). In the businesses panel, **S** opens the sell menu (`npc/sellMenu.ts`): offers first, then each business or share the player holds. Picking one shows the best 3 bids (`bidsFor`): everyone in its county with money to invest (`bidFor`: at least `minInvestorSavings`, not jailed, not an officer) bids what it's worth to them less `bidMarginPercent` (10%), less repairs and lost takings if it's wrecked, no more than they can pay and keep `keepAfterBuying`; for a share, that part of it, and its owner may buy it back. Buyers want a week's takings and a profit, so a new or losing business gets no bids. Any loan on it is paid off in full from the price first (interest and all, as with buildings); if the price and the player's savings can't cover it, no sale. A council worker who buys leaves the council's staff.
- **Running a business by hand** (the user, 2026-12-03: "using the B panel ... everything can be done remotely"). In the businesses panel, **R** lists the businesses the player owns outright (`npc/manageMenu.ts`; actions in `simulation/management.ts`). For each: **price** (shops and luxury stores only; the others sell at market prices) from 70% to 150% of its usual price, which it then keeps to, whatever its manager would do; **wages**, 8 to 15 a day, paid to everyone on the staff from that day and offered to new hands (no bidding higher when nobody's looking); **hire** the first hireable person out of work in its town, or **let go** the newest hand. Hiring or firing by hand takes staffing off the manager (`staffByHand`: no hiring or firing at closing) until the player hands it back. Anything not set, the manager keeps deciding. The settings (`setPrice`, `setWage`, `staffByHand`) live on the business and are cleared whenever it changes hands. The panel tags each business with what the player set.
- **Buying buildings** (the user, 2026-12-03: become "the landlord for another business or for your own business"). In the businesses panel, **P** lists the homes and business buildings for sale in the town the player is standing in, cheapest first, six at a time (`npc/buildingMenu.ts`; rules in `simulation/landlord.ts`). The player buys on the same terms as anyone (see the property market): the council's at half their value, a bank's at their value, a person's at 10% over (and at least what they owe on it); gang houses aren't for sale. Paying is like buying a business: cash, or 10/25/50% down and the bank lends the rest over 30, 60 or 90 days, if the rent covers the daily payment. The loan is the building's own (`PropertyState`), so missing 7 payments loses it to the bank. From then on the rent of everyone living or trading there comes to the player. The panel lists the player's buildings with their rent and loan, counted in the daily cash flow. Nobody buys the player's buildings without them choosing to (see selling, below).
- **Raising the rent** (the user, 2026-12-03: "let me raise business rents"). **L** in the panel lists the player's buildings; for one with someone else's business in it, the player can set its rent to 100, 125, 150, 200 or 300% of its usual (`RENT_RULES`, `setRent`). The tenant pays it every day, open or not; the building is worth 30 days of the new rent. The business keeps its `usualRent`, which repairs and politicians' buyout offers still go by. Measured over 60 days on 12 shops in a county world: at the usual rent they averaged 12.8 profit a day with 15 staff; at 200%, 5.8 and 12 staff; at 300%, about 0 and 6 staff, none closed yet. A business that does close leaves the storefront empty, and whoever opens there next pays the usual rent. Home rents follow the town and can't be set.
- **Selling buildings** (the user, 2026-12-03: offers "like businesses", 2 days). From a building in the **L** menu, *Sell it* shows any offers for it, then the best 3 bids (`buildingBids`): people in its county who could buy it to let (`canInvest`, and their bank can lend it all), bidding 85% to 115% of its value by ambition. Their bank lends them the whole price, paid back a day's rent at a time; the player's own loan on it is paid off from the price. **Offers** (`WorldState.buildingOffers`, `BuildingOffer`, event `building-offer`): where an NPC in the property market would have bought one of the player's buildings (an offer of at least 10% over its value, money and a bank loan ready), they make an offer instead, good for 2 days, shown in the morning notice and the panel. They're rare, as NPC property buying is: with 5 buildings, 1–2 offers in 120 days; with 20, about 6.
- **Offers** (`WorldState.offers`, `SaleOffer`). Each day, an investor who looks around and finds nothing to buy outright may make an offer for one of the player's businesses in their county (not a wrecked one), if what it's worth to them (less the bargain) is at least its worth to the player and beats any offer already standing for it. An offer made at the end of day N is good on days N+1 and N+2 (`OFFER_RULES.goodForDays`), then lapses at the end of day N+2; it's in the morning notice, the town news and the panel. Taking it pays the offered price, if the buyer can still pay. In a county world, a player with 4 businesses saw offers on about 15–65% of days, at about what the business is fairly worth: less than the attached owner asked, so the money is in buying cheap (threats, wrecks, forced sales) and selling at fair value.


## Municipal buildings and elections (Phase F, step 1, 2026-12-06)

- **The municipal building** (door `c`, `BuildingKind` 'municipal'): one in every town, the council's hall. It is part of the map, never on sale, never owned, rented or run, and it never counts as a business or a storefront. Generated towns get it from their plan (`townBuilder.ts`, set before the storefronts: on the empty garden nearest the road in, else a field, else a home). Hand-drawn towns place one in their map (Tin Street and Crestview). It doesn't count toward police officers or council seats (`worldGenerator.ts`).
- **The look** (`entities/buildingArt.ts`, `roofLook`): a white roof with a thick gold outline (4 px, against the usual 2 px darker edge), white brick at the front, and a sign reading TOWN HALL by its door (`npc/buildingLabels.ts`).
- **Election calendar** (`simulation/elections.ts`): every town and the county vote every 50 days (`ELECTION_RULES`). A town's place in the cycle is its position in the sorted list of towns, so up to 100 towns have one or two towns voting on any day. The county's Federal election falls on day 25 of each cycle, so it never shares a day with the first 25 towns. Days count from 1.
- **Election days** (`endDay`): on a town's election day the news gets an `election-day` event with how many people are in town to vote (everyone there, jailed people excepted). On the county's day it counts everyone in the county, from anywhere. Nobody stands and nobody wins yet: candidates, voting and results are the next steps of phase F.

## Council elections, policies and town statistics (Phase F, step 2, 2026-12-06)

- **Councils** (`simulation/councilSimulation.ts`) have three policies (`CouncilPolicies`): the sales tax, a share of a shop's takings from 1% to 10% (default 5%); universal basic income, the most anyone gets from the council in a day, 0 to 20 coins (default 6); and subsidised healthcare, yes or no (default no). `POLICY_RANGES` and `isPolicyValue` give the legal values, and `enactPolicies(council, platform)` sets the policies a platform names, if they are legal. Council jobs are one for every 10 residents (`COUNCIL_RULES.residentsPerJob`), a fixed rule, not a policy. A council's policies are `policiesOf(council)`; the world uses them for sales tax, the allowance and healthcare.
- **Platforms and votes** (`simulation/platforms.ts`, the user's design, 2026-12-06): each person's traits set their preferred level on each policy. Ambition sets sales tax (ambitious people want 1%, the rest 10%); ruthlessness sets basic income (ruthless people want 0, gentler people 20); nerve sets healthcare (nerve of at least 0.5 wants it free). A candidate campaigns on their own preferences, except when the town is short of money (its treasury below its reserve target: seven days of wages, plus the subsidy if it pays for healthcare). Then every candidate asks for the same tax, from 5% at the target to 10% at an empty treasury, and nobody asks for free healthcare. A voter backs the candidate whose platform is closest to their own: each policy's gap as a share of its range, healthcare counting as a whole gap. Equally close candidates share the vote by appeal.
- **The council enacts its mayor's platform** on election day (`councilElections.ts`), so the policies change at each election.
- **Free healthcare** (`endDay` in `world.ts`): while a council has the policy and its treasury can pay the subsidy (20 coins a day), its town's vet is paid that each day from the treasury and sees patients for nothing (guard visits too). The vet's takings are the subsidy. When the treasury can't pay, the subsidy stops and fees come back.
- **A council clinic** (`simulation/clinicSimulation.ts`, the user's decision, 2026-12-06: option 1): a town with no vet, whose council has the policy and a treasury of at least its reserve, gets a vet in its municipal building (`<town>-vet-council`). An unemployed person from the town (the first by id) runs it as a shop owner; the council puts 50 coins in its till to open it. It closes when the policy is switched off or the treasury drops below the subsidy: its till goes back to the council, its owner and staff are unemployed again, and gangs and police drop it. Opening and closing use the `shop-opened` and `shop-closed` news.
- **Councillors and mayor** are kept on the council (`councillors`, `mayor`) and in `world.politicians`, which is what gives a councillor the chance to buy a damaged business cheaply. Anyone voted out is removed from `politicians`, and goes back to being a shop owner (if they own a business) or unemployed.
- **Who votes**: everyone living in the town who is there on the election day (the player included). **Who stands**: the town's councillors always stand again; other people stand if they are unemployed, workers, shop owners, gang members or police officers, by the NPC decisions below. An officer may stand only if another officer stays on the beat, so no town is left unpoliced.
- **Ways out**: a gang member who wins leaves their gang (it carries on without them; if they were its last member, it breaks up and its kitty is theirs; if they slept in its house, they're turned out). A police officer who wins leaves the force, and their officer record goes with them. Either way they take the politician role and leave any job, as the news says (`leftGangs`, `leftForce`).
- **How people vote** (`simulation/voting.ts` and `platforms.ts`): every vote counts the same. Without a supervisor, a voter backs the closest platform, with ties shared by appeal (1 plus savings in thousands, capped at 10 thousand). **Bribed supervision**: a candidate can bid to a gang to supervise the town's vote. Each gang backs its highest bidder (only bids the candidate can pay count). If rival gangs are each bribed, they fight, and the stronger one (the chance is its share of the members' fight strengths, which come from ruthlessness) supervises. The supervising gang's members each fight one voter from outside the gang, in order; a voter who loses backs the briber. The winning bid is paid from the candidate to the gang, whether or not they win. Counting (`countVotes`): the most votes win the seats, ties go to the earlier name, and nobody with no votes wins. Seats are one for every 12 buildings (not counting the municipal building), and at least one.
- **Results** (`simulation/councilElections.ts`, run at the end of each day): a winner who wasn't a councillor becomes one, takes the politician role and leaves any job (or public job on the council). Nobody elected leaves the council as it was. The result is a `council-election` news item: the mayor, the councillors, and anyone voted out. Each election uses its own seed from the world's seed, the day and the town, so the same world always gives the same vote.
- **Town statistics** (`simulation/townStats.ts`): `townStats(world, town)` and `allTownStats(world)` work out, from the world as it is: population; people by role (workers, jobless, shop owners, gang members, officers, catchers, councillors); homeless; average and median savings; businesses, shops, wrecked businesses and empty storefronts; average shop price, rent and wage; gangs based in the town; council treasury, public jobs and average income; the policies; and the mayor and councillors. Nothing is stored, so saves don't change for them. Showing them to the player is still to come.
- **Town statistics screen**: T (in the game) opens every town's figures as words (`npc/townStatsPanel.ts`), from `townStats`. It lists the councillors and mayor by name, and marks the town the player is in.
- **Saves**: a council's policies, councillors and mayor are saved (missing in older saves: the defaults and no councillors yet). The `council-election` news item is saved too.
- **Timing**: the first elections are on day 50 (Crestview), then Tin Street on day 51, and the Federal election on day 75. No town votes before day 50.

## The presidential election (2026-12-23, the user's design)

`simulation/presidentialElection.ts`, settings in `PRESIDENT_RULES`. On the Federal election day (75, then every 50 days) everyone free in every town votes at once, one vote each, and the most votes is County President until the next one.

- **Who stands**: the President again, up to 3 mayors (the ambitious likelier), and the player if they put their name down (G, then Run for County President), as often as they like.
- **How people vote**: as for a council (closest views, moved by feelings, ties by savings). Candidates vote for themselves.
- **Gangs**: a candidate can bribe any number. Each takes the highest offer that can be paid, and works every town it has members in: members vote for their paymaster, and each fights one voter there, who does too if they lose. Two bribed gangs in one town fight over it. NPC candidates split a share of all their savings between the strongest gangs. Coins go from the candidate to the gang.
- **What the President does** (2026-12-23, `simulation/presidentTaxes.ts`, settings in `PRESIDENT_TAX_RULES`): sets special taxes on the kinds of business doing extra well (making at least 1.5 times the average business's profit), at 10, 20 or 30% of each day's profit. The owners pay. The President keeps 25%, and the rest is spent on the people the same day: the hungry are fed first, then it goes to councils to hire with if 3% or more are out of work, or else it's an allowance for the poorer half. What doesn't share out waits in `world.countyFund`. A tax lapses when its kind is back to average. NPC Presidents choose every 10 days (at most 3 kinds, harder the more ruthless; the ruthless spare their own line of business). The office is held beside a council seat, and the Federal council isn't built.
- **The player** can run only once the story's own election in Chapter 10 is over (`isStoryOver`), and sets taxes from the G menu.
- **Measured** (2 worlds, 60 days, 10 of them taxed): about 9,000 to 11,000 coins raised; people with under 20 coins fell from 76 to 69 and from 86 to 54; 3 to 5% fewer businesses. Few people are out of work, so most of it goes on allowances.
- **Measured** (2 worlds, 3 elections each): about 880 voters and 3 to 5 candidates; the winner gets 240 to 450 votes. Few gangs last (0 to 2 in most worlds), so buying every one moved fewer than 15 votes.

## Election adverts (2026-12-23, the user's design)

`simulation/electionAds.ts`, settings in `ELECTION_AD_RULES`. In any council or presidential vote, a candidate can pay a media company to make voters think they like them more than they do.

- Each voter sees a candidate's adverts with a chance that rises with the coins spent per voter (5 coins each reaches 40%), and never passes 80%. Someone who saw them votes as if they felt 100 points warmer, for that vote only. Two sides' adverts offset each other.
- Adverts are paid for win or lose, on the day, to the candidate's own media company or else the nearest open one. With none open anywhere, nobody advertises and nobody pays.
- NPC candidates who are ambitious (0.5 or more) and have 60 coins spend 5 to 20% of what they have. The player plans theirs from the G menu.
- A county with no media company gets one opening when a vote there is 10 days off or less, if a storefront is empty.
- **Measured** (2 worlds, 200 days): about 60% of council votes had adverts, about 110 coins each time, and some media company was open on 80% of days. 10 or 11 companies opened in all.

## The toxic cloud (2026-12-23, the user's design)

`simulation/toxicCloud.ts`, settings in `CLOUD_RULES`; only the story sets it off. It wrecks every business in the towns named, and kills everyone living there but about 8%, who move to the nearest standing town with no home. One buyer gets the dead's money and property, buys the living's wrecks at half the bargain price, and buys buildings at 20% (from owners) or 10% (from councils) of the council's price. The player is never killed or bought out. No money is made. `world.resettling` then brings one newcomer a day to each town from day 7 until it's as big as it was, each with the usual newborn's 300 coins (counted as printed money).
- **NPC decisions** (`simulation/electionDecisions.ts`). Who runs: each adult stands with a small chance (`DECISION_RULES.runPercent`, 5%), scaled by ambition. Those with less than the town's median savings are 1.5 times as likely, and gang members and police 2 times (the "ways out"). Who bribes: a candidate who is at least 0.4 ruthless and has 100 coins or more bids to the strongest gang in town, a share of their savings (10% plus 30% times ruthlessness). The player never makes these decisions; their stand and bids come in as `playerStands` and `bids`.
- **The boss's orders** (`simulation/gangBoss.ts`, the user, 2026-12-24): a gang runs on three standing orders. How hard it squeezes sets what it aims to pay members against the wage it has to beat (85, 100 or 120%), and its cut moves to match. Refusals sets how keen it is to punish (half, usual or double). The skim is what the boss takes of each share-out before the rest is split (0, 10 or 25%). An NPC boss's ambition, ruthlessness and nerve pick them (below a third, the middle, above two thirds), checked every night, so a new boss changes the gang. A player who is the boss gives their own from the gang page (K, then O). The player leads any gang they found. Next, agreed and not built: gang elections, threats and coups; smuggler protection; gang wars.
- **Gang leaders** (`simulation/gangLeaders.ts`, the user's design, 2026-12-06). A member's score is their creatures' attack, their money (a point per 100 coins) and 10 points a business. The members' mood toward the leader moves **once a week**: up if the gang brings in more a day and has more members than the week before, down if less, with changes under 5% ignored. At -10 they overthrow the leader. (Until 2026-12-24 the check compared the gang with itself, so moods never moved and nobody was ever overthrown.)
- **Smugglers and protection** (`simulation/smugglerProtection.ts`, used by `blackMarket.ts`; the user, 2026-12-24). As goods come in: a gang in town hijacks an unprotected run (5, 12 or 25%, by the boss's refusals order), and the goods go in its stash; the police search 30% of runs, and an officer acts on it as often as they are honest (1 less ruthlessness), taking the goods and fining the smuggler. A smuggler picks the cheapest gang in town before each run, if their likely loss, weighed by nerve, is more than the fee (15, 25 or 35% of sales, by the boss's squeeze). The gang pays 10 coins a search to the officer, which counts toward promotion; with an empty kitty it can't. Gang members smuggle free. `GangState.clients` holds who pays and how much so far. News: `smuggling`. The nightly trade no longer touches the player (it used to buy goods with their coins, and sell goods they held).
  - **Measured** (2 worlds, 1 year): about 107,000 coins a year from smugglers and 133,000 from shops (172,000 before, with no smuggling income); 97 and 168 busts, 80 hijackings each; 1.40 and 1.28 gang members per 10 workers; black market sales about 1.3 million coins.
- **Gang elections** (`simulation/gangElections.ts`, the user, 2026-12-24). Every gang votes every 50 days, on its own day, and at once when it has no boss. The boss stands against up to two ambitious members (0.5 or more), and the player if they've put their name down. One member, one vote: weighed by strength, how the voter feels about each candidate, and the boss's mood and skim. A ruthless candidate (above two thirds) leans on two timid members, who vote as told and like them 20 points less. News: `gang-vote`, `gang-leader`.
- **Coups** (same file). Once the mood is -3 or lower, a bold, ambitious member has a 5% chance a night of trying. The bigger side wins. An NPC boss who loses is killed, and **everything they owned goes to the next boss** (`buildingFallsOn`, as when Town Hall came down); a plotter who fails is robbed of the money on them and thrown out. News: `gang-coup`.
- **The player in gang politics** (`simulation/playerGang.ts`): standing, leaning on members (nerve decides), and a coup, which is a battle against the boss and every loyal member the player's backers don't match, up to 6 creatures. The player is never killed: brought down as boss, or beaten in a coup, they lose the money on them and their place.
- **The black market belongs to the gangs** (`simulation/blackMarket.ts`; the user, 2026-12-31; creature stores sold it before). Each night: smugglers bring in what the gangs working their town are short of; matching customers buy from a gang's stash (`GangState.stash`), the gang with more turf in their town getting more of them; then each gang low on an item buys more from smugglers at 70% of the price, out of its kitty. `GangState.trade` is about what it sells a day in each town, which bosses weigh before a war (`envyTimes`, `leastTrade`).
  - **Measured** (30 days from two 200-day-old worlds, before and after): creature stores' profit about 80 a day to 22; gang members 70 to 106 and 77 to 101; what a member gets a day 14 to 27 and 12 to 23; sales about the same, 4,100 to 4,500 coins a day. The busiest town bought about 1,060 a day and the quietest 25.
- **Cherry-Leaves and Zoom-Dust** (`simulation/jokeGoods.ts`, rules in `JOKE_GOODS_RULES`; the user, 2026-12-24). Two joke goods gangs make for free and sell each evening, before the black market. People with ambition under 0.2 buy Cherry-Leaves and people with nerve over 0.8 buy Zoom-Dust (one kind each, whichever suits them more); not gang members, the jailed or the player. 1 coin a day, plus 1 for every 1,000 saved, at most 25, always keeping 10 in the pocket for food. The coins go into the kitty; gangs in the same town take customers in turn. Nothing else happens to customers but what they say. News once a week: `joke-goods`.
  - **Measured** (2 worlds, 1 year): about 96,000 and 100,000 coins a year; 1.22 and 1.46 gang members per 10 workers (1.15 and 1.30 before); no problems found. At first (cut-offs of 0.25 and 0.75, 1 more coin per 400 saved) it was about 160,000 a year, with 1.44 and 1.77 members.
- **Gang wars and alliances** (`simulation/gangWars.ts`, rules in `WAR_RULES`; the user, 2026-12-24). Played out at the end of `endDay`, on the finished world.
  - **Why**: only money. From day 60, once a week, a boss whose members get under 10 coins a day may look at richer gangs in their own town or the 3 nearest. They attack if they have at least a 55% chance and the likely prize (60 days of the target's income) is worth more than the likely loss. A gang stays out of wars for 60 days after one.
  - **Allies**: gangs from the 6 nearest towns, up to 2 a side, for 25% of the turf; the losing side can beg once, for 40%. They weigh the odds, and refuse a boss they can't stand. A nervous defender with poor odds may pay the attacker off.
  - **The fighting**: 4 days' warning, then a fight a night, first to 3. Strength is 8 a member plus the levels of their creatures. Each night wrecks 15% of the town's businesses (2 to 8, never builders); repairs are as usual. Politicians, then rich ambitious people, bid for the ruins.
  - **The end**: the losing boss is killed and their estate goes to the winning boss; the rest join the winners broke, half their money to the boss and half to the crew; turf and smugglers change hands. A gang can protect smugglers wherever it has turf. News: `gang-war`.
  - **The player** (`simulation/playerWar.ts`, `npc/warMenu.ts`): declares, allies, joins, buys off, fights once a day, and as an owner pays or fights to be spared.
  - **Measured** (2 worlds, 1 year, 25 towns): 10 and 8 wars declared, 8 and 6 won, 2 and 1 paid off; 74 and 45 businesses wrecked; 1.15 and 1.30 gang members per 10 workers; no problems found.
- **Measured** (2 worlds, 1 year): challengers won 30 of 118 votes; 11 coups, 9 of them won; 10 bosses killed; 1.51 and 1.19 gang members per 10 workers (1.10 and 0.97 before).
- **Police staffing** (`simulation/policeStaffing.ts`, the user's design, 2026-12-06): each town wants one officer for every 20 residents (at least one). At dawn a short town takes on one jobless or working person (3% a day); an over-full town lets an officer go. Officers are paid from the council treasury each day (rank 0 at the minimum wage, plus 4 coins a rank), as far as the treasury goes, with one `police-pay` item per town a day. Officers are promoted by bribes taken: 5 for rank 1, 15 in total for rank 2. News: `police-change` (joined, left, promoted). In a three-year world, 49 joins, 14 leaves and 4 promotions; the officers track population in every town.
- **Why people feel that way** (`simulation/reasons.ts`, `WorldState.reasons`, 2026-12-29): beside each score, up to six causes, added up (what, who did it, how many times, the last day). Between two NPCs only grudges are kept, and only while the score is below 0. Older saves have none, so those feelings show as "an old grudge". It's only for the R screen (`npc/relationshipsPage.ts`); nothing in the simulation reads it. New code that changes a feeling should go through `feel` (or `soured`) so that it has a reason.
- **Relationships** (`simulation/relationships.ts`, the user's design, 2026-12-06): each pair of people who have dealt with each other has a score from -100 (hate) to +100 (love), kept once per pair (sorted ids), and removed when it returns to 0. The player's Love Scale is the score in 0–10. Five interactions move it: a firing (-20), a pay cut (-10), a threat (robbed -30, extorted -20, demanded job or cut -15, forced sale or wrecked -25, against the victim toward the threatener), and a fair wage (+1 a day when paid at least the living cost). Player actions and the day's events update it through the same helper (`record`). Pairs with someone who has gone are dropped each day. Saves keep it as `world.relationships` (missing: none). Prices: a shop's townsfolk pay its price moved by their goodwill toward the owner, the average score over the townsfolk who know the owner (strangers don't count): up to 25% off when they love, up to 25% more when they hate (2026-12-06: 25%, from 10%; 50% was tried and cut the population by about 7% over three years, against none at 25%). Passing trade pays the posted price. Townsfolk prices are rounded to the nearest whole coin (never a fraction, and at least 1). Passing trade was cut from 3 to 2 customers a day on 2026-12-06: with 1 the population halved in three years; with 2 it holds, with fewer shops (291 against 412) and more of the money in the richest 10% (71% against 60%). In a one-year world (seed 5, the full generated map), 53 of 199 shops had townsfolk paying a different price by the end of the year, but the largest difference was 1 coin, because shop prices are a few coins and a 10% move rounds to 0 or 1. Sale prices: whenever a seller agrees a price with a named buyer, the seller's score toward the buyer moves it by up to 25% (`salePrice`, the same rule as shop prices): a loved buyer pays less, a hated one more. It covers the player buying a business, investors buying and bidding, politicians' buyout offers, and property sales. Love and hate in deals and votes (the user's rule, 2026-12-06): love always helps a deal go through, hate never stops it, it only makes it dearer. A politician's buyout offer and a property sale are judged on the owner's own price, with a loved buyer accepted as if up to 25% higher; the price paid is the one moved by the seller's feelings, and a property sale never falls below what is still owed. In votes, a voter sees a candidate they love up to 0.5 platform-gap units closer and a hated one 0.5 further, so a hated candidate can still win. Open: owners' offers can be under value, so a loved buyer can buy below value; investor purchases have no refusal to boost. Transfer tax (2026-12-06, the user's rule: only on a sale, never on income, gambling winnings or death): 5% of the price of a building or business sold between people (`transferTaxOn`, council rules). The seller pays it out of their proceeds into the town's council, which spends it on public jobs and the poor's allowance. A property sale's tax comes out of what is left after the loan. Money is moved, not made. Gang kitties nobody can claim now go to their town's council (they used to vanish). Three years, passing trade 2: population 953, the world balances. Not yet: a tax on luxury goods and pit bets, and a customer-facing sales tax on goods (shops already pay 5% of takings to the council).

Births rise with the population (2026-12-23, the user: "just like real families do"): each day about 0.37 babies for every 1,000 people, and 0.185 people coming of age for every 1,000 in a county (`MIGRATION_RULES`), about 1.5 times as many as before to begin with. Before that (2026-12-06): every 5 days a baby is born into a home with room, in a town that has one (towns take turns). The baby has no money and no job, and is an adult in the model (children aren't modelled yet). Over three years with passing trade at 2: population 948 (846 without births). Rent rises: when the player sets a tenant business's rent up, a `rent-set` event is recorded and the tenant sours on the landlord (-15). Not yet: hiring and robbery. (Over three years, with these rules: population 834, 290 shops; the world stays healthy.)
- **Not yet**: the Federal election's result (it will use county statistics); the politician career; the player's controls for standing and bribing (`playerStands` and `bids` exist in councilElections.ts but nothing feeds them yet); relationships (ROADMAP step 4).
- **Fixed while building this**: the day's council work used to rebuild the council without its policies, councillors and mayor, so elections had no lasting effect; a councillor who died stayed on the council. Both are fixed, and the health checks now flag a councillor who isn't a politician, or a mayor who isn't a councillor.

## Strikes and boycotts (2026-12-25, the user's design)

`simulation/disputes.ts`, numbers in `DISPUTE_RULES`. Only the subplots start one; the simulation never does by itself, and never at the player's own business.
- **While it's on**, the business takes nothing (its customers go elsewhere) but still pays rent. In a strike the staff aren't paid. Nobody is hired or let go and the wage doesn't drift. Its sign says STRIKE or BOYCOTT.
- **How it ends:** each night the owner may give in, with a chance of up to 30% depending on their nerve. After 5 days they've held out.
- **Afterwards**, for 20 days: if they gave in, prices are 20% lower or wages 20% higher; if they held out, prices are 12% higher or wages 12% lower (never under the minimum wage). Then it's back to the going rate. It also ends if the business is sold.

## What the police know (2026-12-27)

**Decided with the user:** police know only the crimes they directly witness by being near, and then step in. Numbers in `WITNESS_RULES` (`config/economy.ts`).

- **Gangs** (`src/simulation/witness.ts`): each officer living in the town has a chance of being near, from the town's size and whether the business is on their beat. The first who is there is the witness; nobody there, no investigation. The gang's notoriety still rises either way (that's the town talking, not the police).
- **With the player there**, an officer who can be seen near the door as a robbery starts counts as the witness (`WorldState.seenToday`), and the day is planned again with them in it.
- **The player** (`src/simulation/playerPolice.ts`, lines in `src/npc/officerLines.ts`): an officer out of doors within 9 tiles and with a clear view (`inSight`) sees robbing, extorting, threats and wrecking, and runs over. Own up, bribe or fight. No jail, no waiting.
- **Checked** on a copy of a real save (day 166, 40 days): 113 robberies and 48 arrests before; 97, of which 38 were seen, and 22 arrests after. Gang size, population and shop closures stayed about the same.
- **Not covered yet:** businesses wrecked in gang wars. Smugglers are still searched by the old rule.

## Assassins (2026-12-27)

**Designed with the user.** `src/simulation/assassins.ts`, numbers in `ASSASSIN_RULES` (`config/economy.ts`), lines in `src/npc/hitmanLines.ts`, the street in `src/scenes/HitmanStage.ts`.

- **A contract** (`WorldState.assassins`) has a hirer, a target, a gang and the gang's member with the strongest creature (never the boss). It's made one day, gossiped about, and due the next. The price is 60 days of a room's rent in the target's town, whoever they are (the user: about what it costs in real life). Half goes to the assassin and half to the gang, first, and comes back if the job never happens.
- **Who hires:** the player; an NPC on -30 or worse with somebody, ruthless enough and with the money (hatred only comes from real dealings: firings, pay cuts, rent rises, robberies); and, for nothing, the boss of whichever side is likelier to lose a war just declared, or of a gang that wants a war it can't win.
- **Who can't be a target:** the story's people, the County President, a gang's last member, anyone who lived through one in the last 20 days (the player: 10). The player is safe before day 40, during an uprising, and while the Council has their businesses.
- **Police:** if an officer is likely to be near (`chanceNear`; on the street, if one can really see), the assassin puts it off a day, and gives up after six. One time in ten an officer turns up anyway: nobody dies, the assassin is fined, and half the time so is whoever they name.
- **The estate** goes through `buildingFallsOn` and `takeEverything`, so businesses stay open, loans go with them and no money is made or lost. The assassin gets 10% of what it was all worth, on top of their half of the price.
- **Near the player** it happens on the street, and the player can step in. Everything else is settled as the day ends (`runContracts`, after the gang wars). A contract on the player is only ever settled in person.
- **For the player** the assassin brings at least four creatures near the level of the player's best. In the battle rules, a full party wins about 99% of fair fights and 65-85% of ambushes.
- **Shouting** (the user, 2026-12-29; `HitmanStage.inView`, `shoutAtHitman`): with an assassin on the screen, H starts the fight at once with no ambush. If the target was somebody else, the player fights in their place; lose, and the assassin carries on. Not offered for an assassin the player hired, or with no creature standing.
- **Dying wipes the slate** (`cleanSlate`): every relationship the player has goes, with their notoriety and `hits`, and avengers after the player, or after somebody the player paid, give up. NPCs' feelings about each other stay.
- **Killers are marked** (`PersonState.hits`): notoriety 100, down by 1 every 10 days once they're out of a gang, and a media campaign does a quarter of what it does for others (about 10). The player's goes down by 1 every day, in a gang or not (the user, 2026-12-27), and by 5 if they've killed nobody and aren't in one.
- **Friends of the dead** (`avengers.ts`, `AssassinsState.avengers`): everybody on 30 or better with the dead loses 25 for the killer, and the closest two look for them for 20 days (15% a day). An NPC killer names who paid half the time, and the friend goes to -60 with them, which is what may send them to a gang in turn. The player is found in the street (`scenes/AvengerStage.ts`, `npc/avengerLines.ts`) and chooses. The 25 is deliberately short of the -30 it takes to hire: at 40, killings rose from about 3 to 12 every 20 days over 220 days.
- **Greed:** after a paid job worth 1,500 coins or more, an assassin of ruthlessness 0.4 or more has a 50% chance of coming back in two days for whoever hired them. It's an ordinary contract with `why: 'greed'`, no fee, and the assassin as both hirer and assassin, so they get everything.
- **What becomes of them** (`hitmenCareers.ts`): with 400 coins saved, the ruthless take two friends and start a gang in the nearest town with businesses nobody squeezes, and the rest retire from the gang.
- **The player for hire** (`playerHits.ts`): a gang offers jobs from pairs of people in the county on -20 or worse, where the more ruthless one can pay. It's an ordinary contract with the player as the assassin, never settled overnight, and given up after 5 days.
- **A subplot can kill for real:** an ending's `kills` goes through the same code (the story "Wrong place, wrong time").
- **Checked** on a copy of a real save (day 166, 100 days): 21 killed, 2 beaten and 1 stopped among about 900 people, 3 sent over wars, the player hunted three times, one assassin retired and one started a gang; an assassin made about 165 coins a job from the cut, plus 60 to 90 from the price; population, gangs and shops about the same, and no money made or lost. With friends and greed added, 220 days: killings steady at about 3 every 20 days, 15 killers found, 4 of them talking, 3 assassins coming back for more, 942 people at the end, no money made or lost.

## Everybody invests (2026-12-30)

The user: "every person should at least strive to buy a business or a building and then reinvest their earnings into buying more."

- **The bar was too high.** Buying a business or developing took 1,000 coins (`INVEST_RULES.minInvestorSavings`), exactly where the wealth tax starts taking 75%, when a typical person has about 250. It's 150 now (the user), and buyers keep 50 back.
- **Bidding for buildings** (`simulation/buildingBids.ts`, `BUILDING_BID_RULES`): each day some of the people with 150 coins or more go looking, the ambitious more often, keeping 50 back. On sale is whatever the council or a bank owns, and whatever an owner with under 25 coins has to let go (never the home they live in, nor while they're paying for a new building). The highest bid wins, for a coin more than the next would have paid. Bids are up to half of someone's spare cash, and never over three times what the building is worth. No loans.
- **Owners don't sell to other landlords** unless they have to. A tenant can still buy their home, and a shopkeeper their shop, with a loan as before.
- **The deepest pockets go first** when businesses are for sale and when plots are up for development.
- **The player's** buildings and businesses are never sold for them; offers come as before.
- **What limits it is supply:** nearly everything has an owner who won't sell, so about 30% of ordinary people own a building or a business after a year (25% after a month). Lowering the bar from 300 to 150 didn't change that.

## The vampires (2026-12-30)

`simulation/vampires.ts`, `VAMPIRE_RULES`. The user's joke about who owns everything: about 45 of the county's 814 people (half the councillors, and people living on their rents) start a new game with 85% of all buildings between them, the oldest few with far the most. They're pale and blond (`npc/townsfolk.ts`), never die of old age, never take a job, and only sell for 15% over what a building is worth. Apart from what's below, they live by everybody's rules, the wealth tax included. Nothing in the game explains it yet.

- **Ten families** (`VAMPIRE_FAMILIES`): they keep their first names and share ten invented Nordic surnames, which nobody else is ever given.
- **New games only** (`createWorldState(seed, { vampires: true })`): the tests, the reports and older saves run without them.
- **Assassins always lose to them** (the user, 2026-12-30; `carryOut` in `assassins.ts`): the assassin's creatures are knocked out, and the hirer has wasted the money. The player is never offered the job, and no story turns on it (`canBeKilled`). Gang wars and coups can still kill one. Before this, assassins killed 31 in two three-year worlds, and whoever hired them got the buildings.
- **They invest by everybody's rules** (see "Everybody invests" below), and start with an ambition of 1, so they look for buildings more often than most.
- **Measured (seeds 7 and 11):** 83% of buildings after a month, 63 and 65% after a year, while the county grew from 471 buildings to about 710. (With the bar at 300, 52 and 63% after two years.) No council in debt, hardly anybody out of work, no problems found by the health check. A rule of their own (only vampires reinvesting) held them at 83 to 90% for three years, but the user wants investing to be everybody's pursuit.
- **They don't count as out of work.** At first they did, and two dozen idle landlords kept the world's joblessness above the 3% where prices come down: prices sank to the floor and stayed, builder firms went from 8 to about 40, and closures and job changes soared.

## The uprising (2026-12-28)

`src/simulation/uprising.ts`, numbers in `UPRISING_RULES` (`config/economy.ts`), lines in `src/npc/uprisingLines.ts`. **Decided with the user:** it triggers when the player owns 25% of all businesses, not on wealth. In a real save of 166 days, no townsperson owned more than 7 of 341, though one was richer than the player.

- **Each night** (`stirUprising`, at the end of `endDay`): owning too much starts it (`WorldState.uprising`), owning less again ends it. From 20% there's gossip and a line on the B page.
- **After 2 days** a mob of four real townsfolk, the player's own workers first, finds the player wherever they are. They bring creatures near the strength of the player's best four.
- **Sign:** down to 15% of all businesses, and the new owners like the player more. **Lose the fight:** down to 10%. **Win:** back in 3 days with one more creature, all stronger, so it can't be won forever.
- **Who gets them** (`signOver`): one each, for 1 coin. Someone who works there first, then the poorest in that town, then in that county. Banks can't be signed away. A loan the player can't pay off is written off. No money is made or lost.
- **Claude's choices:** only the player is judged; the 20%, 15% and 10% marks, the days, and that the mob never comes in the middle of a story scene or the Chapter 9 manhunt.
