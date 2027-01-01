# How to Play

A player's guide to the world: how to get around, how to make money, and how the businesses, gangs, police, councils and creatures all feed into each other.

> **About the numbers.** Every price, wage and percentage below comes from the game's economy sheet, `src/config/economy.ts`, as of 2026-12-10. The economy is still being tuned, so the exact numbers may change. The way the systems connect is much more stable than the numbers.

---

## 1. The big idea

You are **one more person** in a world that runs by itself. About 900 people live in a county of 25 towns: farm towns, suburbs and one big city of five boroughs (press **M** to see which one you're in). They work, get fired, open shops, go broke, join gangs, take bribes, buy each other's buildings and stand for election, whether you're watching or not.

Everyone, you included, follows the same rules:

- You need money to eat and to keep a roof over your head.
- Money only **moves between people**. Nobody prints coins for you. (There are two exceptions, both labelled: a few customers from outside the world, and money a council prints when its town's shops run out of food.)
- Anything an NPC can do, you can do too: work, threaten, run a gang, own businesses, be a landlord, stand for council, bribe a gang to rig a vote.

No mission tells you what to do. You pick a way to get rich, or a way to cause trouble, or both.

---

## 2. Getting started

### Your first day
You arrive in **Tin Street**, a small farming hamlet, with **no money and no job**. You get a room if one is free, or you sleep rough.

Talk to **Marta Quill**, who runs the corner shop. She found some eggs in the empty lot next door, and she'll give you one of the creatures that hatched. That creature is your **starter**: your protection, your muscle, and your first fighter.

### Time
- One world day passes every **2 minutes** of real time while the game is open. Night is the last part of each day.
- People pay their living costs, get paid, and settle their businesses at the end of each day.
- The world keeps going while you do other things, but it pauses while the game is closed.

### Things that happen around you
As you walk about, you'll come across people in the middle of something: a row outside a tavern, a catcher out of his depth, two gangs squaring up. A **blue arrow** points the way to one nearby (yellow arrows are the main story).

- Nothing pauses. Listen in, walk on by, or get close and press **Space** to **step in** and choose what to do.
- What you do counts: owners remember who helped them, and trouble raises your notoriety.
- Your creature's power (**Q**) ends any of them early. Everyone it catches limps away, and anything it wrecks is on you, as usual.
- Leave them alone and they sort it out themselves.

### Saving
The game saves itself in your browser. From the **Esc** menu you can export a backup file, import one, or start a new game. Clearing your browser's data for the site erases your save, so export a backup now and then. While you play, the game also keeps an automatic copy every 5 minutes (the newest 5), under **Load a saved game**. If a save ever can't be loaded, the game stops and asks what to do instead of starting over, and the save is kept.

---

## 3. Controls

| Key | What it does |
|---|---|
| Arrow keys / WASD | Walk |
| Space, E or Enter | Talk to the person (or the door) you're facing, and move the dialogue on |
| Up / Down | Move the highlight in a menu |
| **M** | World map (full screen). **F** on the map shows one family of businesses at a time. **G** shows the gangs: who controls each town and borough, how tightly, and where wars are. Hover a town to see its businesses, who runs them and what they make |
| **B** | Your businesses panel: what you own, your shares, loans, offers and daily cash flow |
| ↳ **S** | Sell a business, share or building |
| ↳ **R** | Run one of your businesses (price, wages, staff, advertising, bankruptcy) |
| ↳ **P** | Buy a building in the town you're in |
| ↳ **L** | Your buildings and their rents |
| ↳ **I** | Pay a media company to clean up your name |
| **C** | Creatures panel: your party, the vet, the creature store, breeders, kennel and the fighting pit |
| ↳ **V** | Send your whole party to the nearest vet, or Marta if none is open, from anywhere (costs more the farther away it is) |
| ↳ **1–6** | Buy from the creature store (foods, medicine, revives) |
| ↳ **S / P** | Sell a creature to / buy one from the breeder |
| ↳ **K** | The kennel (send creatures to board; **F** fetches them back; **N** next page) |
| ↳ **L** then a number | Make that creature your lead fighter |
| ↳ **F** | The town's fighting pit: **E** to fight (any day); on fight night, number keys to bet and **+ / -** to change your stake |
| **U** | Your items, including black-market goods |
| **Q** | Use a creature's power outside battle |
| **K** | The gangs: each one's boss, members, money, turf and mood. If you're in a gang, press **O** there for its politics, or to give orders if you're the boss |
| **G** | Your council campaign: stand in the next election of the town you're in, or bribe a gang to supervise the vote |
| **H** | Shout **"Assassin!"**, when there's one on the screen (see [Assassins](#assassins)) |
| **N** | The town news |
| **T** | Statistics for the town you're in, and for the whole county |
| **R** | Relationships: who hates you most and why, who likes you most, and which NPCs hate each other |
| **Esc** | Game menu (saves, backups, new game) |

---

## 4. Staying alive: your daily costs

Every day, everybody pays to live.

| Cost (current numbers) | Coins a day |
|---|---|
| A meal, at the town's shops | the food price: starts at 3, moves between 2 and 6 |
| Rent for your room | about 4 |
| Living rough (homeless) | no rent |
| Wages | 8 (the minimum) to 20, set by each business |

### Spending grows with what you have
Everyone in town buys their food, and then spends **3% of everything they have above 100 coins** (cash in hand plus bank deposits) at their town's shops each day (or the nearest town's, if theirs has no shop open). So people with nothing to spare spend only on what they need, and the rich spend the most. That money keeps the shops, and the farms, warehouses and depots behind them, hiring. It goes on food, jewellery, clothes, drinks, haircuts, furniture, newspapers and coffee. You only pay your own food: what else you buy is up to you.

**Newborns** arrive with **an average share of the county's money**, printed by the game, so the money supply grows with the population and wages hold up. The more people there are, the more are born.

If you run out of money, the town council pays a small **allowance** to the hungry (enough to eat, plus a little). You're never jailed and you never have to wait around: crime costs you money and reputation, not time.

### The wealth tax (important!)
Every **30 days**, the council takes **75% of your savings above 1,000 coins** (cash in hand plus bank deposits). Businesses, buildings and the money sitting in a business's till are **not** savings and are **not taxed**.

So piling up cash is a losing game. Rich players put their money to work in businesses, shares and buildings before tax day comes round.

### Banks
- You keep **300 coins** on hand; the rest goes into the nearest bank at the end of each day and comes back out when you need it.
- Deposits earn a tiny interest (about 0.02% a day).
- Banks are private businesses, but **they can't be bought**.

---

## 5. Making a living

### Honest work
Walk up to a business owner and choose **Ask for work**. An owner takes you on only if:
- there's room (about one worker per 12 floor tiles, at most 10),
- there's work to do and the business earns enough to pay another wage,
- it's been open at least a week, and the owner hasn't hired anyone too recently,
- your **notoriety** (your name for crime) is under **30**.

Wages are paid at the end of each day. **Quit my job** leaves it.

### Crime (the "Threaten" menu)
Walk up to anyone and choose **Threaten**:

| Target | Choice | What happens | Notoriety |
|---|---|---|---|
| Anyone without a business | (robbed) | You take every coin on them. Their bank account is safe | +15 |
| A business owner | **Extort for cash** | What a gang would ask: the business's recent takings plus a sliver of the owner's savings | +15 |
| | **Demand a job** | They take you on at today's wage | +10 |
| | **Demand a cut** | You become a silent partner with 25% of its profit, for free | +10 |
| | **Force a sale** | You buy it at **half** what they'd normally ask | +15 |

**Creatures decide threats.** If the target has a creature (or the business has a guard), it fights yours first, one on one.
- **You win:** they can't refuse. A cut or a forced sale always goes through.
- **You lose or back down:** **you pay them what you demanded.** The loser always pays.
- No creature to defend them: robbery and extortion always work. A demand for a cut or a forced sale may still be refused. The chance they give in starts small (about 15%), grows by about 20% for every earlier time you've leaned on them, and is lower for bold people (at most 90%).

After you squeeze someone for money, they have nothing more to give for **3 days**.

### The police
**The police only know what they see.** If an officer (navy uniform and cap) is close by with a clear view when you rob, extort, threaten or wreck, they come running. If nobody saw, nobody comes. The threat menu tells you when one is watching. You can:
- **Own up:** hand back the coins and pay a fine: **100 coins** for demanding a job or a cut, **200** for robbing or extorting, **300** for forcing a sale or for each business you wrecked. If you can't afford it, they take all you have. **+40 notoriety.** You keep a job, a cut or a business you forced out of someone.
- **Slip them some money:** 25% more than owning up. Bent officers take it and your name stays as it was. Honest ones don't.
- **Fight:** you face their creatures, or the police dog. Win and they leave you alone (**+20 notoriety**). Lose or back out, and you own up.

Nobody goes to jail. If your gang pays the officer, they saw nothing.

### Assassins
Gangs will kill people for money. Anyone can hire them, for anyone, **including you**.
- **Hiring one:** talk to a gang member and pick **I need somebody gone**. It costs **60 days' rent where the target lives** (about 120 to 200 coins), whoever they are, up front, one job at a time. The assassin goes the next day, when no police are looking. If it works, **everything the target had is yours**, less **10%** for the assassin. If they're caught or beaten, your money's gone, and they may say your name (**300-coin fine**, **+40 notoriety**, and an enemy for life).
- **In the street:** an assassin strolls up with their creature at their heel. If the target spots them first, it's a fair fight. If not, the target's creatures start with only **25-50% health**. No creatures means no fight. NPCs who lose are dead. You can step in and save somebody (**Space** when you're near the assassin, or **H** from anywhere they're on the screen).
- **When it's you:** people you've badly wronged may send one, from day 40. Listen to gossip: somebody always talks the day before. **Watch for a stranger walking a creature towards you, and press H as soon as you see them.** They can't surprise you then, so your creatures fight with the health they have. But you can't be sure who they've come for: if it was somebody else, **you fight in that person's place**. Lose that one and you live, but the assassin goes back to their target. They won't try anything while an officer can see them. Lose, and you die: whoever sent them gets everything except **100 coins and your Legendaries**, and you wake up in Tin Street, where **Marta has a new starter for you**. The story carries on from where you were, and every road you'd opened stays open. **Nobody remembers you, for good or bad:** every relationship you had goes back to neutral, your notoriety goes to 0, and anyone hunting you for revenge gives up. Afterwards (dead or alive) you're left alone for 10 days.
- **Being hired yourself:** ask a gang member **Got any work for me?** They pass on jobs from people who really hate somebody. You get **half the price now** and **10% of what the target had** afterwards. You've 5 days to find them (the top line reminds you who). Walk up to them, out of sight of any officer, and either do it or **warn them**: you give the money back, and make a friend and an enemy. The first offer comes in **Chapter 3**, from the Weir Wolves.
- **The dead have friends.** They turn on the killer, and the closest go looking. If it was you, one will walk up and ask **who paid you**: tell them (they'll go after whoever it was, who won't thank you), say nothing (you've made an enemy), or fight them about it (lose, and you tell them anyway). If you did the hiring, they may find your assassin, who may give them your name.
- **Don't short-change an assassin.** If the target was filthy rich (1,500 coins or more), a ruthless assassin may decide a tenth isn't enough, and come back two days later **for whoever hired them**, to get the rest. That can be you. Gossip warns you.
- **Killers are known for it.** Anyone who kills for money goes straight to **100 notoriety**. Yours wears off by **1 a day**, everyone else's by 1 every 10 days. A media campaign always helps, but only takes off about 10. Nobody hires them. Assassins who've saved enough start a gang of their own, or retire.
- **Gang bosses** who are about to lose a war may send an assassin after the other boss instead.

### Creature powers (Q)
Some creatures know a move that works outside battle (Baby Nuke, Tsunami, Earthquake and others). It **wrecks every business within its reach** (+10 notoriety):
- A wrecked business is shut, with empty shelves, until its owner pays a builder firm to repair it.
- Wrecked businesses sell **cheap**: half of what's left of their worth after the repairs and lost takings.
- Owners nearby panic and pay you to stop.

Wreck it, then buy it cheap. That's the trick politicians and gangs use too.

### Notoriety
- Crimes raise it; it can't go above 100.
- At **30 or more**, no shop owner will hire you.
- It fades by **5 a day**, but only while you're **not** in a gang.
- A **media company** will clean it up for a price (**I** in the businesses panel).

---

## 6. Owning businesses

### Ways to get one
1. **Buy it.** Walk up to the owner (or the business's door) and choose **Make an offer**: buy it outright, or buy a **25% share** (a quarter of each day's profit). Partners can hold at most 50% between them; the owner keeps the rest.
2. **Open one** in an empty building. Walk to the door and pick a kind. The list shows what it costs and what that kind of business makes a day across the county, best first.
   - An empty **storefront** takes a shop, luxury store, builder firm, vet, breeder, kennel, creature store, training company, fighting pit or media company.
   - An empty **farm, warehouse, depot, mine head or factory** takes that business.
   - **Chains are built from the bottom up.** A business that needs supplies can't open until the link below it is working (not wrecked, and not on a losing week):
     - a warehouse needs a farm in the county;
     - a depot needs a warehouse in the county;
     - a food shop needs a depot in its town or a warehouse in its county;
     - a factory needs a mine of its material in the county;
     - a luxury store needs a factory making its line;
     - a builder firm needs a brickworks.
   - NPCs follow the same rules. They also only open a business beside others of its kind when all of those made money over the last week. And when a vet, creature business, builder, media company or luxury store fails in a town, nobody opens that kind there again for **90 days**. Supply-chain businesses (farms, warehouses, depots, food shops, mines, factories) can reopen straight away, and the last one of its kind in an area is never closed automatically, so a chain isn't broken.
3. **Force a sale** with a threat (half price).
4. **Take a councillor's bargain** (see Elections).

### High-rises
When a town runs out of room, developers build **up**, adding floors on top of storefront buildings. A building with floors shows them on its sign (**Shop · 5F**). Odd floors (the ground floor too) each hold one storefront. Even floors each hold two homes.

Walk up to a high-rise's door and press **Space** to see every floor: what business is on each storefront floor and who runs it, and who lives in each home. Pick one:
- a **storefront** opens the usual menu: buy the business or a share, buy the storefront, or open a business in an empty one;
- a **home** shows who lives there and who owns it, and lets you buy it.

Every menu inside has **Back to the floors**. A tall building lists its floors a page at a time (**Higher floors** / **Lower floors**).

### Building (developing)
Stand on an **empty plot** in town (the prompt says **Build on this empty plot**) and press **Space**. Choose a **home** or a **storefront**: each shows what it costs and the rent it should bring, and warns you if the town has no call for one right now (it may stand empty; you can still build it). On a street someone else laid, you also pay them for the land.

Then choose **who builds it**: the county's builder firms, the soonest to finish first (your own firm too). If there's no firm yet, book the job and the first firm to open takes it on. You need the whole cost saved; you pay for each load of bricks as it goes in. When it's finished the building is yours, and its rent comes to you.

In a town with no room left to grow out, a storefront building's door menu offers **Build floors on top**. If it isn't yours, you pay its owner (or the council) for the air rights first. The new floors are yours.

You can own as many businesses as you like.

### Paying for it
- **Cash**, or a **bank loan** with **10%, 25% or 50% down**, paid back daily over **30, 60 or 90 days**.
- The bank charges **15% interest** on the amount borrowed, added once.
- The bank only lends if the business (or your share) **earns at least the daily payment**.
- The payment comes out of **your savings every day, whatever the business makes**.
- **Miss 7 payments in a row** and the bank takes the business (or the share) back.

### Running it (B → R)
You can set the **price** (70%, 85%, 100%, 125% or 150% of the usual price), set **wages** (8, 25, 30 or 40), **hire** and **let people go**, buy an **advertising campaign** (15 times the shop's base price for a week; it makes the shop 50% more appealing), or hand everything back to the manager. You can **close the business** whenever you like, and **declare bankruptcy** when it has had a losing week or is in debt your savings can't cover (see below).

### Selling (B → S)
- Sell to the best of **three bidders** from the county, whenever you like.
- NPCs also make **offers** for your businesses. Each one lasts **2 days**.
- Any loan on the business is paid off from the price first.
- Sales of businesses and buildings pay a **5% transfer tax** to the council.

### Closing and bankruptcy
- **A losing week:** 7 days in a row of earning nothing or losing money. (A fighting pit is judged on the week's total, since its takings jump around.) A new business gets **30 days** to find its feet first.
- **NPC businesses close on their own** after a losing week, whatever their owner is like. Yours don't: you choose.
- **Closing (any time):** the business closes at the end of the day. The till comes to you; if it's in debt, your savings pay it. Only debt your savings can't cover is written off, and that counts as bankruptcy.
- **Declaring bankruptcy:** allowed after a losing week, or when the till is in debt and your savings can't cover it. Your savings go to the creditors first; the rest of the debt is written off.
- After a bankruptcy you're **banned from opening a business for 60 days**.
- Banks and the Colosseum never close. You can sell them instead.

### What a business is worth
Buyers value a business on its **last week's average profit**, and they want it to pay itself back fast, because businesses fail. A business making 30 coins a day goes for roughly 800 to 1,000 coins. Owners ask **25% more** than their own value, and another 25% if they live above the shop. When many businesses in the county are losing money, everyone's prices drop.

---

## 7. Being a landlord

Every building starts out owned by its **town council**. Buy them from the businesses panel (**B → P**), for cash or on a loan, the same way as a business.

| Seller | Price |
|---|---|
| The council | **Half** the building's value (a bargain) |
| A bank that took it back | Its value |
| Anyone else | At least **10% over** its value |

- A building is worth **30 days of the rent** it brings in.
- Once it's yours, the rent of everyone living or trading there comes to you, your own business included.
- **Raise rents** on businesses in your buildings (**B → L**): 100%, 125%, 150%, 200% or 300% of the usual rent. Every rise makes the tenant like you less.
- **Don't own everything.** At **20%** of all businesses, people start to talk (listen to the gossip, and look at **B**). At **25%** they come for you, 2 days later: sign businesses away for a coin each until you own about 15%, or fight the mob. Lose and you keep about 10%. Win and they're back in 3 days, stronger. Selling up before they arrive calms everyone down.
- You pay the council a **utility fee**: 1 coin a day for each home, or 25% of the shop's rent for a building with a business in it.
- Miss 7 loan payments and the bank takes the building. The tenants stay on.
- Town rents rise when the town is crowded and its shops do well. They fall when people leave, shops struggle or gangs squeeze every shop (down 50% in a town where every shop is squeezed).

---

## 8. How the businesses fit together

Nothing in this economy stands alone. Each business is someone else's supplier or customer, so trouble in one place spreads.

```
FOOD        Farms ──► Warehouses ──► Depots ──► Food shops ──► everyone's meals (and, for now, their other spending)
LUXURY      Mines (gold, silver, gems) ──► Factories ──► Luxury stores ──► the comfortable and the rich
BUILDING    Stone quarries ──► Brickworks ──► Builder firms ──► repairs, new homes and shops, new streets
CREATURES   Wild creatures ──► Catchers ──► Breeders ──► owners ──► vets, creature stores, kennels, fighting pits
TRADE       Smugglers ──► Ports & railroads ──► Creature stores (black-market goods)
MONEY       Banks lend everyone's deposits ──► buyers of buildings and businesses
REPUTATION  Crime ──► notoriety ──► Media companies
```

### The food chain
Every coin spent at a food shop is shared up the chain. Each link takes its share and hires one worker for every so many meals it handles a day:

| Link | Share of each coin | One worker handles |
|---|---|---|
| **Farm** (in the county) | 40% | 10 meals a day |
| **Warehouse** (in the county) | 20% | 20 meals a day |
| **Depot** (in the town, or the county) | 15% | 25 meals a day |
| **Food shop** | 25% | 15 meals a day |

- The bottom of the chain takes the biggest share because it employs the most people: for every 1,000 meals a day, about 100 farm hands, 50 drivers, 40 depot hands and 67 shop staff.
- Nothing is stocked or trucked: a meal sold at a shop was grown, carried and carted by the links behind it. Shelves never run empty.
- If a link is missing near a shop (say, no depot in the county), the shop keeps that share.
- **Wages move.** A business short of workers raises its wage (if its takings can pay it); one with all the workers it needs lowers it while people are out of work. Wages stay between 8 and 20. When nobody is out of work, a business can hire a worker away from one paying less.
- **The food price moves** for the whole world: up when businesses can't find workers, down when people are out of work, between 2 and 6.
- Shops share their town's food money by how appealing they are (more staff, lower prices).

**Why it matters to you:** owning several links of a chain in one county means taking several shares of the same coin.

### Luxury
- **Mines** dig gold, silver and gems. **Factories** turn them into finished pieces. **Luxury stores** sell them at about 10 times the price of food.
- Only people with **more than 200 coins saved** buy luxuries, and the ambitious and bold spend far more of their savings on them.
- When every luxury store in a town is making a lot, a competitor opens. Owners then undercut each other, but never below cost plus 20%.

### Building
- **Builder firms** need bricks from a **brickworks**. They do the repairs on wrecked businesses (paid by the owner, load by load) and the new construction: developers put up homes and shops on empty plots and lay new streets when a town fills up.
- **No builder firm in the county means wrecked businesses stay shut** until someone opens one.

### Creatures
- **Catchers** (often people out of work) buy food at creature stores, catch wild creatures and sell them to **breeders**.
- Breeders sell to owners, who then need **vets** (healing), **creature stores** (food, medicine, revives), **kennels** (anything beyond the 6 you carry), **training companies** (slow, steady experience) and **fighting pits** (fight nights and betting).
- Shops buy **guard creatures** from breeders to protect themselves from gangs.

### Ports and railroads
- Smugglers bring black-market goods in through them and pay a fee per item.
- A hub's owner pays the staff from the fees and keeps the rest.

### The council in the middle
The council takes a slice of almost everything: **sales tax** on shop takings, **luxury tax** (10%), **betting tax** (5% of every stake), **transfer tax** (5% of building and business sales), **utility fees**, rent on the buildings it still owns, and the **wealth tax**. It spends it on **public jobs** (at minimum wage), **police salaries**, an **allowance for the hungry**, a **basic income** (half of whatever it holds above its reserve, paid out to the town), and, if voted in, **free creature healthcare**.

---

## 9. Investments and their risks

| Investment | How it makes money | Main risks |
|---|---|---|
| **Food shop** | Daily food sales to the whole town | Lots of competition, so profits are thin. **Gangs collect every 3 days.** Supply can dry up. Rent, wages and sales tax every day. Can be wrecked |
| **Luxury store** | High-priced goods to savers | Needs a working **mine → factory** line. Depends on people having savings over 200, and the wealth tax keeps savings down. 10% luxury tax on top of sales tax. Competitors open when you do well |
| **Media company** | Cleaning up notorious people's names | No suppliers, so very high margins, but **your customers are criminals**. Little crime means little business. Only buyers with the price saved |
| **Vet / creature store** | Healing; food, medicine and revives | No suppliers, but demand depends on how many people own creatures and how often they fight. Rent and staff every day |
| **Breeder** | Buys creatures and sells them for more | Must pay catchers in cash for every creature. Only sells up to level 10. Pens fill up when everyone already has what they want |
| **Training company** | A fee for each creature's session | Other people's creatures, never yours. Townspeople with savings send their strongest every 3 days |
| **Kennel** | A daily fee per boarded creature | Owners turn creatures out to the wild when they can't pay the board. Competes on price with nearby kennels |
| **Fighting pit** | Admission on weekly fight nights, plus a fixed **5% of the betting** | Earns one night a week but pays rent every day. The winner's prize comes out of the till, as far as it goes. Crowds depend on people's spare savings |
| **The Colosseum** | Tiered tickets (standing, seats, boxes) in the big city | Expensive to buy. Same rhythm as a pit, on a bigger scale |
| **Builder firm** | Repairs and new construction | Needs a **brickworks** in the county. Work comes in bursts (after wreckings, as towns grow) |
| **Farm / mine / factory / warehouse / depot** | The base of the supply chains | Open one in its own empty building, or buy one. Each needs the link below it working (farms and mines need nothing). Labour-hungry: wages are the main cost, and slow sales mean letting hands go |
| **A 25% share** | A quarter of each day's profit, with no work | Only sold in businesses that are making money. You have no control over how it's run |
| **A building** | Rent from everyone inside, every day | Tenants can go bust and leave it empty. Raising rents makes them dislike you. Utility fees every day. Foreclosure on missed loan payments |
| **Anything on a loan** | Leverage: own more with less down | **The payment is due daily whatever the business makes.** 15% interest. 7 missed payments and it's gone |
| **Cash in the bank** | Almost nothing | The **wealth tax takes 75% above 1,000** every 30 days |

**Rules of thumb**
- Check the B panel's cash flow often. A business on a loan that slips into losses drains your savings every day.
- A business in a gang's territory pays protection, or buys a guard, or gets robbed.
- Wrecked and troubled businesses are cheap. That's an opportunity if you can afford the repairs, and it's exactly what politicians wait for.
- Spread your money around: shares and buildings ride along with other people's work.

---

## 10. Gangs

### How gangs work
- People who go broke may weigh honest work against crime. **Workers on low wages compare their pay with a gang member's share**, and the ruthless and bold jump sooner.
- **No gang in town? Someone may start one.** If a town's businesses do well and nobody is squeezing them, a tempted worker reckons up what a crew could make and talks round like-minded workers. So most towns end up with a gang, and richer towns with bigger ones.
- **Members quit too.** If the gang's share is worse than honest pay, the honest and timid leave first.
- A gang needs **3 founders** and holds at most **25 members**.
- **Members live free** in the gang's house, and the gang **shares its takings equally** among them each day, beyond a 100-coin reserve, once the boss has taken their cut.
- **The boss decides how it runs.** Ambitious bosses squeeze shops harder, ruthless ones punish more refusals, and it takes nerve to skim up to 25% off the top. A new boss can change everything. Press **K** to see who runs what.
- **Smugglers pay for protection.** Police search about 3 runs in 10: an honest officer takes the goods and hands out a 45-coin fine. Gangs hijack runs nobody protects. So most smugglers give a gang **15, 25 or 35%** of what they sell (heavier-squeezing bosses charge more), and the gang pays the officer 10 coins to find nothing. If you're the boss, your squeeze sets the price, and **K** shows who's paying.
- Each member can handle **2 shops**. A gang only takes on a recruit if the extra shops would pay their way.
- A gang goes after **the most profitable shop in its own town that no other gang is squeezing yet**.

### Collections (protection money)
Every **3 days**, two members walk to each shop the gang squeezes. You can watch it happen in speech bubbles on the street.
- The demand is the gang's **cut of what that one business earned** since the last visit (it starts at 10%, and rises to about 60% at most while the members earn too little), counting only the days it made money. A business that earned nothing pays nothing, and the gang comes back next round.
- Gangs squeeze an owner **at most once a day**, however many businesses they own, and leave them alone on a day you've already threatened them.
- An owner weighs the demand against what the business earns, and may still refuse.
- **Refuse**, and the gang steals half the stock. Refuse twice in a row, and it steals all of it. Refuse a third time, and it **wrecks the building**.
- **Guards:** if the shop has a guard creature on its feet, the collectors' strongest beast fights it first. The guard wins, and the gang pays the owner the demand. The gang wins, and it **steals the guard** and the owner must pay.

### The police in the middle
- Once a gang starts on a shop, the local officer offers the owner **protection** (40 coins a collection).
- The gang can **bribe the officer** 25% more than the owner pays. A bribed officer pockets the owner's money and lets the gang in anyway. Owners lose trust in an officer who betrays them.
- When a gang robs or wrecks a shop, the police only know if **an officer was close enough to see it** (roughly 4 times in 10; more on an officer's own beat). A perfectly honest officer who sees it arrests one of them **90% of the time**, a bent one far less, and a bribed one looks away. The arrested pay a **45-coin fine** and gain **40 notoriety**.
- Every crime adds **5 notoriety** to every member who could have taken part.

### Leaders, loyalty and death
- The leader is the member with the highest score: **creature strength + savings (a point per 100 coins) + 10 points per business owned**.
- While the gang grows in money and members, they love the leader. When it shrinks, their mood sours, and at the bottom **they kill the leader** and elect another.
- A member who hasn't brought money in for **30 days** is thrown out, and loses the free bed.
- A gang with nobody providing **falls apart**: the members split the kitty and go back to ordinary life.
- **Fronts:** a gang member who buys a business stays in the gang, and their own gang never squeezes it.

### You and gangs
- **Mob up** with someone to: **join** their gang (if you're in none), **recruit** them into yours, or **found** a new gang together and name it.
- You **can't** mob up while you own a business or hold a council seat. Officers, councillors and business owners won't join you either: they have too much to lose. Only the hard or the desperate say yes.
- **Be the boss.** Found a gang and you lead it. Join one and you can win its vote or stage a coup (below). A boss sets how hard the gang squeezes, what happens to owners who refuse, and their own cut.
- **Win the vote.** Each gang votes for its boss every **50 days**, and the same night if it loses one. Press **K**, then **O**, and stand. Members vote for who they like, who's strong, and a boss who has made them money, so creatures, savings and friends all help. You can also **lean on** members: the nervous vote as they're told, the fearless laugh and vote against you, and all of them like you less.
- **Or stage a coup.** The menu shows who'd stand with you and who'd stand with the boss. You battle the boss's best creature, plus those of any loyal members your own backers can't keep busy. **Win** and the gang is yours. **Lose** and they take every coin you're carrying and throw you out, so put your money in the bank first.
- **Cherry-Leaves and Zoom-Dust.** Gangs make these for nothing and sell them every evening wherever they have turf: Cherry-Leaves to people with hardly any ambition, Zoom-Dust to people with far too much nerve. A customer pays **1 coin a day**, up to **25** if they're rich, and never their food money. The coins go into the gang's kitty, and **K** shows last night's sales. Talk to a customer and you'll know.
- **Gang wars.** From day 60, a gang that's short of money may go after a richer one nearby, if the prize is worth it. You get **4 days' warning**. Then they fight every night, and each night wrecks businesses in the town. The first to win 3 nights wins. Politicians and rich locals buy the ruins cheap.
  - **The loser is finished.** Their boss is killed, their shops and smugglers change hands, and the other members are forced to join the winners and give up all their money (half to the winning boss, half to the crew). If you were the losing boss, you're robbed of what you're carrying and thrown out.
  - **Alliances.** Gangs from nearby towns join in for 25% of the turf. A side that's losing can offer 40%.
  - **If you're a boss** (**K**, then **O**, then War): start a war, ask for help, join somebody else's, or pay an attacker to go away before it starts.
  - **If you're in a gang at war,** go to the town and fight once a day. Win, and your side is stronger that night.
  - **If you own a business in the way,** you can pay to be left alone, go there and fight them off, or sell up (**B**, then **S**).
- **Then keep the job.** Members turn on a boss when the gang shrinks or earns less, and hate a big skim. You can be voted out (you stay in the gang) or overthrown (robbed and thrown out). NPC bosses aren't let off so lightly.
- In a gang, **half of whatever you take goes into the gang's kitty**, and that counts as providing.
- Joining costs **20 notoriety**, and notoriety **doesn't fade** while you're a member.
- You're never killed for slacking, but after 30 days without providing you're thrown out.
- Gang members sell **black-market goods**. Ask "What have you got?" and the money goes into the gang's bank.

---

## 11. Elections and politics

### The calendar
- Every town has a **municipal building**, owned by the council. Nobody can buy it.
- Each town votes **every 50 days**, staggered so only one or two towns vote on any day. Election days appear in the news.
- Anyone **in town on election day** votes there.
- A town gets **one council seat for every 12 buildings** (at least one). The top vote-getter becomes **mayor**, and **the mayor's platform becomes the town's policy**.

### What councils decide
| Policy | Range |
|---|---|
| Sales tax | 1% to 10% |
| Basic income | 0 to 20 coins a day |
| Free creature healthcare | Yes or no (the council pays a vet, or opens a clinic in a town with no vet) |

### Who stands, and how people vote
- Candidates' platforms come from their personalities: **ambitious** people want low tax, **ruthless** people want no basic income, **bold** people want free healthcare.
- When the town's treasury is short, **every** candidate campaigns on higher tax and no free healthcare.
- Voters back the candidate whose platform is **closest to their own**. Ties go to the candidate who looks better off (more savings).
- **Love and hate count**: voters see a candidate they love as a bit closer, and one they hate as a bit further away.
- Ordinary people stand now and then (more often if ambitious or poor). **Gang members and police are twice as likely to stand**: winning is a way out, and it takes them out of their gang or the force.

### Buying a seat
- A candidate can **bribe a gang to "supervise" the vote**. The gang backs its **highest bidder**.
- If rival gangs are each bribed, **they fight**, and the stronger gang supervises.
- Each supervising member **fights one voter**. A voter who loses votes for the briber. The bribe goes to the gang.
- Unless they **read about it in the paper**: the more papers the town's newsstands sell, the more beaten voters vote as they please anyway. A newsstand owned by a gang member, or by the candidate who paid the bribe, doesn't print a word of it. So owning the newsstand is one way to keep a bought election quiet.
- NPCs who are ruthless enough and have 100+ coins saved bid a share of their savings (bigger the more ruthless they are).

### Why a seat is worth buying
A councillor gets **bargains**: when a gang robs or wrecks a business in their town, its owner will sell to the councillor at **40% under its value**, for **7 days**. Councillors who are voted out lose this.

That's the loop the whole world runs on: **gangs bribe police → gangs wreck a shop → a politician buys it cheap → the politician pays gangs to rig the next vote.** Corrupt officers get **promoted** for the bribes they take (rank 1 after 5 bribes, rank 2 after 15), with a pay rise each time.

### You in elections (G)
- **Stand in any town's next vote:** open the menu while you're in that town. You don't have to live there.
- **Plan one bribe** (25 to 1,000 coins) to a gang with members in the town you're standing in.
- Your plan is used at that town's next election and then cleared, so plan again for each one.
- **One seat at a time:** if you win a second seat, the menu asks which to keep, and you give up the other (if you were mayor there, the next councillor takes over).
- As a councillor, choose **Distressed businesses** at the top of this menu to see and buy your open **bargains**. The first time, it explains how they work. A new bargain is also announced when the day begins.

### Police staffing
Each town wants one officer for every **20 residents**. Short towns take on volunteers from their jobless and working people. Officers are paid by the council (the minimum wage at rank 0, plus 4 coins for each rank), only as far as the treasury goes.

---

## 12. Relationships: love and hate

People remember how you treat them, and **it never fades**. Each person's feeling toward you shows on a **0–10 Love Scale**. Press **R** to see the 10 people who hate you most and why, the 5 who like you most, and the NPCs who hate each other (the town you're in comes first). Anyone in **red** hates you enough, and has the money and the nerve, to send an assassin. It never says whether they have.

| What happened | Effect |
|---|---|
| Robbed | −30 |
| Forced to sell / business wrecked | −25 |
| Extorted | −20 |
| Fired | −20 |
| Demanded a job or a cut | −15 |
| Rent raised | −15 |
| Pay cut | −10 |
| Paid a fair wage (at least the living cost) | +1 a day |

**What it changes**
- **Prices in your shops:** townsfolk who love you pay up to **25% less**, and ones who hate you pay up to **25% more**.
- **Deals:** a seller's price moves up to 25% either way depending on how they feel about the buyer. Love helps a deal go through; hate never stops a deal, it just makes it dearer.
- **Votes:** see Elections above.

---

## 13. Creatures

### The basics
- **50 species** across four elements: **fire, water, earth and air**.
- **Water beats fire, fire beats earth, earth beats water** (half as much damage again one way, a quarter less the other). Air has no strengths or weaknesses, but attacks against it miss more often.
- **Levels run from 1 to 99.** The winner of a fight gains 30% of the damage it dealt as experience. Going from level L to L+1 takes L experience. Each level adds 1 health and 1 attack.

### Catching
- Wild creatures roam the grass and the **creature reserves**: the **Volcano** (fire), **Blue Lagoon** (water), **Abandoned Mine** (earth), **Skyreach Cliffs** (air), and the **Great Forest Reserve**, which has every kind. **Creature businesses:** walk up to a vet, creature store, breeder, kennel or fighting pit and press Space: its service is the first choice (heal, shop, buy or sell a creature, board or fetch creatures, or enter the pit). The same pages are in the creatures panel (C). Reserve creatures run from level 5 to 20. A giant level 75 **Sharky** guards the Blue Lagoon's far side, the way out to Stonegate: you can fight it, and food wins it over, but only 1 time in 100. **Police roadblocks** open the map one town at a time: you can't leave Tin Street until Chapter 1 ends, Crestview until Chapter 2 ends, or go past Millwick until Chapter 4 ends (a council seat in one of the three towns and 3 businesses or buildings owned). From Chapter 3 you can move freely between Tin Street, Crestview and Millwick. Creatures' powers can't break the trees round a town until the map opens. Then every roadblock comes down, the giant Sharky wanders off, and the whole map is open. Catching the Sharky clears the Lagoon, but not the roadblocks.
- In battle, **offer food**. The more hurt a creature is, the likelier it eats and joins you. **Food of its own element doubles the chance**; free scraps work at half the chance. **A stronger creature scares a weaker one into eating:** the further yours outlevels it, the better the chance, and at three times its level it always eats, unhurt. (Legendaries aren't scared of anyone.)

### Keeping them
- You carry **6**. The rest board at a **kennel** for a daily fee (manage it from anywhere with **C → K**). A creature caught with a full party goes straight to the kennel.
- **Vet:** 2 coins heals your whole party. From the creatures panel (C, then V) you can send them to the nearest open vet from anywhere: in your own town it's 2 coins, and 2 more for each town away (next town over: 4 coins; 3 towns away: 8 coins). If no vet is open anywhere, **Marta** heals them instead, for the same price counted from her town; she's always there. If every creature you have is knocked out, the game reminds you.
- **Creature store:** element foods (1 coin), **medicine** (3, fully heals your most hurt creature, anywhere), **revive** (5, brings a knocked-out creature back at half health).
- Creatures heal 10% of their health a day on their own.

### Buying and selling
- **Breeders** sell creatures up to level 10 and buy any creature at 90% of its list price. Prices climb as a breeder's pens empty.
- List prices by level: 1–4: 20 · 5–9: 50 · 10–19: 250 · 20s: 1,000 · 30s: 2,700 · 40s: 7,200 · 50s: 19,000 · 60s: 52,000 · 70s: 140,000 · 80s: 370,000 · 90+: 1,000,000.

### Fighting pits
- **You can fight at a pit any day:** walk up to its door (or talk to its owner) and pick **Enter the pit**, then **E**. **Your whole team fights**, every creature you carry that's on its feet, led by your lead creature, and so does your opponent's: a local creature owner whose team is of similar strength, or, when nobody is about, a team of the owner's own **house fighters** matched to yours. You can switch creatures and use medicine; giving up means backing down and paying. Pit bouts are fought in an arena in front of a crowd. The bouts on fight night's card are whole-team fights too.
- Each pit also holds a **weekly fight night** for the NPCs' card of bouts, and that's when you can bet (open its page with **C → F**). Tonight's card is set the night before.
- **Bet** on any bout: at least 10 coins, at most 75% of your savings. Winners split the pool after the pit's 5% cut.
- **Fight** with your strongest standing creature for a **10-coin entry fee**. The winner takes both fees.
- The **Colosseum** in the big city holds the biggest fight nights: 300 standing, 150 seats and 50 boxes, at 1×, 2× and 5× the admission. Top fighters climb a hidden ladder to get there.

### Black-market goods
Gang members sell illegal creature goods smuggled in through the ports and railroads. Right now you can use two of them from the **U** panel:
- **Nuclear Material** (250): teaches **Baby Nuke**, even to a creature that isn't a fire type.
- **Easy Street** (10): teaches a battle move of your choice, but the creature **loses half its health**.

If the creature already knows a full set of moves, it forgets one of your choosing. The other goods (Glow Serum, Rambo Rage Cookie, Poppy's Secret Juice and more) are bought and sold by NPCs, but their effects on creatures aren't in the game yet.

---

## 14. Strategy tips

- **Early game:** get a job or extort a small shop, buy creature food, and catch a second creature. A strong party makes every threat a sure thing.
- **Never let a business on a loan slip into the red.** The bank takes its payment from your savings every day.
- **Beat the wealth tax:** keep your savings under about 1,000 coins by investing in businesses, shares and buildings before each 30-day tax day.
- **Buy wrecked.** Wreck it with a creature power (or wait for a gang to), then buy it for a fraction of its worth. Make sure a builder firm exists in the county to repair it.
- **Council buildings are half price.** Buy them and collect rent.
- **Watch your notoriety.** Above 30 nobody will hire you. Get out of the gang, wait for it to fade, or pay a media company.
- **Be loved where you trade.** Townsfolk who love you get discounts, and people who hate you pay more. Fair wages build love slowly; robbing locals destroys it.
- **Politics pays.** A council seat turns every gang wrecking in your town into a 40%-off sale for you. A well-placed bribe to the strongest gang can buy that seat.
- **Read the news (N) and the stats (T).** They show which towns are booming, which are broke, who's been wrecked and when the next election is.

---

## 15. Still being built

These are planned or half-built, so don't count on them yet:
- The **Federal election**, the County President and the Federal council (the calendar exists; nothing happens on the day yet).
- A full **politician career** path.
- Learning new moves as creatures level up, and special moves sold at creature stores.
- The effects of most black-market goods, and the chance a creature dies from one.
- Births and deaths with inheritance, more counties, and trucks drawn on the map.
- The story. The Tin Street tutorial will be rewritten once the story is set.
