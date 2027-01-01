# Editing towns

The world is one continuous map made of towns joined by roads. Each town is typed as text, one character per tile, in its own file:

- **`src/world/towns/tinStreet.ts`**: Tin Street, a poor farming hamlet ringed by fields, where Marta keeps the shop (where you start). Rural.
- **`src/world/towns/crestview.ts`**: Crestview, a well-off suburb and market town to the north. Suburban.

The world is laid out like a chessboard (`src/world/worldBoard.ts`): counties side by side, each a 5×5 square of towns in rings, with a city in the middle, a ring of 8 suburbs around it and a ring of 16 farm towns around those. Cities and suburbs are joined to their neighbours by road; each farm town has one road of its own; highways run from county to county through the middle of each side. Tin Street and Crestview sit on two of the squares (set in `src/world/worldMap.ts`, `WORLD_BOARD`), and the town builder makes every other town. Anything no town or road covers is forest. To see the board's layout, run `npm run board`.

The county pattern is text at the top of `worldBoard.ts` (`COUNTY`, with `R` farm town, `S` suburb, `U` city): change it to change the mix of the whole world. How many counties the world has is `WORLD_COUNTIES` in `worldMap.ts`.

Open a town file, change some characters and save. If `npm run dev` is running, the game in your browser reloads by itself.

**To see your changes, start a new game** (Esc, then "Start a new game"). A saved game keeps its own copy of the map, which is how it remembers damage, so it ignores edits to the files. The one exception is changing the world's size (see below). Your current game is kept under "Load a saved game" in the same menu, so you can go back to it.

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
| `a` | **colosseum door** (the one massive arena in the biggest city, a pit): looks like path | yes |
| `h` | **home door**: looks like path | yes |
| `b` | **barn door** (a farm): looks like path | yes |
| `w` | **warehouse door** (a distributor): looks like path | yes |
| `d` | **depot door** (a city block's depot): looks like path | yes |
| `c` | **municipal building door** (the council's hall, one in every town): looks like path | yes |
| `f` | farmland (fields of crops) | yes |

## Buildings

A building is a block of `#` with **exactly one door** in its wall. The door's letter says what kind of building it is: `s` for a storefront (a business), `h` for a home, `b` for a farm (its barn; a farm works the fields of its town), `w` for a warehouse (a distributor, which trucks food from the farms to the shops; every suburb has one or two, other towns none), `d` for a depot (a city block's depot, which takes in the trucks and supplies the shops nearby; a city has at least one, other towns none). For example, a small home with its door at the bottom:

```
.#####.
.#####.
.##h##.
...=...
```

Put a path (`=`) outside the door so people can reach it. Leave at least one tile between buildings: walls that touch count as one building.

Every town has exactly one **municipal building** (door `c`), the council's hall. It is drawn with white walls and a white roof with a thick gold outline. The council owns it, so nobody can buy, rent or run it as a business, and it doesn't count toward police officers or council seats. Hand-drawn towns place one by hand (see Tin Street and Crestview); generated towns get one from their plan (on the empty garden nearest the road in if there is one, otherwise on a field, otherwise in place of a home, so homes are kept where possible).

## Town types

Every town file says what `type` of town it is, and the tests check that its map fits:

| Type | Buildings | Farmland (`f`) |
|---|---|---|
| `rural` | 1 to 9 | at least 25% of the town, with fields on every side of its buildings (north, south, east and west), and 1 to 3 farms |
| `suburban` | 10 to 89 | some, but under 25% of the town (small homesteads), and 1 or 2 farms |
| `urban` | 90 or more | none, and no farms |

The type also gives the town a starting **profile** (how many people share a home, their savings, shop prices, how many shops start with a worker, empty storefronts, starting gangs). The defaults for each type are in `src/world/townTypes.ts` (`DEFAULT_PROFILES`). A town file only lists what's different about it, for example Tin Street is poorer than most farm towns and starts with a gang:

```ts
type: 'rural',
profile: townProfile('rural', { savings: [0, 60], startingGangs: 1 }),
```

## Generated towns and building templates

Besides the towns drawn by hand, the game can build towns by itself: `src/world/townBuilder.ts` lays out a town of any type from a seed number (the same seed always gives the same town). Every generated town has a main avenue coming down from the road in, crossed by streets, with plots along them holding buildings, fields or gardens. How many streets and plots each type gets, how many are left empty (`emptyPlots`), and which buildings, is in `TOWN_PLANS` in the same file.

The buildings come from **`src/world/templates/buildingTemplates.ts`**, drawn in the same characters as a town: `#` for walls and one door letter (`h` home, `s` storefront) on the bottom row. You can change their shapes or add your own, then name a new one in a plan's `homes` or `shops` list. The builder turns buildings on the far side of a street upside down so their doors face the street.

**To see generated towns**, run `npm run towns`. It prints a farm town, a suburb and a city as map text, with their size, buildings and farmland. To pick: `TOWN_TYPE=urban TOWN_SEED=12 npm run towns` (in PowerShell: `$env:TOWN_TYPE='urban'; $env:TOWN_SEED=12; npm run towns`). `npm test` builds 60 towns of each type and checks every one follows all the rules below, so if a template change breaks something, you'll know.

## Rules the game checks

Run `npm test` after editing. It fails with a message saying what's wrong and where if:
- a town's rows aren't all the same length, or a character isn't in the table above;
- a building has no door, or more than one;
- a door isn't set in a wall;
- a town has fewer than **one storefront for every 4 buildings** (rounded down: 4 to 7 buildings need 1 storefront, 18 need 4);
- a town doesn't fit its type (too many or too few buildings, or the wrong amount of farmland; see *Town types*);
- a door can't be reached on foot from where the player starts;
- two towns or roads overlap in the world layout;
- the player's starting spot, an NPC or a wild creature ends up inside something solid.

Positions in error messages are (x, y) tiles, counting from 0 at the top left: of the town for town files, and of the whole world for world-map messages.

## Moving things

Positions inside a town are counted from that town's top-left corner, so wherever the board puts a town, everything in it comes along. Marta stands outside her shop (`src/npc/npcs.ts`, `inTown('tin-street', 27, 10)`), so move her too if you move her shop within Tin Street.

## Adding a town

Most towns are made by the town builder, so you don't need to draw them. To put a hand-drawn town of your own on the board:

1. Copy a town file (for example `crestview.ts`) to a new file in `src/world/towns/`, and give it a new `id` and `name`. Set its `type` (rural, suburban or urban) and draw it to fit (see *Town types*). Its `profile` starts from the type's defaults; list only what's different about this town. Police officers and council seats follow from the number of buildings.
2. Give it `gates`: a 2-tile gap of path in its tree border for each road out (north, south, east or west, at most one per side), the first being its main road (newcomers walk in there, and leavers walk out). A farm town has exactly one.
3. Put it on a square of the right type in `WORLD_BOARD` (`src/world/worldMap.ts`), next to towns its roads can lead to. Squares are `"column,row"`, counting from `"0,0"` at the top left; run `npm run board` to see them.
4. Run `npm test`: it checks the town follows the rules, its roads all lead somewhere, and you can walk to it.

## Things to know

- If the world's **size** changes (a town added or moved outward), an existing saved game switches to the new map, repairs any damage, and puts the player back at the start. Its money, creatures and the town's history are kept.
- If you want to undo your experiments, `git checkout src/world` puts the map files back the way they were in the last commit.
