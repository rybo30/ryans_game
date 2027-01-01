# Real America

A choice on the new-game screen (the user, 2026-12-31): start with real American pay, rent, savings and taxes, and see what happens. Built 2027-01-01. Every number is in `src/config/realAmerica.ts`; ordinary games aren't touched.

## A coin is $5

At that rate the ordinary game already matches America on the minimum wage ($7.25 an hour, 40 hours a week, is $41 for each day of the week: 8 coins) and roughly on food (about $15 a day, our estimate for eating in and out: 3 coins). So only what was wrong had to change, and prices in the story, creatures and gangs still make sense.

## What it changes

| | Ordinary game | Real America | Where it's from |
|---|---|---|---|
| Starting pay in the chain industries | 8 a day, everyone | 19 to 32 a day, by job (below) | Bureau of Labor Statistics, May 2025 medians |
| Police | 8 a day | 42 a day | BLS, $76,210 a year |
| Council staff | 8 a day | 28 a day | BLS, all jobs, $50,980 a year |
| Lowest legal pay | enough for food, rent and 2 coins over | 8 a day, and that's it | Federal minimum wage |
| Rent for a person | 4 a day | 6 a day | Half of a $1,900 two-bedroom ([Zumper](https://www.zumper.com/blog/rental-price-data-/), November 2026) |
| Savings outside Tin Street | 0 to 900, by town (owners up to 1,500) | 820 in the middle, 6,290 on average | [Federal Reserve](https://www.federalreserve.gov/publications/october-2026-changes-in-us-family-finances-from-2022-to-2025.htm), 2025: $8,200 and $62,900 a family, halved for two adults |
| Wealth tax | 75% above 1,000, monthly | None | There isn't one |
| Sales tax | 5% | 8% | [Tax Foundation](https://taxfoundation.org/data/all/state/2026-sales-tax-rates-midyear/), 7.53% |
| Interest on savings | 7% a year | 0.39% a year | [FDIC average, from NerdWallet](https://www.nerdwallet.com/article/banking/average-rates-for-deposit-accounts), December 2026 |
| Coffee, newspaper | 3 | 1 | Our estimate, about $5 |
| Share of savings spent on wants a day | 3% | about 0.3% | Worked out, so the average person spends what the average job pays |

**Pay by job:** farm hands 20 (and tree companies), truck drivers 32 (warehouses), construction 26 (builders, mines and joiners), shop staff 19 (shops, depots, clothing, furniture and luxury stores, newsstands), bar and cafe staff 19, barbers 21, sewing 20 (workshops), press operators 25 (presses, mills, factories, breweries, sawmills, roasters). Each business uses the closest job there was a figure for. Farm and barber pay were checked against the BLS's own pages ([farm](https://www.bls.gov/ooh/farming-fishing-and-forestry/agricultural-workers.htm), [barbers](https://www.bls.gov/ooh/personal-care-and-service/barbers-hairstylists-and-cosmetologists.htm)); the others come from sites that republish BLS figures, because the BLS blocks automatic downloads.

Each worker also handles more, so that they bring in the same multiple of their pay as in the ordinary game.

## What it leaves alone

- **Home prices.** A home costs about 30 days of its rent. In America it's closer to 3,400 days: $409,400 ([National Association of Realtors](https://www.nar.realtor/newsroom/existing-home-sales-decreased-6-2-percent-in-november), November 2026), or about 82,000 coins. It was tried for 60 days and ran, but no loan in the game is long enough for the player to buy one, and businesses' prices, which use the same setting, went wild (152 were bought in 60 days, against 0 to 17). To be decided with the user.
- **Income tax, health care, debt at the start.** Not in the game yet.
- **Vets, creature stores, pits, kennels, trainers and banks** still hire from the minimum wage up.
- **Tin Street** keeps its own savings: its people are poor in any country, and the story needs them to be.
- **The player's life savings** are still 150 coins ($750).

## They're starting numbers

Wages, prices and rents move with the market from day one. Measured over 180 days, two worlds of each, about 880 to 920 people:

| Day 181 | Ordinary | Real America |
|---|---|---|
| Out of work | 15, 13 | 12, 20 |
| Middle wage | 21, 19 | 18, 21 |
| Middle person's savings | 317, 329 | 3,167, 3,934 |
| Share of savings held by the richest 10% | 31%, 30% | 45%, 40% (from 72% on day 1) |
| Food price | 6, 6 (twice the start) | 5, 6 |
| Homeless | 10, 9 | 14, 18 |
| In gangs | 109, 101 | 108, 121 |

No money or health problems in any of them. Nothing longer has been run.

## How it works

`WorldState.economy` says which economy a world has (missing: the ordinary one), and saves keep it. `useEconomy` sets the economy sheet's numbers to match, when a world is made, when a game is loaded and at the start of every simulated day, and puts the ordinary ones back. So settings must be read from the sheet when they're used, never copied into a constant when a file loads.
