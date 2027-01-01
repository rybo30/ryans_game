# Creature goods: proposed list (2026-12-08)

Proposed by the lead developer for approval. Ordinary goods only (black-market goods are in `docs/BLACK_MARKET.md`).
Current goods in `src/creatures/items.ts`: four foods (1 coin), Medicine (3 coins, heals fully), Revive (5 coins, half health).

## Proposed additions

| Good | Price (coins) | Effect | Needs new mechanics? |
|---|---|---|---|
| Bandage | 5 | Heals a creature by 5 health | No (uses the existing health rules) |
| Big Medicine | 25 | Heals a creature fully, and clears any black-market weakness once those exist | Partly: the clearing part waits for weakness moves |
| Full Revive | 50 | Brings a knocked-out creature back at full health | No (same as Revive, at 100% instead of 50%) |
| Training Treat | 50 | Gives a creature 10 experience, up to level 50 | No (uses experience.ts) |
| Mega Food | 50 | Any creature's chance to eat is doubled, whatever its element | Yes: a change to recruit.ts |

## Ryan Proposed Additions

| Good | Price (coins) | Effect |
|---|---|---|
|Tourniquet|25|Creature can't lose health for 2 turns|
|Patch|20|Heals a creature by 15 health|
|Cassius Shuffle Truffle|50|Creature makes opponent miss approximately 25% of all attacks for 1 battle|
|Tyson Spicy Cold Cuts|50|Creature attacks become 25% stronger for 1 battle|
|Big Dawg Special Sauce|25|Creature avoids super effectiveness for 1 battle|

## The plan for all ten (Claude, 2026-12-31; the user handed over the lead)

Not built yet. Effects and prices are the user's, above. What they need to work together:

- **Medicine and Revive go up.** Medicine heals fully for 3 coins, so nobody would pay 5 for a Bandage or 20 for a Patch. Suggested: Medicine 20, Revive 25, and Patch down from 20 to 12.
- **Training Treat: only up to level 50, at 50 coins (the user, 2026-12-31).** Anyone can buy their way from level 5 to 50 (122 treats, 6,100 coins); everything after that has to be earned.
- **Tourniquet:** the creature can't lose health for 2 turns (the user, 2026-12-31).
- **Cassius Shuffle Truffle, Tyson Spicy Cold Cuts, Big Dawg Special Sauce:** given before or during a battle, and gone when it ends. One of each at a time.

| Where it's sold | Items | Why an NPC buys it |
|---|---|---|
| Creature store | Bandage, Patch, Big Medicine, Full Revive, Tourniquet | Owners of hurt guards and pit fighters, when their town has no vet |
| Creature store | Training Treat, Mega Food | Owners who want a stronger creature; catchers |
| Fighting pit | Cassius Shuffle Truffle, Tyson Spicy Cold Cuts, Big Dawg Special Sauce | Fighters on fight night |

## Why these

- **Bandage** gives a cheap middle step, so a creature doesn't need full Medicine after every small fight.
- **Full Revive** is the top tier of the revive line, for valuable creatures.
- **Training Treat** lets people grow creatures without fighting, so it's useful for the creature economy.
- **Mega Food** is a cheap way to recruit a stubborn wild creature, once there's a recruit change to support it.

Prices sit between the existing goods (1 for food, 3 for Medicine, 5 for Revive). Change any of them freely.

## Open questions

1. Are these the right goods, or do you want a different theme?
2. Should Big Medicine clear weakness moves now, or wait until those exist (as planned)?
3. Should Training Treat give 10 experience, or a different amount?
