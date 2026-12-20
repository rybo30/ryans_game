# Chapter 2 dialogue: Rock Bottom

Ryan writes the lines here; Claude wires them into the game scene by scene.
In the game they live in `src/story/chapter2Lines.ts`: change a line there and it changes in the game.
The story beats are in `docs/STORYLINE.md` (Chapter 2).

## How to write a line

One line per bullet: **who speaks**, a colon, then what they say. Keep each line
short, about one speech bubble (roughly 90 letters at most). These words get
swapped for the real thing in the game:

- `{name}`: the player's name
- `{rival}`: the name the player gives the rival
- `{they}` `{them}` `{their}`: the rival's pronouns (the player picks the rival's gender)
- `{owner}`: the Crestview owner in the scene
- `{player-they}` `{player-them}` `{player-their}`: the player's own pronouns (players can be a man, a woman or non-binary, so don't write "he" or "guy" for the player)

A line marked **(must happen here)** is where something happens in the world
(money taken and so on). Keep a line there, but word it however you like.

For examples of the tone, see the Chapter 1 lines in `src/story/martaOpening.ts`
and `src/story/playerDownfall.ts` (look for `text:`).

---

## Scene 1: Knuckles Barr at the pit door (first visit)

The player walks up to Crestview's fighting pit for the first time. Knuckles
runs it and lives upstairs.

- Knuckles: Well... Well... Well...
- Knuckles: It's been a long time since anyone's seen you around here.
- Knuckles: You're looking to fight in the Pits?

## Scene 2: "Do you remember me?" (after the player's first pit win)

The rival walks up after the fight. The menu for naming the rival and picking
their gender and clothes opens after the first line, so that line can't use
`{rival}` or their pronouns yet.

Before the menu:
- Rival: Do you remember me?

After the menu (now `{rival}` works):
- Rival: Nice Fight! You might need some more practice before you're ready for the Colosseum. 
- Player: Thanks! I'm ready for anything and anyone.
- Rival: Yeah... We'll see...

## Scene 3: The betrayal

(Claude, 2026-12-19: the player's "he/him/guy" became the player's own pronouns, as agreed.)

The morning after the rival first meets the player, the rival turns up with
the Crestview owners the player threatened. The owners take all the coins in
the player's pocket and every business and building the player owns (the bank
stays safe). The player keeps every creature. This ends Chapter 2, so a last
line to send the player on their way would fit here.

- Rival: Is this the one who threatened you today?
- Owner: Yep, that's {player-them}!
- Rival: Hahaha, I thought you were smarter than this! 
- Rival: Take everything in {player-their} pockets. I'll make sure {player-they} can't go anywhere. **(pocket coins and businesses taken here)**
- Owner: You think you can just steal from us and get away with it?
- Rival: You're pathetic, not even a challenge.
- Owner: And don't come back! We have a residents' association! *(Claude's closing line, 2026-12-20)*
- Rival: The road east is that way, {name}. Millwick takes anybody. Even you. *(Claude's closing line)*

## Optional: owners being threatened in Crestview

Threatening a business already has lines everywhere in the game. If you want
special Crestview ones (these owners are rich and snooty), write them here.

- Owner: ...
