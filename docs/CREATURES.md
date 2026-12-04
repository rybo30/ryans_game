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
- **Growth comes from experience in fights**: battles with wild creatures, street fights and gang fights raise level and attack over time. A veteran beast is scary, and worth more.
- **Losing** knocks a creature out until it heals (as now). A gang that beats a guard creature **may steal it**, and it joins the gang. Creatures never die.
- **The player keeps a party plus a kennel.** A small party travels with them. The rest board at a kennel, a business that charges a daily fee. The kennel is a choice, not upkeep.

**Creature businesses** (all ordinary businesses anyone can open)
- **Vets** heal a hurt creature fast, for a fee. Otherwise it heals slowly on its own.
- **Bait shops** sell better food, which raises the chance a wild creature joins you. Free food scraps stay weak.
- **Breeders** raise young creatures and sell them, priced by species and level.
- **Trainers** teach new moves, swapping one of a creature's 4 for another. They don't sell levels: those come from fighting.
- **Fighting pits:** an arena where creatures fight and people bet, and the owner takes a cut.
- **A creature market:** creatures change hands between people, priced by species and level, like businesses and buildings.

**Crime and fights**
- **Guards: fight, winner decides.** When an owner refuses a gang and the gang punishes, the gang's creature must first beat the shop's guard creature. A guard that wins stops the robbery or wrecking. Gangs learn to avoid shops with strong guards, or bring stronger beasts.
- **Fights between NPCs are real battles**, with the same moves and type matchups, settled in an instant by the simulation. The player sees them on the street when nearby.
- **The player can battle NPCs' creatures in three ways:**
  - **Threatening** someone who has a creature starts a battle against it. Win, and they give in.
  - **Street challenges:** a duel with anyone who has a creature, for a stake of coins.
  - **Fighting pits**, as above.
- Only **gangs** steal creatures, after beating a guard. The player can't steal by threat.

## Proposed build order (to agree with the user)

One step at a time, each tested in the world runner (money only changes hands, health checks clean).

1. **Creatures in the world.** Creatures move into the world state with an owner (anyone, the player included), so the simulation can see them. The player's party and kennel come from there. Add experience from fights, and slow healing over the days. Nothing else changes yet.
2. **Catchers, breeders and the creature market.** NPCs catch wild creatures and breed them, and people buy them. Where NPC creatures come from.
3. **Guards and gang muscle.** Shop owners buy guards, gangs bring creatures on collections, fights are real battles, and gangs steal beaten guards. **Vets** come with this, since fights make injuries.
4. **The player against NPCs' creatures.** Threatening someone becomes a battle, plus street challenges for a stake.
5. **Fighting pits**, with betting.
6. **Trainers and bait shops.**
7. **The roster:** about 12 species, regions, and wild creatures stronger further out. This can be designed with the user alongside the other steps.

## Open questions (for later rounds)

- The species themselves: names, looks, moves, and which land each lives in. The air element's matchups.
- How fast creatures level up, and whether there's a level cap.
- What a creature is worth: the market's pricing rule.
- How big the player's travelling party is (6 now).
- How a gang chooses which creature to bring, and whether gang members own creatures or the gang does.
- Whether healing on your own takes days, and where the player's free healing spot fits once vets exist.
