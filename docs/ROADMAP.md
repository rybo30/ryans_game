# Development Roadmap

## How to use this roadmap

This is a sequence of milestones, not a promise to implement everything immediately. Work on one small, testable task at a time. Update this document as milestones are completed and priorities change.

Do not begin a later phase merely because it is listed here. First make the current phase stable and playable.

## Phase 0 — Project foundation ✅

**Goal:** A clean repository and a working browser development environment.

- [x] Review repository and Git status.
- [x] Agree on the initial architecture and package versions.
- [x] Set up the smallest viable TypeScript + Vite + Phaser project.
- [x] Confirm the development server starts and the game loads in a browser.
- [x] Add basic build/type-check scripts.
- [x] Record setup instructions in the README.

**Done when:** A developer can clone the repository, install dependencies, start the development server, and see the game load.

## Phase 1 — First playable slice ✅

**Goal:** Walk around a small world.

- [x] Display a simple top-down tile map or temporary test arena.
- [x] Add a controllable player placeholder.
- [x] Implement four-directional movement.
- [x] Add camera follow.
- [x] Add basic world boundaries and collision.
- [x] Verify movement feels responsive.

**Done when:** The browser shows a small world and the player can reliably walk around it.

## Phase 2 — A living place ✅

**Goal:** Make the world feel inhabited.

- [x] Add one NPC with a visible identity.
- [x] Add simple interaction (for example, talk/interact).
- [x] Add a small amount of NPC state.
- [ ] Add a simple time-of-day or schedule concept only if needed. *(Not needed yet; skipped.)*
- [x] Keep the first map small and readable.

**Done when:** The player can explore and interact with at least one NPC.

## Phase 3 — Core creature prototype ✅

**Goal:** Prove the creature gameplay is fun.

- [x] Define a small set of original creature concepts. *(Dragon, Sharky, Rhino.)*
- [x] Add one creature encounter. *(A wild creature in the empty lot; walk into it to battle.)*
- [x] Prototype capture or recruitment. *(Offer food scraps in battle; hurt creatures are more likely to eat and join.)*
- [x] Add a minimal creature data model. *(Moves, types, damage rules; not yet on screen.)*
- [x] Prototype a simple battle or ability interaction. *(Turn-based, with type matchups; Marta heals.)*
- [x] Test at least one ability outside combat. *(Press Q: a creature's big move destroys map tiles within a radius of its level.)*

**Done when:** The player can encounter a creature and use it in a simple, understandable interaction.

## Phase 4 — Persistence ✅

**Goal:** Save and reload a small world.

- [x] Define a minimal world save format. *(Versioned JSON: map tiles, player position, party, NPC memory.)*
- [x] Save player and world state locally. *(Autosaves to localStorage after key moments, every 5 seconds, and when the tab closes.)*
- [x] Load the saved world.
- [x] Handle invalid or older save data safely. *(Validated on load; bad saves are set aside and a new game starts; migrations upgrade older versions.)*
- [x] Add a simple export/backup path if practical. *(Esc menu: export/import a .json backup, start a new game.)*

**Done when:** The player can close the browser, return, and continue from a saved state.

## Phase 5 — First autonomous simulation loop ✅

**Goal:** Demonstrate that the world changes without direct player instruction.

- [x] Define a small world-state model. *(World day, clock, random seed, shops, event history; saved with the game.)*
- [x] Give one or two NPCs simple goals. *(Marta keeps her shop afloat: money, stock, price, daily rent.)*
- [x] Implement a seeded decision process. *(Options are scored from the shop's situation, then one is picked by weighted, seeded chance.)*
- [x] Let an NPC take an action based on state and incentives. *(Restock, lower or raise prices, or carry on. One decision per world day, every 2 minutes of play.)*
- [x] Record the action in a world event history. *(Shown in the Town news panel, N key; Marta also mentions her latest news.)*
- [x] Add tests showing that decisions are reproducible with the same seed.

**Done when:** A small simulated situation can evolve on its own and its outcomes can be inspected and tested.

## Phase 6 — Interconnected society prototype

**Goal:** Demonstrate one meaningful cause-and-effect chain.

Possible small prototype:
- One business.
- One gang or faction.
- One police NPC.
- A protection demand, response, and possible investigation.
- A small amount of money/reputation state.
- Event history explaining what happened.

**Done when:** The systems influence one another and produce understandable outcomes without a manually scripted sequence.

Agreed plan (2026-11-30): every NPC decides their own fate by weighing their options, rather than following scripted tiers. The system runs on its own first; the player steps in later. Built in steps, each playable:

- [x] **Gang alone.** The Tin Street Crew demands a flat 50 coins every 3 days. Marta weighs the demand against her recent profit (and fear, if she's been punished) and pays or refuses. If paid, the gang decides whether to ask for more; if refused, it punishes (half the stock, then all of it, then wrecks the building) or backs off. The gang can only touch stock and the building, never her bank account. A wrecked shop can't trade until Marta pays to repair it.
- [x] **Police officer.** Officer Pike offers Marta protection (40 coins a visit) right after the gang's first visit. From then on, whenever the gang comes, Marta chooses between paying the gang, paying the officer, or refusing both. A paid officer turns the gang away, and the gang may bribe the officer to look the other way next time. A bribed officer takes both payments and lets the gang in; each betrayal costs the officer some of Marta's trust, which slowly returns while she isn't paying them.
- [ ] **Politician.** Offers to buy the business when Marta is struggling. If Marta sells, she becomes homeless and may join the gang. The gang can also pay the politician, who orders the officer to look the other way (the same bribe pattern, one level up). Split into three parts (agreed 2026-11-30):
  - [x] **Buyout.** Councillor Voss turns up right after bad news at the shop (robbed, wrecked, betrayed by the officer, or in debt) and lowballs: 40% of the shop's value (50 days of rent), less any repairs, rising 15% with each refusal, at most one offer a week. Marta weighs it against how desperate she is and how much the money means next to her savings. A shop doing fine never sells. If she sells, Voss pays her, runs the shop for profit under the usual rules (the gang and Pike now deal with him), and she loses the flat above it. In 300 test worlds of 200 days she sells in about 29%, usually around day 90; a sale in the first 20 days happens in about 2%.
  - [ ] **Ordinary people and careers** (replaces "Marta after the sale"; design agreed 2026-11-30, see *People and careers* in `WORLD_SIMULATION.md`). A bought-out owner becomes an ordinary person who must choose a career. Built in steps:
    - [x] **One kind of person.** Everyone in the simulation (Marta, Officer Pike, Councillor Voss, and the Tin Street Crew's three members: Dace Mercer, Lonnie Vick and Tamsin Rook) is a person with a name, role and bank. Behaviour stayed exactly the same: 60 seeded worlds of 200 days produce identical histories before and after. A seller who has no other business becomes unemployed.
    - [x] **Living costs and legit jobs.** Everyone pays daily living costs (less when homeless). Three people (Abel Coyle, Ivy Marsh and Wren Halloway) start out looking for work. A shop owner hires once the shop has made enough money for a week, pays at least the minimum wage (more when business is good), and lets the newest worker go when the shop keeps losing money and the money left wouldn't cover wages for long. A small shop has room for one worker, so jobs are scarce. A new owner cuts staff to the minimum wage, or lets them go if recent profits don't cover it.
    - [x] **The career decision: crime.** See *Closing the cycle* below, step 1.
    - [ ] **The career decision: police and politics.** The ambitious and the corrupt climb: a limited number of police badges (an entry fee, or a politician's backing) and council seats (expensive, few). Shaped by ambition and ruthlessness.
  - [ ] **The gang pays the politician**, who orders the officer to look the other way (politicians control police appointments).
- [ ] **Alliances.** NPCs work with or against each other (e.g. a gang that isn't paid enough teams up with the politician).
- Later (after the system runs on its own): the player can step into any role, such as offering Marta protection, extorting her, or investing in her business (she still runs it but no longer owns it).

## Phase 7 — Expand the game systems

Potential systems, to be prioritized based on playtesting:
- Career progression: gang, police, politician.
- Relationships and reputation.
- Economy and business ownership.
- Property ownership, damage, repair, and redevelopment.
- Health, injury, hospitals, and justice.
- Creature breeding, trading, and expanded abilities.
- Procedural activities and quests.
- More factions, NPCs, neighborhoods, and world events.

Do not attempt all systems at once. Add only what supports a coherent gameplay loop.

## Expanding the map (in progress, moved ahead of the career decision on 2026-11-30)

**Goal:** one continuous world of towns joined by roads, edited as text, with the population following the buildings. The careers steps continue once people can be placed in real buildings. The long-term aim (agreed 2026-11-30): a fully autonomous world where everyone follows the same rules and succeeds or fails by their own decisions, with paths from poverty to riches. Names, traits and starting spots are near-random, and the player later joins as one more person in it. See `docs/EDITING_TOWNS.md` for how to edit towns.

- [x] **Buildings as real things.** A building is a block of wall with one door, whose letter marks it as a storefront (`s`) or a home (`h`). The game finds every building from the map text. Every town must have at least one storefront per 4 buildings (rounded down), and the tests check it. The current town looks exactly as before (screenshot-identical).
- [x] **Copy-and-paste towns in one continuous world.** Each town is its own text file in `src/world/towns/`, and `WORLD_LAYOUT` places towns and road pieces on one big map (gaps are forest) that the player walks across. Positions inside a town are town-relative (`inTown()`). Built with the user: **Crestview**, a richer uptown north of Tin Street up a short road, with 3 streets of 6 buildings (big homes, a High Street of 6 shops, more homes, gardens with ponds).
- [x] **People from buildings.** Every storefront is a shop and everyone has a home. Crestview is generated from the world's seed: random names, savings and starting jobs, with shop owners living above their shops. Councillor Voss lives in Crestview, owns the two High Street shops by the avenue from day 1, and starts richest (6,000 coins). Everyone appears on the map near their shop, workplace or home, dressed by role (gang members in black, police in navy, politicians in a grey suit), and can be talked to. The town news leaves out shops' ordinary days. Personality traits come with the career decision, where they're first used.
- [x] **Daily life.** Townsfolk walk real routes through a day of four parts. Morning and day: shopkeepers and workers at their shop, the jobless wandering and asking at shops, gang members loitering around the shops they squeeze, the officer walking his beat, Voss checking on his shops. Evening: a stroll around town. Night: home and indoors (the homeless stay out). They wait for the player to step aside and stop to talk. Hand-written NPCs (Marta) stay where the story puts them.
- Visible gang visits and the world map moved to *Closing the cycle*, below.

## Closing the cycle (agreed 2026-11-30)

Five gaps that kept the world from being a full cycle, in the agreed order. Without the first two, crime is simply the only sensible choice; with them, it's a gamble.

1. [x] **The career decision and gangs forming.** Everyone gets fixed personality traits (ambition, ruthlessness, nerve). Broke people out of work weigh job-hunting against crime, ruthless and homeless people leaning to crime. A gang takes recruits while the split of its takings still pays, or while new members let it take on another shop. Members split the takings (after a reserve for bribes) and live free at the gang's house (unlimited beds). When 3 or more broke people in a town turn to crime and no gang will have them, they form a new gang, which is the start of **rival gangs** (requested 2026-11-30). Gangs work one shop per 3 members and claim the most profitable unclaimed shops, so the poor end up squeezing the rich in Crestview. User's decisions: share of takings, unlimited free beds, crime before police and politics, richest unclaimed shops first. Built so that loyalty is local: people join a gang from their own town; with none, someone turning to crime gathers broke neighbours who lean the same way (3 or more start a gang), and only the homeless take a bed with an out-of-town gang. In 60 seeded 200-day worlds, every world grew a rival gang (typically around day 78, from Crestview's broke residents), about 15 people ended up in gangs between about 4–5 claimed shops, gang members held about 200 coins on average, and nobody was left broke and jobless at the end.
2. [x] **Consequences.** The user's idea is reputation as the lasting cost: everyone has *notoriety*, raised by joining a gang (+20) and much more by an arrest (+40), fading 1 a day outside the gangs, and shop owners won't hire anyone at 30 or more (so the notorious lean back to crime). On top of that, arrests are the short-term risk, for NPCs only: after a robbery or wrecking the local officer investigates, and an honest one often arrests a gang member, who pays a 60-coin fine or, if they can't, spends 10 days in the cells (off the map) and is dropped by the gang, losing the free bed. Bent officers rarely arrest anyone, and one the gang pays never does. Each officer polices their own town: bent **Officer Pike** has Tin Street, and new, honest **Officer June Hale** has Crestview. Whether an officer takes a bribe now depends on their ruthlessness. The player will never sit in jail (the user wants no boring waits): fines and a bad name instead. In 60 seeded 200-day worlds: about 13 robberies or wreckings per world, Hale arresting in about half her cases and Pike in about 1 in 8, about 2 people jailed and 2 fined per world, Pike bribed about 6 times and Hale less than once.
3. [x] **Visible gang visits.** The simulation is deterministic, so at the start of each day the game runs the day ahead to see what the gangs will do, and stages each collection on the street. Two gang members walk to the shop, the owner comes to the door and any officer involved walks over, and speech bubbles play out the simulation's actual outcome: paying, refusing, the officer turning the gang away or looking the other way, a bribe, a robbery (red flash) or a wrecking (screen shake), and an arrest, after which the arrested member is led away. A notice tells the player when a gang turns up nearby. Ignoring it changes nothing: the news reports the same events when the day ends.
4. [x] **Money that goes round, and shops that open and close.** People's daily spending goes to the shops (they are the customers), so poverty spreads and wealth flows. A shop deep in debt closes for good, and someone with savings can open a business in an empty storefront: the top rung of the ladder from poverty to riches. Built: living costs are 4 food + 2 roof; food money goes into the town's spending, shared among its open shops by appeal the next day (regulars come first, then about 6 passing-trade customers from outside). Everyone has a home town that stays when they lose their home. A shop more than 10 days of rent in debt, with an owner who has nothing left, closes (workers let go, owner loses the flat above, gangs and police drop it). Empty storefronts get opened (about a 10% chance a day) by someone free with 15 days of rent saved, weighted by ambition, savings and being local; workers leave their jobs and gang members go straight to do it. Crestview starts with one empty storefront. In 40 seeded 200-day worlds: Marta still sells about 10 items a day, Crestview shopkeepers end with about 7,000 coins (down from 13,600) and Voss about 19,000, the empty storefront is usually opened around day 8, and Marta's shop goes under in about 1 world in 5 (and is often reopened).
5. [x] **People arrive and leave.** Newcomers move in and people leave town, so the world never settles into one fixed state. (Deaths are not built.) Leaving is a third choice for anyone struggling, alongside looking for work and turning to crime, and the bold (high nerve) are likelier to take it. When a shop wants to hire and nobody in town can take the job, a newcomer arrives 40% of days; on top of that, someone drifts into each town 2% of days looking for a fresh start. Newcomers have random names and traits, 20–150 coins, and a room in the emptiest home with space (at most 3 to a home), or the street. Leavers walk out through their town's gate and newcomers walk in through it; the news remembers the last 100 leavers by name. Tried and rejected: two workers per shop. It made honest work plentiful, so the gangs withered and nobody ever needed to arrive, which went against scarce, badly paid work. In 40 seeded 200-day worlds: about 8 arrive and 10 leave per world (Crestview loses about 7, mostly its broke residents), the population holds at about 26 to 28, about 7 people join gangs (about 10 members at the end), and new gangs form in about 6 worlds in 10. Leaving gives the honest a way out other than crime.

Also planned: relationships between people (neighbours, coworkers, friends) so gangs recruit through friends and betrayal hurts; the world map.

## Phase 8 — Multiplayer and community hosting

**Goal:** Turn the same world model into a shared hosted world.

- [ ] Decide the multiplayer model and player authority rules.
- [ ] Add a dedicated authoritative server.
- [ ] Synchronize player movement and interactions.
- [ ] Persist shared world state on the server.
- [ ] Add private/invite and public world access rules.
- [ ] Add permissions, moderation, and grief protection.
- [ ] Test world backup, export, and restore.
- [ ] Evaluate self-hosting and deployment requirements.

Multiplayer should begin only after the core game and world-state model are stable enough to support it.

## Current priority

Phases 0–5 are complete. The player can walk around a small test map, talk to Marta Quill, choose a starter creature from her, battle and recruit (with food scraps) wild creatures in the empty lot, and use a creature's big move outside battle to destroy nearby map tiles. The game saves automatically. Since Phase 5, the world runs on its own: every 2 minutes of play is a world day in which Marta's shop trades and she decides what to do next, recorded in the Town news. Her shop follows the shared food market rules (fixed rent of 2× her average product price, supplier cost = 25% of it), and her profits go into her own bank account. **Phase 6 is in progress** (steps 1 and 2 of 4 done, and the first part of step 3, above): the Tin Street Crew runs a protection racket on her shop, Officer Pike sells her protection from it while being open to bribes from the gang, and Councillor Voss offers to buy the shop after each run of bad luck. Everyone now pays living costs, and Marta takes on a worker once her shop is doing well. In 200-day test runs Marta ends up with about 3,800 coins if she keeps the shop, the officer about 500 and the gang about 900, and two of the three job-seekers are usually broke. In the roughly 34% of worlds where she sells, Voss ends about 2,100 coins up on his purchase, and her worker usually has their pay cut to the minimum wage. Next is **expanding the map**: buildings are now real things found in the map text, and Tin Street now has a road north to Crestview, a richer uptown, in one continuous world. Crestview is filled with about 18 generated people and 6 shops (Voss owns two), and everyone is visible on the map, dressed by role. In 200-day runs Crestview's shopkeepers grow rich (no gang works there yet), Voss reaches about 32,000 coins, and about half of everyone ends up broke and out of work, which the career decision will act on. People now walk around their towns through the day and go home at night. Broke people now turn to crime: they join gangs (paid a share, living free) or band together as new ones, and gangs spread into the richest unclaimed shops. Crime now has costs: arrests by honest Officer Hale in Crestview (bent Officer Pike rarely bothers in Tin Street), fines or the cells, and a bad name that keeps people from honest work. Gang collections play out on the street where the player can watch them. Townsfolk are now their shops' customers, failed shops close for good, and anyone with savings can open one. People come and go with the work, so the town never settles. All five steps of closing the cycle are done. Still to come: relationships between people, the world map, the career decision for police and politics, and later the player stepping into the world.

Open questions for Phase 6:
- What happens when a shop fails for good? Selling to Councillor Voss is now the way out, but only if he can afford it and she accepts; a shop he can't buy still stays closed and falls into debt.
- After selling, Marta has the sale money and her old savings, and pays living costs (less while homeless). What she does next waits for the career decision.
- Marta stays standing outside her old shop after the sale (she sleeps in its doorway). Nobody new appears on the map to run it.
- The player can't yet affect the shop (for example, buying from it or damaging the building).
