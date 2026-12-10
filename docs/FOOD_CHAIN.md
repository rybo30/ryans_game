# Food chain: the design (draft, 2026-12-09)

This is the plain-English design the food chain should follow. Numbers come from
src/config/economy.ts; where the design and the current config disagree, it's marked **CONFIRM**.

## The flow

1. **Farms make food from nothing.** A farm pulls food out of the ground every day for free.
   Its only cost is its hands' wages. Each farm hand makes a fixed amount of food a day.
2. **Warehouses (distributors) collect from every farm nearby** and pay the farm a fixed price
   per food. They then supply the food stores in their area and the depots in their city.
3. **Depots** take food from the warehouses and deliver it to any food store that needs it.
4. **Food stores** sell food to people. They pay their supplier (a depot, or a warehouse or
   farm if no depot is near) for what they receive.
5. **Money flows back the other way.** Each link pays its own workers (truck drivers, carters,
   farm hands) and its rent. What's left is the owner's profit. Nothing is held back for
   timing reasons.

## The rule that replaces timing

No link waits for another link to ask. Food moves to wherever it's needed the same day:
- A store takes what it needs from the nearest depot that has food.
- If the nearest depot is empty, it takes from the next nearest, then from a warehouse.
- A depot takes from warehouses in its city, and a warehouse takes from farms nearby.
- Anything not sold by the end of a day stays in the link that holds it. It isn't lost.

This removes the current "request, then wait a day, then deliver" queue. Depots don't need to
be ordered; they draw on what the warehouses hold, and stores draw on what the depots hold.

## Farm maths

- A farm hand makes **FARM_RULES.foodPerHandPerDay** food a day (currently 20).
- A farm sells food to a warehouse at **the farm price** (CONFIRM: 1 coin, per your example).
- A hand is paid at least minimum wage: **WORK_RULES.minimumWage** (agreed value: 8). At 1 coin a food, a hand
  must make at least `minimumWage / farm price` food a day to cover its wage.

| Wage used | Food a hand must make, at 1 coin each |
|---|---|
| 8 (agreed 2026-12-09) | 8 a day |

Decided: the minimum wage is **8 a day**. The rise to 18 was a response to a supply problem, not a wage problem, so the wage goes back to 8 once the supply chain works.
only just above break-even, so the farm would earn very little.

## Population and farms

- Your target: farms make at least **1 food per person per day**. With about 1000 people,
  that's 1000 food a day.
- Hands needed at 20 food each: 1000 ÷ 20 = **50 farm hands** in total.
- **CONFIRM:** each person eats 1 food a day. Currently a person's food costs 4 coins, but the
  number of food items a person eats isn't stated in the config yet.

## Who gets paid, and from what

| Link | Pays its workers from | Pays its supplier | Keeps as profit |
|---|---|---|---|
| Farm | Food sold to warehouses | Nothing (food is free) | What's left after hand wages |
| Warehouse | Food sold to depots and stores | Farm price per food | What's left after drivers, rent |
| Depot | Food sold to stores | Warehouse price per food | What's left after carters, rent |
| Food store | Sales to people | Depot (or warehouse/farm) price per food | What's left after rent, staff |

Every price is a percentage of the buyer's base price, set in one place in economy.ts.

## What changes in the code (not started)

1. Remove the request-and-wait queue (`requested` on depots, warehouses and farms).
2. Replace the per-day restock with one same-day pass: stores draw from depots, depots from
   warehouses, warehouses from farms, nearest first.
3. Pay each supplier at the moment food changes hands, with one function for the cost.
4. Keep the county food and the existing profit lines, but read them through the same cost
   function, so profit matches what was paid.
5. Remove the shop profit mismatch (cost of units sold versus units bought).

## Open questions

- Does each person eat exactly one food a day?
- Should the farm price stay at 1 coin, or follow the town's price like the other links?
