# Editing towns

The world is one continuous map made of towns joined by roads. Each town is typed as text, one character per tile, in its own file:

- **`src/world/towns/tinStreet.ts`**: Tin Street, Marta's run-down neighbourhood (where you start).
- **`src/world/towns/crestview.ts`**: Crestview, the richer uptown to the north.

**`src/world/worldMap.ts`** says where each town and road sits in the world (`WORLD_LAYOUT`). Anything no town or road covers is forest.

Open a town file, change some characters and save. If `npm run dev` is running, the game in your browser reloads by itself.

**To see your changes, start a new game** (Esc, then "Start a new game"). A saved game keeps its own copy of the map, which is how it remembers damage, so it ignores edits to the files. The one exception is changing the world's size (see below). Export a backup first from the same menu if you want to keep your game.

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

Put a path (`=`) outside the door so people can reach it. Leave at least one tile between buildings: walls that touch count as one building.

## Rules the game checks

Run `npm test` after editing. It fails with a message saying what's wrong and where if:
- a town's rows aren't all the same length, or a character isn't in the table above;
- a building has no door, or more than one;
- a door isn't set in a wall;
- a town has fewer than **one storefront for every 4 buildings** (rounded down: 4 to 7 buildings need 1 storefront, 18 need 4);
- a door can't be reached on foot from where the player starts;
- two towns or roads overlap in the world layout;
- the player's starting spot, an NPC or a wild creature ends up inside something solid.

Positions in error messages are (x, y) tiles, counting from 0 at the top left: of the town for town files, and of the whole world for world-map messages.

## Moving things

Positions inside a town are counted from that town's top-left corner, so moving a whole town in `WORLD_LAYOUT` takes everything in it along. Marta stands outside her shop (`src/npc/npcs.ts`, `inTown('tin-street', 27, 10)`), so move her too if you move her shop within Tin Street.

## Adding a town

1. Copy a town file (for example `crestview.ts`) to a new file in `src/world/towns/`, and give it a new `id`, `name` and `gate` (the tile where the road leaves town: newcomers walk in there, and leavers walk out). Its `profile` decides how the town starts out: how many people share a home, how much they've saved, shop prices, how many shops start with a worker, how many storefronts start empty, and how many gangs are already at work. Police officers and council seats follow from the number of buildings.
2. Add it to `TOWNS` in `src/world/worldMap.ts`.
3. Place it in `WORLD_LAYOUT`, and join it to another town with a road piece (see `NORTH_ROAD`), leaving a gap in each town's tree border where the road meets it.
4. Run `npm test`: it checks the new town follows the rules and that you can walk to it.

## Things to know

- If the world's **size** changes (a town added or moved outward), an existing saved game switches to the new map, repairs any damage, and puts the player back at the start. Its money, creatures and the town's history are kept.
- If you want to undo your experiments, `git checkout src/world` puts the map files back the way they were in the last commit.
