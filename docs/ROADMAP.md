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

Phases 0–5 are complete. The player can walk around a small test map, talk to Marta Quill, choose a starter creature from her, battle and recruit (with food scraps) wild creatures in the empty lot, and use a creature's big move outside battle to destroy nearby map tiles. The game saves automatically. Since Phase 5, the world runs on its own: every 2 minutes of play is a world day in which Marta's shop trades and she decides what to do next, recorded in the Town news. Her shop follows the shared food market rules (rent = 2× her average product price, supplier cost = 25% of it), and her profits go into her own bank account. With nothing taking money from her yet, she steadily gets richer; Phase 6's extortion is meant to be the counterweight. Next is **Phase 6** (interconnected society prototype).

Open questions for Phase 6:
- What happens when a shop fails? Past her supplier's credit limit, with empty shelves and no savings, Marta can't recover. Selling to the politician is the planned direction.
- The player can't yet affect the shop (for example, buying from it or damaging the building).
