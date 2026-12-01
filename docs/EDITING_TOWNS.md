# Editing towns

The town is typed as text, one character per tile, in **`src/world/testMap.ts`**. Open that file, change some characters and save. If `npm run dev` is running, the game in your browser reloads by itself.

**To see your changes, start a new game** (Esc, then "Start a new game"). A saved game keeps its own copy of the town, which is how it remembers damage, so it ignores edits to the file. The one exception is changing the map's size (see below). Export a backup first from the same menu if you want to keep your game.

## The characters

| Character | Tile | Can you walk on it? |
|---|---|---|
| `.` | grass | yes |
| `,` | flowers | yes |
| `=` | path | yes |
| `T` | tree | no |
| `~` | water | no |
| `#` | wall (part of a building) | no |
| `_` | scorched ground | yes |
| `%` | rubble | yes |
| `s` | **storefront door**: looks like path | yes |
| `h` | **home door**: looks like path | yes |

## Buildings

A building is a block of `#` with **exactly one door** in its wall. The door's letter says what kind of building it is: `s` for a storefront (a business), `h` for a home. For example, a small home with its door at the bottom:

```
.#####.
.#####.
.##h##.
...=...
```

Put a path (`=`) outside the door so people can reach it.

## Rules the game checks

Run `npm test` after editing. It fails with a message saying what's wrong and where (as x, y tile positions, counting from 0 at the top left) if:
- the rows aren't all the same length, or a character isn't in the table above;
- a building has no door, or more than one;
- a door isn't set in a wall;
- the town has fewer than **one storefront for every 4 buildings** (rounded down: 4 to 7 buildings need 1 storefront, 18 need 4);
- the player's starting spot, an NPC or a wild creature ends up inside something solid.

Marta stands in front of the storefront (her position is in `src/npc/npcs.ts`), so move her too if you move her shop.

## Things to know

- If you change the map's **size** (add or remove rows or columns), an existing saved game switches to the new map, and any damage is repaired. Its money, creatures and the town's history are kept.
- If you want to undo your experiments, `git checkout src/world/testMap.ts` puts the file back the way it was in the last commit.
- This is the first step of the expandable map. Later, each town will be its own block of text, and towns will be joined by roads into one continuous world.
