# Creatures

Everything about creatures in one place: what exists, what the user has decided, and the plan. Read this before any creature work, and update it as decisions are made and steps are built.

GAME_VISION.md: "prehistoric mutant creatures"; "find, capture, train, breed, collect, battle, and trade"; "creatures that matter outside of battles". All creatures, names and art are original.

## What exists (2026-12-03)

- **Species** (`src/creatures/creatures.ts`): Dragon (fire), Sharky (water), Rhino (earth). Each starts at level 5, attack 5, with 4 moves. The player picks one as a starter.
- **Elements** (`elements.ts`): fire, water, earth, air. Water beats fire, fire beats earth, earth beats water (200% / 50% damage). Air has no matchups and no species yet, though Tornado exists as a move.
- **Moves** (`moves.ts`): each has a type, accuracy and damage percent. One move per species (Baby Nuke, Tsunami, Earthquake) is usable outside battle: it wrecks the businesses it reaches, and frightens nearby owners into paying.
- **A creature** (`creature.ts`): species, level (also its max health), attack, health. No experience and no growth yet.
- **Battles** (`src/battle/battle.ts`, `BattleScene`): turn-based against wild creatures. Fight, offer food scraps, or flee. A wild creature eats more readily the more hurt it is (10% at full health, up to 90%, always below 3 health), and if it eats, it joins the party.
- **Wild creatures** (`src/world/wildCreatures.ts`): appear in grass. Any of the 3 species, level 4.
- **The player's party** (`src/player/playerState.ts`): up to 6, stored apart from the world simulation. The party heals in full in one place (`healParty`).
- **NPCs own no creatures.** The world simulation doesn't know creatures exist, apart from wrecking.

## The user's decisions (2026-12-03)

**Who and where**
- **Everyone can own creatures**, just like any NPC can own a business.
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
  - A veteran beast is scary, and worth more.
- **Losing** knocks a creature out until it's healed or revived (as now).
- **Theft:** only a **guard creature that loses** its fight with a gang may be stolen. No creature is ever taken from any other fight, whether a wild battle, a street duel or a fighting pit.
- **Death:** only from black-market medicine (below). A dead creature never recovers and leaves its owner's party.
- **Gang creatures belong to individual members**, not to the gang. When a gang member dies, their creatures pass to another member of the gang.
- **The player's party stays at 6**, plus a kennel. The rest board at a kennel, a business that charges a daily fee. The kennel is a choice, not upkeep.

**Creature businesses** (all ordinary businesses anyone can open)
- **Vets** (the user, 2026-12-03):
  - **In every town**, each a private business that anyone can open.
  - **Healing:** **2 coins heals every creature you have, fully.** A vet can heal as many as come in a day.
  - **Costs:** no supplier, so its only costs are rent and an employee if it needs one.
  - **The player uses a vet from a panel, only while standing in a town.** I propose a separate creatures panel, **C** (your party, and the vet when you're in town), since B is for businesses.
  - **Out of town there's no vet**, which is why creature medicine exists.
- **Creature stores** (replacing "bait shops"; the user, 2026-12-03):
  - **4 creature foods**, one per element, for winning over wild creatures (each works best on its own type).
  - **Medicine** to heal creatures in the wild.
  - **Revives** to bring a knocked-out creature back.
- **Black-market medicine**, sold at gang-run shops: illegal medicine that claims to raise a creature's stats or level, or teach it a new move. **It fails 25% of the time, and the creature dies**: gone for good, out of the party. (Assumed until the user says otherwise: the other 75% of the time it does what it claims.)
- **Breeders** raise young creatures and sell them, priced by species and level.
- **Trainers** teach new moves, swapping one of a creature's 4 for another. They don't sell levels: those come from fighting.
- **Fighting pits:** an arena where creatures fight and people bet, and the owner takes a cut.
- **A creature market:** creatures change hands between people, like businesses and buildings. **A creature's price is set by its abilities: its level, its type and the moves it knows.**

**Crime and fights**
- **Guards: fight, winner decides.** When an owner refuses a gang and the gang punishes, the gang's creature must first beat the shop's guard creature. A guard that wins stops the robbery or wrecking. Gangs learn to avoid shops with strong guards, or bring stronger beasts.
- **Fights between NPCs are real battles**, with the same moves and type matchups, settled in an instant by the simulation. The player sees them on the street when nearby.
- **The player can battle NPCs' creatures in three ways:**
  - **Threatening** someone who has a creature starts a battle against it. Win, and they give in.
  - **Street challenges:** a duel with anyone who has a creature, for a stake of coins.
  - **Fighting pits**, as above.
- Only **gangs** steal creatures, and only a guard that loses. The player can't steal by threat.

## Build order (agreed 2026-12-03, revised with the user's answers)

One step at a time, each tested in the world runner (money only changes hands, health checks clean).

1. **Creatures in the world.** Creatures move into the world state with an owner (anyone, the player included), so the simulation can see them. The player's party (6) comes from there. Add experience and levels 1 to 99 by the rule above, and gang members' creatures passing on when they die.
2. **Vets** in every town, and the creatures panel (C) with the vet while you're in town.
3. **Creature stores:** the 4 foods, medicine and revives.
4. **Catchers, breeders and the creature market**, priced by level, type and moves. This is where NPCs get their creatures.
5. **Guards and gang muscle:** shop owners buy guards, gangs bring creatures, fights are real battles, and gangs steal guards that lose.
6. **The player against NPCs' creatures:** threats become battles, plus street challenges for a stake.
7. **Fighting pits**, with betting.
8. **Trainers and black-market medicine.**
9. **The roster:** about 12 species, regions, and wild creatures stronger further out. Designed with the user alongside the other steps. The kennel comes in once the party can fill up.

## Open questions (for later rounds)

- The species themselves: names, looks, moves, and which land each lives in. The air element's matchups.
- Does attack grow with levels, and by how much? (Today attack is a separate stat.)
- What one level, type or move is worth on the market.
- How a gang member chooses which creature to bring.
- What the 4 foods, medicine and revives cost, and how much better a matching food is.
- What black-market medicine does when it works (assumed: exactly what it claims).
