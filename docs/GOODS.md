# Creature goods: proposed list (2026-12-08)

Proposed by the lead developer for approval. Ordinary goods only (black-market goods are in `docs/BLACK_MARKET.md`).
Current goods in `src/creatures/items.ts`: four foods (1 coin), Medicine (3 coins, heals fully), Revive (5 coins, half health).

## Proposed additions

| Good | Price (coins) | Effect | Needs new mechanics? |
|---|---|---|---|
| Bandage | 1 | Heals a creature by a quarter of its full health | No (uses the existing health rules) |
| Big Medicine | 8 | Heals a creature fully, and clears any black-market weakness once those exist | Partly: the clearing part waits for weakness moves |
| Full Revive | 15 | Brings a knocked-out creature back at full health | No (same as Revive, at 100% instead of 50%) |
| Training Treat | 4 | Gives a creature 10 experience | No (uses experience.ts) |
| Mega Food | 3 | Any creature's chance to eat is doubled, whatever its element | Yes: a change to recruit.ts |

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
