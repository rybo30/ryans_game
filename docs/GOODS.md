# Creature goods

Built 2026-12-31: the ten new items (five proposed by Claude on 2026-12-08, five by the user on 2026-12-31). Ordinary goods only; black-market goods are in `docs/BLACK_MARKET.md`. Names and prices are in `src/creatures/items.ts` (`ITEMS`), what they do in `ITEM_RULES` (`src/config/economy.ts`).

| Good | Coins | What it does | Sold at | NPCs buy it |
|---|---|---|---|---|
| Fire, Water, Earth, Air food | 1 | Tempts wild creatures; twice as well for its own element | Creature store | Yes |
| Mega Food | 50 | Twice as tempting as the right food, to any creature (at most 95%) | Creature store | No |
| Bandage | 5 | Heals 5 health | Creature store | Yes |
| Patch | 12 | Heals 15 health | Creature store | Yes |
| Medicine | 20 | Heals fully | Creature store | Yes |
| Big Medicine | 25 | Heals fully, and in a battle doesn't cost the turn | Creature store | No |
| Revive | 25 | Wakes a knocked-out creature at half health | Creature store | Yes |
| Full Revive | 50 | Wakes it at full health | Creature store | Yes, from level 20 |
| Training Treat | 50 | 10 experience, up to level 50 | Creature store | Yes |
| Tourniquet | 25 | It can't lose health for 2 of the opponent's turns | Creature store | No |
| Cassius Shuffle Truffle | 50 | 25% of the attacks on it miss, for 1 battle | Fighting pit | Yes |
| Tyson Spicy Cold Cuts | 50 | Its attacks are 25% stronger, for 1 battle | Fighting pit | Yes |
| Big Dawg Special Sauce | 25 | Nothing is super effective on it, for 1 battle | Fighting pit | Yes |

## How they work

- **Prices that moved:** Medicine was 3 and Revive 5; with those, nobody would buy a Bandage or a Patch. Patch came down from 20 to 12.
- **The last four** are given in battle, and don't cost the turn. A creature can have one of each in a battle; they stay with the creature that took them.
- **Big Medicine** was meant to clear black-market weaknesses too. Those weaknesses are only words so far, so that part waits for them.
- **Shops stock them from nowhere,** like medicine: no supply chain.
- **The Colosseum fight (Chapter 6)** allows healing only.
- **NPCs** (`src/simulation/ownerShopping.ts`, `ITEM_SHOPPING_RULES`): healing if it's at most 20% of their savings, the least that does the job. Treats, and something before a bout, if at most 5% of their savings, and likelier the more ambitious they are. Fighters take the sauce if the creature they face has a move that's super effective on theirs, and otherwise the truffle or the cold cuts.
- **How much they help** in an even fight between NPCs (every kind against every kind): the truffle wins 64%, the cold cuts 57%.

## Where the player buys and uses them

The counter (`src/npc/shopMenu.ts`): a creature store's or pit's door, or C then G for the store. Healing, revives and treats are used with U; in a battle, "Use an item".
