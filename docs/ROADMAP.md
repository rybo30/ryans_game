# Roadmap

What's done, what's next, and what's later, in plain words. Every decision and finding behind it is in `docs/ROADMAP_HISTORY.md`; how each system works is in `docs/WORLD_SIMULATION.md`.

Work on one small, playable step at a time. Tick it off here when it's done and add the details to the history.

## The idea in one paragraph

The simulation is the game. A world of towns and people runs by itself and never breaks: everyone follows the same rules, anyone can do anything, money only moves between people, and the rich get richer the way they do in real life. The player is one more person in it. The satire comes from the systems (private banks, landlords, gangs, owners squeezing every coin), and the crime is cartoonish and funny. The story is discovered by playing the simulation and built on top of it afterwards.

## Where we are (2026-12-03)

**Now: gameplay (the player doing what NPCs do).** The world runs; the player can live in it, work, threaten people, run a gang, and own businesses.

## What's done

**The world** (one county: 25 towns, about 900 people)
- Towns of three kinds (farm towns, suburbs, a city), generated from templates and joined by roads. Tin Street and Crestview are hand-drawn story towns placed into it.
- A health check that runs the world for years and proves nothing breaks: no money from nowhere, nobody lost.
- People with fixed personalities who work, get fired, move between towns, turn to crime, join or form gangs, get arrested, save up and buy things.
- Gangs as packs: they squeeze businesses, kill members who don't bring money in, run businesses as fronts, and lure underpaid workers.

**The economy**
- Food: farms → farm trucks → warehouses → city-block depots → shops.
- Luxuries: mines (gold, silver, gems) → factories → luxury stores, with price competition.
- Building: stone quarries → brickworks → builder firms; developers put up homes and shops on empty plots and lay new streets when a town fills.
- Private banks (15% interest, nothing paid on savings, repossession after 7 missed payments), a property market, mortgages, landlords, and the rich buying going businesses.
- Councils: sales tax, public jobs, an allowance for the poor.
- Repairs: a wrecked business's owner pays a private builder firm for the whole job, load by load (2026-12-03); with no firm in the county, someone opens one.

**The player**
- Lives by the same rules as everyone: wages, food, rent, the bank.
- Ask for work or quit.
- Threaten anyone: rob them, extort an owner, demand a job, demand a cut, force a sale.
- Mob up: join a gang, recruit people, or start a gang of their own.
- Own businesses: buy one outright or buy a share, with bank loans (10/25/50% down).
- Creature powers wreck businesses (they're shut until repaired, and wrecks sell cheap) and scare owners into paying.
- Sell a business or share to the best of a few bidders, or take an offer someone made (offers last 2 days). Any loan is paid off from the price.
- **Walking through townsfolk** (2026-12-06): the player and townspeople no longer collide, so nobody can box the player in a doorway. Townspeople still walk around the player on their own paths, and talking to them still works.
- **Map colours and letters** (2026-12-04): each business (and empty storefront) has its name written on the building by its door in the world, and a colour dot on the world map (M), with a colour legend under it. Homes are not marked. Your own businesses are gold.
- **Map families and town list** (2026-12-06): the world map (M) is full screen, with one colour per family (shops; farms, mines, factories, depots, warehouses; banks and media; creature businesses; builder firms; empty storefront, plus the colosseum). F shows one family at a time (then all again). Hovering a town shows its businesses, who runs each and what it makes a day. Kind names are on the buildings and in the hover panel.
- **M**: the world map. **B**: the player's businesses, shares, loans, offers and daily cash flow (**S** there to sell, **R** to run one: price, wages, staff, **P** to buy buildings, **L** for your buildings' rents). **N**: the town news.

## Next: gameplay (Phase D)

In order, one at a time. The user may add or reorder.

1. [x] **Selling a business** (2026-12-03): to the highest bidder whenever you like, or take an NPC's offer within 2 days.
2. [x] **Running a business by hand** (2026-12-03): from the B panel (R), set a shop's price, the wages, and hire or let people go.
3. [x] **Buying buildings** (2026-12-03): homes and business buildings, on a bank loan, to live in or to be landlord to other businesses or your own.
   - [x] Buy from a list in the B panel (P), for cash or on a loan (2026-12-03).
   - [x] Raise the rent on businesses in your buildings (L in the B panel, up to triple; 2026-12-03).
   - [x] Sell buildings, to bidders or to an NPC's 2-day offer (L in the B panel).
4. [x] **Opening a new business** in an empty storefront (2026-12-06, the user's design). Walk up to the door (the prompt says so), press Space, and choose: open a business here, or buy the building (cash or a bank loan, as from the B panel). The open list has the nine kinds that fit a storefront (no bank: banks aren't for sale), each with its opening cost, what the county's businesses of that kind average a day (best first), and a warning where the county lacks supply (a luxury store with no works making its line, a builder firm with no brickworks). It opens from the player's savings, with the cost in the till, nothing stocked on day one (the shop restocks from its supply chain at day's end). Leaves any job. Done in `src/simulation/storefrontOpening.ts` and `src/npc/storefrontMenu.ts`. Still to do: the graphics for each kind (roofs, phase E).
5. [x] **A media company instead of fines** (2026-12-03, the user's idea): notoriety stays, and fades a little each day. Anyone with a bad name (the player, gang members, anyone) can pay a media company to clean up their image, so people will work with them again. Anyone can open one: no suppliers, so a very high margin, but its customers are the notorious people nearby. Nobody goes to jail any more, and fines are down from 60 to 15 (the user: "so that crime really pays"). The player pays from the businesses panel (I).
6. [ ] **Creatures in the living world**: how they fit the economy and the player's life outside battles. Designed with the user on 2026-12-03; the decisions and the build order are in **CREATURES.md**.
   - [x] Step 1, creatures in the world: anyone can own them, experience and levels 1 to 99, and a dead gang member's creatures pass on (2026-12-03).
   - [x] Step 2, vets in every town (2 coins heals the whole party) and the creatures panel, C (2026-12-03).
   - [x] Step 3, creature stores in every town: 4 element foods, medicine and revives, bought from the creatures panel; foods put out in battle (2026-12-04).
   - [x] Step 4, part 1: breeders in every town and creature prices by level; the player sells (half price) and buys (up to level 10) from the creatures panel (2026-12-04).
   - [x] Step 4, part 2: catchers, a career for people out of work: buy creature food, catch wild creatures, sell them to breeders (2026-12-04).
   - [x] Step 4, part 3: pets. NPCs with spare savings buy them (the rich up to 3); pets wander off about once a year; scuffles send them to the vet. Breeders pay 75%; catchers sell to nearby towns; low-paid workers go catching (2026-12-04).
   - [x] Step 6, part 1: threats become battles. When you threaten someone with a creature (or a guarded business), their creature fights you first (2026-12-04).
   - [x] Step 6, part 2: the loser always pays. Lose a threat battle and you pay what you demanded; win and they can't refuse. Guards and gangs likewise (2026-12-04).
   - [x] Step 7, part 1: fighting pits for NPCs: weekly fight nights, entry fees (winner takes both), crowds pay admission and bet into a pool the pit takes a cut of (2026-12-04). Next: the player runs a pit (part 3).
   - [x] Step 7, part 2: the player bets on tonight's card (number keys) and fights with their strongest creature for the entry fee (E), on the battle screen; the winner takes both fees (2026-12-04). Each pit's card is made the night before. Opened from the creatures panel with F.
   - [x] Step 7, part 3: the player owns and runs a pit (2026-12-05): buy one from its owner like any business, set its admission, staff and wages from the R panel, and buy advertising for a shop from the R panel. Pits take a fixed 5% of the betting, and any town may open one.
   - [x] Step 7, the Colosseum (2026-12-04): one massive building in the biggest city, owned by someone who lives there and open to buy like any business. It's a pit: fight nights with tiered crowds (300 standing, 150 seats, 50 boxes; richer people take the better tiers, admission at 1×, 2× and 5× the pit's price). Its graphic is a plain block of walls for now; the letter is O. Still to come: more bouts on its nights than a pit has.
   - [x] Battles with your party (2026-12-06): in a wild fight you can send out another standing creature from the Switch menu (it costs your turn, so the wild creature attacks the new one); after a knockout you must send out the next one (free), and the fight is lost only when all are down. Each creature keeps its health. In the creatures panel (C), L then a number makes that creature the lead, the first to fight. Threat, pit and guard fights still use one creature.
   - [ ] Step 8: moves, waiting for the storyline (the user, 2026-12-06). The move list is in `creatures/moves.ts`; the learning rules (free moves every 10 levels, forgetting one to learn another) are not in the code yet. Free moves every 10 levels, paid by the creature's own experience; a creature may forget one to learn it; special moves sold only at creature stores.
   - [x] Step 6, part 3: creatures for everyone (no pets cap), 6 carried and the rest at a kennel (unlimited, owners set the fee), managed from the C panel (K); a vet, breeder and kennel in every town where a storefront opens (2026-12-04).
   - [x] Step 5: guards and gang muscle. Businesses keep a guard; the collectors' beast fights it before any money changes hands; win and the gang leaves empty-handed, lose and the guard is stolen (2026-12-04).

## Then

The order is now graphics, then hierarchies and relationships, then the story (the user's decision, 2026-12-05). Each phase is built in small steps.

- **Graphics (Phase E).** Simple 2D shapes in our own look, drawn in code. Trees, grass, flowers and the other ground and scenery stay as they are. Shops get windows and a roof. Roof colour follows what the business does: a plain shop has a grey roof, a luxury store a gold one, and so on. Creatures get their own simple shapes, one kind at a time, nothing fancy.
  - [x] Step 1, business buildings (2026-12-06): each business's walls become a roof in its kind's colour (palette in `src/entities/buildingArt.ts`), with a front row of windows. Empty storefronts get a dull grey roof; the colosseum a stone one. Homes keep their brick. Destroyed buildings lose their roof. Not yet seen in the running game.
  - [x] Step 2: the user has seen the look in play and is happy with it (2026-12-06). Homes still open, if wanted.
  - [x] Step 3: creatures, one kind at a time. All four elements done (50 of 50, 2026-12-06), in `src/entities/creatureArt.ts`; the user has seen them in play and is happy with them (2026-12-06).
- **Hierarchies and relationships (Phase F).** Decided with the user (2026-12-06), details in the design notes. *Relationships:* NPCs and the player love or hate each other from how they treat each other. Love and hate never fade; a 0–10 Love Scale shows the user their standing with each NPC. Relationships affect recruiting, prices, rent, police and gang formation. *Gangs:* members elect a leader by strength (creatures, money, businesses); the gang loves a leader while it grows and turns on him when it shrinks. *Municipal building:* each town gets one, owned by the Council, that nobody can buy. *Elections:* every 50 days, staggered so 1–2 fall on a day; local votes need presence in town, Federal votes can be cast from anywhere. Each town elects a mayor, and the county elects a President. *Police:* officers scale with town population, earn a Council salary and take bribes; corrupt officers get promoted. *Seats:* bought by bribing the gang that "supervises" the vote (gangs fight voters; the highest bidder wins). *Politicians:* a career path from local to Federal. The Federal council and police need directives from the user. Births and deaths are not needed for this phase.
  - [x] Step 1, the municipal building and the election calendar (2026-12-06): every town has one white-and-gold municipal building that the council owns and nobody can buy. Each town votes every 50 days, its day staggered so one or two towns vote on any day, and the county's Federal election falls on day 25 of each 50-day cycle. Election days show in the news with how many people are in town to vote. Existing saved games keep their old maps, so the building appears in new games. Who stands and who wins comes next.
  - [x] Step 2, the framework (2026-12-06): each town's council elections run on its election day. Its councillors stand again, and placeholder nominations add others. Each voter backs one candidate at random, and the top vote-getters win the seats (one for every 12 buildings, at least one); the top one is mayor. A councillor voted out loses the office, and with it the chance to buy wrecked shops cheap. Councils have three policies (sales tax from 1% to 10%, a basic income of 0 to 20 coins a day, and subsidised healthcare, yes or no). Each candidate campaigns on a platform set by their own traits and by the town's money (`platforms.ts`), voters back the closest platform, and the mayor's platform is enacted. A town with no money cannot promise free healthcare. The town's daily figures are published (`townStats`). The first elections are on day 50. Gang members and police can stand, and winning takes them out of their gang or force. The town statistics screen (T) shows every town's figures. The voting rules are built (voting.ts): votes count the same, voters lean toward candidates with savings, and a bribed gang supervises the vote, fighting voters who then back the briber. NPCs now decide who runs and who bribes (electionDecisions.ts). A council clinic in the municipal building opens in a town with no vet while the council pays for healthcare. Still to do: gang leader elections, the County President and Federal council, and the player's controls for standing and bribing.
  - [x] Step 3: gang leaders (2026-12-06). Each gang has a leader, the highest scorer among its members (creature attack, money per 100 coins, and businesses owned). The leader stays until the members overthrow them, or they leave; then the highest scorer leads, with a fresh mood. The members' mood toward the leader rises while the gang grows in money and members, and falls while it shrinks in both; at the bottom they kill the leader (the `killed` news says so) and elect another (`simulation/gangLeaders.ts`, `runPack` in world.ts). Still to tune: the mood rule has not yet produced an overthrow in a three-year world, and a leader gets no extra income or power yet.
  - [~] Step 4: relationships and the Love Scale. Done (2026-12-06): the store (`simulation/relationships.ts`), pairs only once they have dealt with each other, scores from -100 to +100 that never fade, the 0–10 Love Scale (`loveScale`), and five interactions: being fired (-20), a pay cut (-10), each threat act (robbed -30, extorted -20, demanded job or cut -15, forced sale or wrecked -25, aimed at the victim), and a fair wage (+1 a day when paid at least the living cost). The player is in the same store. Prices: townsfolk pay the shop's price moved by their goodwill toward the owner (the average score over the townsfolk who know the owner): up to 25% off when they love, up to 25% more when they hate, rounded to the nearest whole coin (`goodwillOf`, `priceForTownsfolk`). Passing trade pays the posted price. Sale prices (2026-12-06): a seller asks the buyer a price moved by the seller's score toward that buyer, up to 25% less when they love, up to 25% more when they hate, rounded to the nearest coin (`salePrice`). It covers the player buying (and selling to) a business, investors buying and bidding, politicians' buyout offers, and property sales. Love and hate (2026-12-06, the user's rule): love always helps a deal go through, hate never stops it, it only makes it dearer. So acceptance is judged on the owner's own price, boosted up to 25% for a buyer they love (`acceptanceBoost`), and the price paid is the moved one; a property sale never goes below what the seller still owes the bank. Votes: a voter sees a candidate they love up to 0.5 platform-gap units closer, and a hated one 0.5 further (`voteGapAdjustment`), so a hated candidate with the closest platform still wins. Open questions: an owner's offer can be under the building's value, so a loved buyer can buy below value (a tuning question for the user); investor purchases always go through when the buyer can pay (no refusal chance to boost). Not yet: hiring and robbery, one at a time; and rent rises (there is no rent-rise event yet).
  - [x] Step 5: police scale with population; corrupt officers are promoted (2026-12-06). Each town wants one officer for every 20 residents (at least one). A short town takes on one officer a day, from its jobless and working people (a 3% chance each day, so it is someone's choice); an over-full town lets one go. The council pays each officer a daily salary (rank 0 is the minimum wage; each rank adds 4 coins), and pays only what its treasury can cover. Officers are promoted for bribes taken: 5 for rank 1, 15 in total for rank 2 (`simulation/policeStaffing.ts`).
  - [ ] Step 6: buying seats by bribing gangs to rig votes; the politician career.
- **The story (Phase G).** Built on top of the graphics and the hierarchies. The tutorial (Marta's town and the starter creature) gets rewritten to fit it.
- **Let it run (Phase H).** Generate the full-size world, run it, watch it, tune it.
- **Multiplayer and hosting (Phase I).** A server, shared worlds, backups, permissions.

## Unfinished world work (no rush; do it when it matters)

- **A bigger world**: more than one county. Needs a speed check (100+ towns running for years) and bigger saves than the browser's ~5 MB, plus more names.
- **Births, and death with inheritance**: today one person per county comes of age every 20 days with nothing; nobody dies of old age, and a dead person's money stays with the bank.
- **Turn off passing trade for good**: cut on 2026-12-06 from 3 to 2 customers a day from "outside the world" (1 collapsed the world in a three-year test: population roughly halved). Switch it off once money flows back down well enough without it.
- **Trucks on the map**: drivers are simulated but not drawn.

## Ideas, not yet planned

- **A business directory in the B panel** (the user's idea, 2026-12-05, not urgent): every building and business in a town, what each makes a day, and what each is for sale for, so it's easy to see what's in town.
- **Walking up to a building** (the user's idea, 2026-12-05): done (2026-12-06). Stand at a business's door and press Space: the menu names the business, who runs it and who owns the building. Talk to whoever is out and in view; anyone else calls down from upstairs. Buy the business, a 25% share, or the building, whether or not the owner is there. Empty storefronts open a business from the same door. Homes aren't walked up to yet.
- Gangs putting members who don't provide to forced labour, making black-market creature medicine, instead of killing them (needs creature goods in stores first).
- Health, injury and hospitals; courts.
- **An advertising industry** (the user's idea, 2026-12-04). Town-sized campaigns are built (2026-12-05, src/simulation/advertisingSimulation.ts): a losing shop's owner pays a media company 15× the base price from savings, for a week, to lift the shop's share of its town. Next: wider reach (several towns, the city), if this holds up. businesses pay ad firms, and advertising nudges people's willingness to spend and so a business's revenue. kept small and tested in the world report, since money still only moves between people.
- **A politician career** (the user's idea, 2026-12-04), after advertising. The Presidential building sits in the centre of the city, with the Council and its politicians. Anyone (the player or an NPC) who meets the standard can become a politician by going there. Politicians are told when a business is in trouble and can buy businesses for dirt-cheap prices. The cost: their notoriety can't rise past 40, so they rely on gangs to do their dirty work, such as damaging shops that then become easier to buy.
- **Redesign the biggest city around its two landmarks** (the user's idea, 2026-12-04; built, see townBuilder.ts): the Presidential building at the centre (about 80% of the Colosseum's size, roughly 53×11) with a two-tile ring road round it; the Colosseum just south, with its own ring road; buildings on every side of both rings; the grid of streets and plots carries on unchanged. The Colosseum moves off the corner. Every shop the Colosseum took comes back on the grid.
- **Colosseum upgrades** (the user's ideas, 2026-12-04, not urgent):
  - Fight nights twice a week, not once.
  - Ten workers, about one per 50 customers. Lose customers and they lose workers.
  - Ticket prices of $10, $50 and $100 by tier (up from the 1×, 2× and 5× of the pit's price). The user's wording: "$10-50-100".
  - More demand, so people really want to be entertained and the Colosseum is the best entertainment in the game.
  - Lower pits stay good too, but charge less and pay out less than the Colosseum.
- Creature breeding, trading and new abilities.
- A longer day (night is about 18 seconds of a 2-minute day).
- **Crowds choose between pits** (the user's idea, 2026-12-05, parked): each person with spare savings picks a pit in proportion to its appeal (1 divided by its admission, times the campaign boost). Only shops' campaigns work today, so this waits until it's clearly needed. Pits' advertising for players waits on it too.
- **Creature reserves** (the user's idea, 2026-12-05; map built 2026-12-05, see src/world/reserves.ts: the Volcano, Skyreach Cliffs with the east coast, Blue Lagoon with a waterfall, Abandoned Mine and the Great Forest Reserve, each joined by road to two towns. Wild creatures now live in them (2026-12-05): 6 spawn points in each element reserve and 10 in the Great Forest; levels 5 to 20, lower levels commoner, attack equal to level; they roam their reserve, drink and eat between wanderings, and fight only when walked into; a beaten one returns on the far side of the reserve after 10 seconds. The Lagoon has a beach, shallows and deep water that some creatures swim in. Still to do: training and learning moves, and deep-water catching): natural reserves where wild creatures roam, one per element: a **volcano** (fire), a **Blue Lagoon** (water), an **abandoned mine** (earth), a **forest** (air), and one big reserve with every creature. Needs the 50 creatures' species and moves in the game, a wild encounter table per reserve, and places to train. Probably after the creature work is in the game.

