# Black market: questions and data (2026-12-08)

Fill in the tables and answer the questions. Anything left blank, I'll decide myself and note it here.

## Who sells it (the user, 2026-12-31; built)

Gangs run the black market. Creature stores sell only ordinary goods.

* **A supply chain with two links**, like the honest industries: smugglers bring goods in and sell them to gangs at 70% of the price, and gangs sell them to people at the full price, keeping 30%. (`BLACK_MARKET_RULES` in `simulation/blackMarket.ts`.)
* **Every gang has a stash** that any member not in the cells can sell from, to the player too ("What have you got?"). When it runs low on an item the gang buys more, if its kitty can pay. What it keeps grows with the towns it works. Goods it hijacks go in the stash for nothing.
* **Territory.** People buy only from a gang working their town. Where two do, the one with more businesses paying it there gets more of the customers. Towns differ a lot in how much they buy, so some are worth far more.
* **Wars over customers.** A gang doing well will still attack one that sells much more than it does. The winner takes the stash. **No gang in a town means no black market there.**
* The gang page (G) shows each gang's stash, about what it sells a day, and its best town.
* **Idea for later, not built:** a Smuggling Cartel storyline, now that smugglers supply every gang.

## How it works (agreed 2026-12-08)

* **Imports are free to bring in.** Smugglers (people on the allowance) pay the port or railroad **1 coin per item** they bring in. They can bring in as many as they want.
* **Smugglers sell each item for 10–250 coins**, depending on the item (set per item below).
* **Buyers:** the richer and more reckless someone is, the more they buy. Only people with the money can buy.
* **Creatures:** a black-market item can level a creature up, boost its attack stats, or teach it a special move. Each item has a **33% chance of permanent death** for that creature. Creatures can also have a **weakness**: a low-level move that instantly knocks them out, even at level 100.

## Item list

One row per item. "Buyers" are the traits that make someone buy it (see the trait list below).

|Item|Sale price (10–250)|Who buys (traits)|Creature effect (level-up / stat / move)|Weakness it gives (move name, or "none")|
|-|-|-|-|-|
|Glow Serum|80|high recklessness, high ambition|+0 levels, + 5 Health|Crumble Strike (kills under level 10)|
|Poppy's Secret Juice<br />|150|High ambition|+1 Level (increase all other stats as usual with level increase)|Reduces health by 50%.|
|Rambo Rage Cookie|250|High Ambition|+10 attack|Forgets 1 move|
|Assorted Pills and Powders|100|High Recklessness|Your creature can take 2 turns in a row for the next battle|Needs vet treatment before next battle even if it wins. |
|Burning Bush|35|High Nerve|Your creature cannot miss its  attack moves|Cannot fight next battle|
|Nuclear Material|250|Anyone|Your creature learns the move "Baby Nuke" even if not a fire type|Your creature must unlearn 1 move to make room for "Baby Nuke"|
|Grippy Socks|125|Low Nerve|Your creature is super effective in their next fight regardless of the opponent|Their opponent cannot miss any attacks they try during battle|
|Easy Street|10|Anyone|Learn 1 new move of choice (besides "Baby Nuke" and other moves that can be used outside of battle) |Lose 50% of health|
|Buss it Dern|200|Anyone|+5 Attack, +1 Level, -3 Health|Becomes weak to any Earth type creatures permanently|

## Questions for you

1. **Item list:** do you want a starter list of about 10 items? I'd suggest 8–12 so there's variety without a huge spreadsheet. Want me to invent them, or do you have them?

   1. I would like to start with the black market goods above, and for the non-black market goods we should create a list for those as well. I know we have revives and medicine but maybe we need better stuff. 
2. **Price split:** should cheap items (10–50) be the most common, and the 200–250 items rare? Or should prices just follow the item?

   1. I think the prices above are fair. Let me know if we should change any. 
3. **Buyer traits:** the game has three traits: **ambition** (wanting more than getting by), **ruthlessness** (willingness to hurt, cheat or betray) and **nerve** (willingness to take risks). You said "ambition and recklessness". Should recklessness be **nerve**? Or should buyers need a mix, like high ambition *and* high nerve?

   1. I think sometimes it's just 1 trait, sometimes a mix, and other times it's just anyone. 
4. **Smuggling fee:** the 1 coin per item goes to the port or railroad owner, as with export fees? Or to the town's council?

   1. I think the 1 coin fee should go to the port and railroad owners and they should use that to pay their employees. 
5. **Who can smuggle:** only people on the allowance (under the savings line)? And the exit point: 500 coins or 1000 coins saved? (Once someone saves past it, they stop smuggling for good.)

   1. I think someone can only smuggle if they are on allowance and can only smuggle up until they make 1000 coins saved. 
6. **Which hub takes imports:** the port, the railroad, or both?

   1. Both hubs should take imports
7. **Item stock:** does each item disappear when used on a creature, or can a creature use several? I'd suggest one item per creature per use.

   1. Yes each item disappears on a used creature. 1 item per creature per use. 
8. **Creature death rule:** is the 33% chance per item exactly that, or should it be lower for higher-level creatures?

   1. No please leave the 33% chance death across the board. We can change it later if needed.
9. **Weakness moves:** do you want a fixed list of weakness moves (e.g. "Crumble Strike", "Glass Jaw Rush"), or should I make them from items?

   1. We can create weakness moves a little later that's a great idea and might need it's own table above.
10. **Naming:** do you want funny names for the items (you said it's going to be funny)? Give me the vibe you want, and I'll propose names for you to approve.

    1. I think the names are funny as hell. 

## Trait reference

|Trait|Meaning in the game|
|-|-|
|ambition|Wanting more than just getting by|
|ruthlessness|Willingness to hurt, cheat or betray|
|nerve|Willingness to take risks|



