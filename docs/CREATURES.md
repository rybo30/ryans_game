# Creatures

Everything about creatures in one place: what exists, what the user has decided, and the plan. Read this before any creature work, and update it as decisions are made and steps are built.

GAME_VISION.md: "prehistoric mutant creatures"; "find, capture, train, breed, collect, battle, and trade"; "creatures that matter outside of battles". All creatures, names and art are original.

## What exists (2026-12-03)

- **Species** (`src/creatures/creatures.ts`): Dragon (fire), Sharky (water), Rhino (earth). Each starts at level 5, attack 5, with 4 moves. The player picks one as a starter.
- **Elements** (`elements.ts`): fire, water, earth, air. Water beats fire, fire beats earth, earth beats water (200% / 50% damage). Air has no matchups and no species yet, though Tornado exists as a move.
- **Moves** (`moves.ts`): each has a type, accuracy and damage percent. One move per species (Baby Nuke, Tsunami, Earthquake) is usable outside battle: it wrecks the businesses it reaches, and frightens nearby owners into paying.
- **A creature** (`creature.ts`): species, level (also its max health), attack, health, and experience towards the next level (`exp`, since step 1).
- **Battles** (`src/battle/battle.ts`, `BattleScene`): turn-based against wild creatures. Fight, offer food, or flee. A wild creature eats store food more readily the more hurt it is (10% at full health, up to 90%; double for food of its own element, at most 95%; half for free scraps; always below 3 health), and if it eats, it joins the party.
- **Wild creatures** (`src/world/wildCreatures.ts`): appear in grass. Any of the 3 species, level 4.
- **Items** (`items.ts`, since step 3): 4 element foods, medicine and revives, carried in `PersonState.items`. Bought at creature stores.
- **Owners** (since step 1): anyone's creatures are on their `PersonState` (`creatures`, in order); the player's are their party, up to 6 (the party helpers in `src/player/playerState.ts` work on that list). The party heals in full in one place (`healParty`).
- **NPCs own none yet**: nothing gives them any until catchers and breeders (step 4). A dead gang member's creatures already pass on.

## The user's decisions (2026-12-03)

**Who and where**
- **Everyone can own creatures**, just like any NPC can own a business. **Nobody starts with any** (the user, 2026-12-03): NPCs get them only by catching or buying, and the player gets their starter from Marta in the tutorial.
- **Wild and bred.** Wild creatures roam as now. Breeders (a business) raise young ones and sell them.
- **Regions, stronger far out.** Each kind of land (farmland, mining hills, city edges, the wilds between towns) has its own species. Wild creatures get stronger the further they are from towns.
- **About 3 species per element**, air included, so about 12, designed together with the user.
- **Wild creatures don't act on the economy by themselves.** They don't raid farms or wander into towns. Instead there's a **catchers' trade**: some NPCs make a living catching wild creatures and selling them to breeders and the market.

**Keeping and growing**
- **No upkeep.** A creature costs nothing to keep.
- **Growth comes from experience in fights** (the user, 2026-12-03, "start simple"):
  - **Levels run from 1 to 99.**
  - **Experience:** the winner of a fight gets **30% of the HP damage it did**. Two level 50 creatures: the winner did 50 damage, so it gets 15 experience.
  - **Levelling up** from level L to L + 1 takes **L experience** (50 to go from 50 to 51).
  - **Each level adds 1 to max health and 1 to attack**, so the two keep pace (the user, 2026-12-03; something more dynamic can come later).
  - A veteran beast is scary, and worth more.
- **Losing** knocks a creature out until it's healed or revived (as now).
- **Theft:** only a **guard creature that loses** its fight with a gang may be stolen. No creature is ever taken from any other fight, whether a wild battle, a street duel or a fighting pit.
- **Death:** only from black-market medicine (below). A dead creature never recovers and leaves its owner's party. (Maybe much later, the user's idea: a gang-run black-market **séance** to bring a truly dead creature back.)
- **Reviving** means bringing back a **knocked-out** creature, never a dead one.
- **Gang creatures belong to individual members**, not to the gang. When a gang member dies, their creatures pass to another member of the gang.
- **Everyone carries 6, and boards the rest at a kennel** (the user, 2026-12-03, confirmed for NPCs too 2026-12-04). Anyone, NPC or player, carries up to 6 creatures; the rest board at a **kennel**, a business that charges a small daily fee per creature. The player manages their kennel **remotely from the C panel** (like a "PC" box, but never a walk away). The fee is a choice, not upkeep, and it's what stops endless hoarding: people keep only creatures worth their board.

**Creature businesses** (all ordinary businesses anyone can open)
- **Vets** (the user, 2026-12-03):
  - **In every town**, each a private business that anyone can open.
  - **Healing:** **2 coins heals every creature you have, fully.** A vet can heal as many as come in a day.
  - **Costs:** no supplier, so its only costs are rent and an employee if it needs one.
  - **The player uses a vet from the creatures panel (C), only while standing in a town.**
- **The creatures panel, C** (the user, 2026-12-03): everything creature-related goes there. It shows the party, the vet when you're in town, and the inventory of foods, medicine and revives. B stays for businesses.
  - **Out of town there's no vet**, which is why creature medicine exists.
- **Creature stores** (replacing "bait shops"; the user, 2026-12-03, numbers 2026-12-04):
  - **4 creature foods**, one per element, for winning over wild creatures. **A food of the creature's own element doubles the chance it eats** (at most 95%); another element's food works at the plain chance. **1 coin each.**
  - **Free food scraps stay, but at half the plain chance**, so bought food is clearly better and the player is never stuck.
  - **Medicine** heals one creature fully, anywhere (the most hurt one still standing). **3 coins.**
  - **Revives** bring a knocked-out creature back **at half health**. **5 coins.**
  - **No supplier**: like a vet, a store's only costs are rent and staff. One in every town.
- **Black-market medicine**, sold at gang-run shops: illegal medicine that claims to raise a creature's stats or level, or teach it a new move. **It fails 25% of the time, and the creature dies**: gone for good, out of the party. The other 75% of the time it works exactly as it claims (the user, 2026-12-03).
- **Breeders** (the user, 2026-12-04): **storefront shops that buy and sell creatures, like a pawn shop.** They **buy any creature at half its list price** and **sell at the full list price**, but only resell creatures **up to level 10** for now. Anyone, the player included, can sell them any creature. **Step 4 is trade only;** real breeding (two of a species raising a level 1 young) comes as its own small step right after.
- **Trainers** teach new moves, swapping one of a creature's 4 for another. They don't sell levels: those come from fighting. **Moves should be cheap** (the user, 2026-12-04): customising a creature's moves shouldn't break the bank. Exact price set when trainers are built (step 8).
- **Fighting pits:** an arena where creatures fight and people bet, and the owner takes a cut.
- **A creature market:** creatures change hands between people, like businesses and buildings. **A creature's price is set by its abilities: its level, its type and the moves it knows.**
- **List prices by level** (the user, 2026-12-04). **Every type is worth the same for now** (later, maybe regional: earth creatures cheaper near the mines where they're found, others dearer there). Moves don't change the price yet.

  | Level | List price |
  |---|---|
  | 1-4 | 20 |
  | 5-9 | 50 |
  | 10-19 | 250 |
  | 20-29 | 1,000 |
  | 30s | 2,700 |
  | 40s | 7,200 |
  | 50s | 19,000 |
  | 60s | 52,000 |
  | 70s | 140,000 |
  | 80s | 370,000 |
  | 90+ | 1,000,000 (the cap) |

  The user set 1-4, 5-9, 10-19, 20-29 and the 1,000,000 cap for 90+; the bands between were proposed to them (each about 2.7 times the last) and can be tuned. Level 10 counts in the 250 band.
- **Why NPCs buy creatures (step 4):** **as pets, with spare cash**, like a luxury purchase. Gang members also like them as muscle (ready for step 5). Owners then use vets and creature stores.
- **No more "pets": creatures work the same for everyone** (the user, 2026-12-04, replacing pets). NPCs catch, keep, grow, train, trade and sell creatures just as the player does, with no cap beyond 6 carried and the kennel for the rest. Creatures no longer wander off: **demand comes from fights** (the loser pays, so a strong creature protects your money), kennel fees (weak ones get sold to breeders), gangs stealing guards, and later the fighting pits. To check in the world report over several years that catching still pays (guardrail 2).
- **Catchers** (the user, 2026-12-04): **a self-employed career**, like joining a gang. An NPC (often one out of work) becomes a catcher, buys food at the creature store, catches wild creatures and sells them to breeders. The player can do the same by hand.

**Crime and fights**
- **Every fight is for money, and the loser always pays** (the user, 2026-12-04). This holds for everyone, the player included:
  - The player threatens someone and **wins**: they can't refuse. A demand for a cut or a sale always succeeds.
  - The player **loses or backs down**: they pay the target **what they demanded** (the robbery or extortion sum; for a job, a cut or a sale, the gang-style demand on that business), from pocket then bank, as far as their savings go.
  - A gang's beast **beats a guard**: the guard is stolen and the owner pays the demand, no refusing. A **guard beats the gang's beast**: the gang pays the owner its demand, from the gang's bank.
- **No street challenges** (the user, 2026-12-04): every fight already has money on it, so a separate duel isn't needed. Fair fights for sport and betting belong to the **fighting pits** (step 7), which the user loves: an arena with staff, betting, crowds paying admission, a new way for NPCs to spend.
- **Creatures as protection** (the user, 2026-12-04): NPCs keep creatures for **personal protection, store protection, gang violence, and as pets**. When someone is threatened, their creature fights on their behalf, and **they only pay up if it loses.** (For step 5; pets and the rich collecting more keep demand going until then.)
- **Guards: fight first, pay if lose** (the user, 2026-12-04, replacing "fight only when punished"). When a gang comes to collect from a business with a guard on its feet, the collectors' strongest beast fights it **before any money changes hands**. The guard wins: the gang leaves with nothing. The gang wins: it steals the guard, and the owner pays or refuses as usual. Collectors with no beast are **turned away** (nobody squares up to a guard bare-handed).
- **A guard per shop** (the user, 2026-12-04): each business keeps its own guard, bought for it and kept there, apart from the owner's pets.
- **The player's businesses:** not guarded in step 5 (the user, 2026-12-04); they work as before, and your party is never at risk. Defending them by hand may come with step 6.
- **Fights between NPCs are real battles**, with the same moves and type matchups, settled in an instant by the simulation. The player sees them on the street when nearby.
- **The player can battle NPCs' creatures in three ways:**
  - **Threatening** someone who has a creature starts a battle against it. Win, and they give in. *Decided (the user, 2026-12-04):* **every threat** (rob, extort, demand a job, demand a cut, force a sale); at a business its guard fights first, otherwise the owner's strongest creature; **one each** (your first creature standing against theirs; running means backing down); **the loser pays** (above). You never lose a creature, and your name for crime grows either way.
  - ~~Street challenges~~: dropped (above).
  - **Fighting pits**, as above.
- Only **gangs** steal creatures, and only a guard that loses. The player can't steal by threat.

## Build order (agreed 2026-12-03, revised with the user's answers)

One step at a time, each tested in the world runner (money only changes hands, health checks clean).

1. [x] **Creatures in the world** (built 2026-12-03). Creatures move into the world state with an owner (anyone, the player included), so the simulation can see them. The player's party (6) comes from there. Add experience and levels 1 to 99 by the rule above, and gang members' creatures passing on when they die. *Built:* `PersonState.creatures` (optional, so no save version bump; older saves' separate party moves onto the player on loading), `src/creatures/experience.ts` (`experienceFor`, `gainExperience`), `src/simulation/creatureOwnership.ts` (`creaturesOf`, `withCreatures`, `passOnCreatures`; the `killed` event names the heir). Winning a wild battle gives experience by the rule (a level 4 wild one gives 1). The party panel shows a blue experience bar. Health checks cover every creature (level 1 to 99, health and experience within their level, the player's at most 6). Not yet: NPC battles (nothing for NPCs to fight until step 5), and slow healing on your own (it comes with vets, step 2).
2. [x] **Vets** in every town, and the creatures panel (C) with the vet while you're in town (built 2026-12-03). *Built:* `src/simulation/vetSimulation.ts` (`VET_RULES`: fee 2, 10 customers a hand before it wants help, up to 2 staff; `createVet`, `healedAll`, `rested`), a `'vet'` business kind, ids `<town>-vet-<n>`. An empty storefront in a town with no vet opens as one (after a builder firm, before a media company). Each day NPCs with hurt creatures pay their town's vet; everyone else's hurt creatures heal 10% of full health a day (at least 1), knocked out or not. `simulation/playerVet.ts` (`vetIn`, `healAtVet`) and `npc/creaturePanel.ts` (the C panel: party with health, attack, experience and moves, the vet line, and an empty inventory). V in the panel heals at the vet. **Note:** until NPCs own creatures (step 4), vets earn almost nothing and pay rent (16 a day), so their owners carry the loss; in 2 worlds over 2 years about 23 vets stood and 2 or 3 closed a year. Marta still heals the party for free in the tutorial.
3. [x] **Creature stores:** the 4 foods, medicine and revives (built 2026-12-04). *Built:* `src/creatures/items.ts` (`ITEMS`, prices, `Inventory`), `PersonState.items`; `recruit.ts` takes the food put out; `src/simulation/creatureStoreSimulation.ts` (a `'creatureStore'` business kind, ids `<town>-creature-store-<n>`, opened after a vet in a town without one, paying rent and staff) and `simulation/playerStore.ts` (`buyItem`, `useOnParty`). In the C panel: 1 to 6 buy, H medicine, R revive. In battle, "Offer food" opens a list of scraps and the foods you carry. **Note:** like vets, stores only have the player as a customer until catchers (step 4); in 2 worlds over 2 years about 13 stood and 1 to 3 closed a year. Air food exists but no air species yet, so it never matches.
4. **Catchers, breeders and the creature market**, priced by level (the table above). This is where NPCs get their creatures. Breeders trade only; breeding itself comes right after (4b). In three parts:
   1. [x] **Breeders and the price table** (built 2026-12-04). *Built:* `src/creatures/pricing.ts` (`listPrice`, `creatureValue`), `src/simulation/breederSimulation.ts` (`BREEDER_RULES`: buys at 50%, sells up to level 10, pens hold 9; a `'breeder'` business kind, ids `<town>-breeder-<n>`, creatures held in `FoodMarketState.pens`), opened after a vet and a creature store in a town without one. `simulation/playerBreeder.ts` (`sellToBreeder`: never the player's last creature, paid from the till then the owner's pocket; `buyFromBreeder`). In the C panel, S opens the selling page and P the buying page; the number keys trade, and S or P goes back. A breeder that closes sends its creatures home with whoever owns it then. In 2 worlds over 2 years about 13 breeders stood; their pens stay empty until catchers.
   2. [x] **Catchers** (built 2026-12-04). *Built:* a `'catcher'` role and `src/simulation/catcherSimulation.ts` (`CATCHER_RULES`). Someone out of work and nearly broke may take it up (a fourth career choice, `'go-catching'`, weighted by nerve) if their town has a breeder and fewer than 4 catchers. Each day a catcher goes out twice, buying a random element food (1 coin) at their town's creature store if they can, or using scraps: 40% catch chance with food, 20% with scraps, a level 4 creature of any species at full health. They sell to their town's breeder at half price while it has room and money, keep up to 3 unsold (staying home when full), and give it up (20% a day) only when they can't afford even one food. A `'catcher'` event (started, gave up) for the news. In 2 worlds over 2 years there were 3 or 4 catchers a world (few people are out of work long), the pens held about 15 to 20 creatures, and gangs grew as usual. Health checks clean.
   3. [x] **Pets** (built 2026-12-04). *Built:* `src/simulation/petSimulation.ts` (`PET_RULES`). Anyone (not a catcher) with fewer pets than they want may buy the cheapest one their town's breeder has for sale, by the luxury rule (savings above 200; gang members twice as keen); a pet gets hurt in a scuffle 3% of days and goes to the vet. Alongside: **breeders now pay 75% of list price** (the user: so catching pays); **catchers sell to the nearest breeder with room**, their town's or the 3 nearest towns'; **workers leave jobs for catching** when it pays more than their wage and a breeder within reach is short of stock (3 or fewer penned); a catcher stuck with full hands gives up 5% a day. Catchers and pets draw on their own random stream, so the rest of the world plays out as before.
      **Then, the user's answer on demand (2026-12-04):** **the rich collect more** (`petsWanted`: one above 200 saved, another for every 500 more, up to 3) and **pets wander off** back to the wild, about once a year each (NPCs' pets only, never the player's party). With these, in 4 worlds over 2 years: about 10 to 17 catchers a world all along, with healthy savings; about 2,000 pets; none above level 4. Against the build before pets (same 4 worlds): about 49 jobless at year 2 instead of 21 (workers leave jobs to catch, and some come back out of work), and about 60 in gangs instead of 72: catching is an honest way out that some take instead of crime. Health checks clean.
      **Earlier finding (first pass): pets saturate.** In 2 worlds, about 760 of 850 people owned a pet within a year, the pens filled (about 136 creatures) and catching dried up (no catchers by year 2; catchers lost about 0.7 coins a day once the pens were full, against about +5 for workers). Each person buys only once, so demand stops when everyone has one. The user's three guardrails (2026-12-04): people can afford creatures (yes), **catching must make money (fails once saturated)**, nobody buys a powerful creature early (yes: nothing above level 4 sold to NPCs, nothing above 10 sold at all). Ongoing demand is the open question below.
5. [x] **Guards and gang muscle** (built 2026-12-04). *Built:* `src/creatures/fight.ts` (`fight`: two creatures trade random moves, coin toss for who starts, until one is knocked out; the winner gains experience by the usual rule, from the health it took; `strength`) and `src/simulation/guardSimulation.ts` (`GUARD_RULES`, `guardFor`, `gangBeast`, `guardReady`). `FoodMarketState.guard`. Each day, once businesses have settled: a hurt guard goes to the vet in its town (the owner pays) or rests; an owner whose business a gang squeezes buys **the strongest guard they can comfortably afford** (price at most half their savings, up to level 10) at the breeder in its town; unsqueezed owners now and then, at a tenth of the luxury keenness. At a collection, the fight comes first (above). A thief keeps a stolen guard if they have fewer than 3 creatures, otherwise fences it to the breeder in town at 75%, or it runs off. A closing business's guard goes home with its owner. News: "took one look at the guard and remembered somewhere else to be." World report: guarded, guard wins and losses, no beast, top gang beast.
      **Results (4 worlds, 2 years, health checks clean):** about 60 guarded businesses a world. Guards won about 45% of fights in year 1 and 35% in year 2, as gang beasts grow (the strongest at level 9 after a year, 16 after two). Catchers stayed busy (about 17 a world, about 4,000 saved each) and pets steady (about 2,100). Gang membership about the same as before.
      **Two fixes on the way:** the first version let the gang send its single strongest beast to every collection, and counted damage past the loser's last point of health as experience; one champion reached level 60 within a year. Now the collectors bring their own beasts, and experience counts only health taken (as in the player's battles). Also fixed an older bug this exposed: someone who sold their business to a councillor was marked unemployed even when they had a job elsewhere.
      **Not yet:** creatures defending people (personal protection, the player's threats) and gang wars between creatures; the player's businesses; owners judging whether a guard stands a chance.
6. **The player against NPCs' creatures, and the loser pays.**
   1. [x] **Threats become battles** (built 2026-12-04). *Built:* `src/simulation/playerFights.ts` (`defenderAgainst`, `afterDefence`, `seenOff`, `THREAT_NOTORIETY`). In `WorldScene.threaten`, a threat is first tried on a copy of the world: if it would be refused anyway (too soon, nothing to take, same gang...) or nothing fights for the target, it plays out as before. Otherwise the battle screen opens with `ownerName` set (no food, "Back down" instead of Run, "Their Rhino used..."). Win: the threat goes ahead (a cut or a sale can still be held out against). Lose or back down: `seenOff` (the target counts as leaned on, notoriety as for the threat, a `threat` event with `seenOffBy`: "You tried to shake down Marta's shop, but Marta's Dragon saw you off."). With no creature standing, the player backs off without a battle. Their creature stays hurt (NPCs go to the vet) and learns from a win. Not yet tried in the browser by Claude (no browser tooling in the project): the user to play-test.
   2. [x] **The loser always pays** (built 2026-12-04). *Built:* `threatStake` and a paying `seenOff` in `playerFights.ts` (the player pays the stake from savings, as far as it goes; the event's `amount` is what they paid: "...saw you off, and you paid Marta 40 coins for the trouble"); `demandCut` and `forceSale` take `beaten`, and a beaten owner always gives in; the battle screen shows the stake ("40 coins on it. The loser pays."). Guards: the fight settles the collection (no ordinary collection after it); a beaten gang pays the owner its demand from its bank, a beaten owner pays the gang (`GuardFightEvent.paid`). World report (4 worlds, 2 years, health checks clean): guards won about 45% in year 1 and 31% in year 2; gangs a little smaller (about 52 members a world at year 2, against 62 before), since beaten gangs pay out; catchers still busy.
   3. [x] **Creatures for everyone, and kennels** (built 2026-12-04). The user's details: **kennels have unlimited space** and never turn a creature away; **owners raise or lower their fee**; **anyone can open one**; **a vet, a breeder and a kennel in every town if possible**.
      *Built:* `src/simulation/kennelSimulation.ts` (`KENNEL_RULES`: fee 1 coin a creature a day, owners review it every 30 days, up a coin when busier than 40 boarders, down when under 10, at most 10; `arranged`, `affordableBoard`, `cheapestKennel`, `openKennels`, `reviewedFee`), `src/simulation/playerKennel.ts` (`playerKennel`, `boardCreature`, `fetchCreature`, `sendToKennel`), and `petSimulation.ts` rewritten (`creaturesWanted`, no cap, no wandering off). `PersonState.kennel` (`{ at, creatures }`). New storefronts open as a vet, then a breeder, then a kennel in any town lacking one, then a creature store.
      - **NPCs** buy the strongest creature they can comfortably afford when they want more: one with savings above 200, another for every 500 more, but boarding beyond the 6 they carry may cost at most 5% of their savings a year. Each day they carry their strongest 6 and board the rest at the cheapest kennel in their town or the 3 nearest, and pay the board. What they can't pay for is turned out to the wild (news: "The kennel turned Marta's Rhino out into the wild. The board wasn't paid."). With no kennel in reach, they let the extras go.
      - **The player:** **K** in the creatures panel opens the kennel page: number keys send a party creature (never the last), **F** switches to fetching back (9 to a page, **N** next page). Works from anywhere. A creature caught with a full party goes straight to the kennel. Their board is paid each day like anyone's; the same turning-out rule applies. With no kennel anywhere, the player's extras are held free until one opens. The player sets their own kennel's fee (1 to 5) from the business menu.
      - Stolen guards and a closed business's creatures go home with their new owner; beyond 6, they're boarded that night. Boarders of a kennel that closes move to another.
      **Results (4 worlds, 3 years, health checks clean):** about 18 kennels a world by year 2 (of 25 towns); towns lacking a vet, breeder or kennel fell from 25 to about 7. About 4,800 creatures kept by year 3, about 550 of them boarded. Top NPC creature level 22 by year 3 (grown in fights; nothing above 10 is ever sold). **Concern:** catchers fell from about 22 a world to 10 by year 3, because breeders' pens fill (about 173 of 190 places): everyone with money soon has as many as they want, and nobody sells. Those still catching earn well. To raise with the user.
7. **Fighting pits**, with betting.
8. **Trainers and black-market medicine.**
9. **The roster:** about 12 species, regions, and wild creatures stronger further out. Designed with the user alongside the other steps. (The kennel moved to step 6, part 3.)

## Open questions (for later rounds)



- The species themselves: names, looks, moves, and which land each lives in. The air element's matchups.
- Does attack grow with levels, and by how much? (Today attack is a separate stat.)
- What a move is worth (cheap; set with trainers). Regional prices by type.
- How a gang member chooses which creature to bring.
- What black-market medicine does when it works (assumed: exactly what it claims).
