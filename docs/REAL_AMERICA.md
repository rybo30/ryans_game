# Real America

A choice on the new-game screen: modern American pay, rent, home prices, mortgages, savings and taxes. First built at $5 a coin (2026-12-31), then rebuilt on the user's own numbers (2027-01-01). Every number is in `src/config/realAmerica.ts`. Classic is a separate choice, with its own numbers.

## The user's numbers (a coin is $1)

| | Classic | Real America |
|---|---|---|
| Average pay a day | 8 to start, about 20 once it settles | 200 |
| Lowest legal pay | enough to live on | 120 |
| Food for a person | 3 | 25 |
| Rent | 4 a person | 75 a home, shared by the people it's built for |
| An average home | 30 days' rent | about 242,000 |
| Loans | 15% on top, 30 to 90 days; NPCs borrow the whole price | 10, 20 or 30 years; 5%, 10% or 20% down |
| Everything else | | ten times as much (coffee and newspapers are 5) |

**Pay by job** keeps each job's real distance from the average (Bureau of Labor Statistics medians, May 2025; some from sites that republish them): bar and cafe staff 135, shop staff and farm hands 140, sewing 145, barbers 150, bank tellers 170, factory workers 180, builders and miners 185, council staff 200, truck drivers 230, police 300, vets 510.

**Home prices are worked out from cash flow:** a year's rent, less 6.5% for empty days and 30% for upkeep, is a 7.4% return on the price ([single-family rentals, Q3 2026](https://www.credaily.com/briefs/single-family-rental-cap-rates-hit-7-4-as-rents-pick-up/)). Business buildings are valued the same way, and a storefront rents for 75.

**Mortgages** charge interest each day on what's still owed, so selling up early costs only the balance. Yearly rates: 7.21% for 30 years ([Freddie Mac, December 24, 2026](https://globenewswire.com/news-release/2026/12/24/3427322/0/en/mortgage-rates-average-7-21.html)); 6.3% for 10 and 6.8% for 20 are estimates. NPCs take 30 years, put down the most they can, and keep 30 payments by. Without a job they need a year of payments saved.

**Building** a home costs about 65% of its price. Developers pay 20% of the work and the bank lends the rest, which becomes the mortgage on the finished building.

**Spending:** people spend 95% of what's left of their pay after food and rent, and a small share of their savings. (In Classic it's a share of savings only.)

**Savings:** $8,200 a family in the middle and $62,900 on average ([Federal Reserve, 2025](https://www.federalreserve.gov/publications/october-2026-changes-in-us-family-finances-from-2022-to-2025.htm)), halved for each adult. Tin Street keeps its own, much lower. **Taxes:** 8% sales tax, no wealth tax. **Savings interest:** 0.39% a year.

## Banks never run out (both versions)

The user's call, 2027-01-01. When a loan would take a bank below its reserve, the bank makes the missing money there and then, as real banks do. It's counted in `WorldState.bankMoney` (part of `moneyPrinted`, so the money check still balances), and lent again as loans are paid back.

## What it leaves alone

Income tax, health care and debt at the start aren't in the game. NPCs pay cash for businesses; only the player can borrow for one. A few jokes still mention old prices. A Real America game saved before 2027-01-01's second version has $5-a-coin amounts in it.

## How it works

`WorldState.economy` says which economy a world has, and saves keep it. `useEconomy` sets the sheet's numbers to match when a world is made, when a game is loaded, and at the start of every day. A file with coin amounts of its own hands them over with `tenTimes` or `inAmerica`. So settings must be read when they're used, never copied into a constant when a file loads.

## Five years of it (2027-01-01)

One world of each, from the same seed, 1,825 days. No money or health problems in either. Each cell is Real America / Classic.

| End of year | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| People | 981 / 931 | 1,141 / 989 | 1,307 / 1,093 | 1,420 / 1,194 | 1,527 / 1,360 |
| Middle wage | 245 / 24 | 424 / 20 | 450 / 27 | 442 / 29 | 448 / 27 |
| Middle savings | 17,759 / 370 | 21,196 / 411 | 31,090 / 425 | 41,653 / 477 | 35,065 / 463 |
| Savings held by the richest 10% | 62% / 32% | 64% / 35% | 66% / 39% | 66% / 42% | 72% / 49% |
| Out of work | 36 / 21 | 28 / 11 | 37 / 15 | 37 / 17 | 42 / 20 |
| Homeless | 18 / 20 | 21 / 20 | 23 / 20 | 12 / 18 | 23 / 28 |
| Gang members | 91 / 111 | 126 / 113 | 112 / 105 | 110 / 123 | 121 / 135 |
| Food | 43.5 / 5.9 | 50 / 4.9 | 50 / 6 | 50 / 6 | 50 / 6 |
| Average home's value | 190,374 / 168 | 262,192 / 156 | 270,548 / 162 | 268,148 / 160 | 267,948 / 164 |
| Homes | 334 / 447 | 385 / 811 | 487 / 843 | 551 / 879 | 587 / 925 |
| People living in a home they own | 67 / 135 | 97 / 247 | 154 / 427 | 221 / 501 | 267 / 562 |
| Homes the vampires own | 75% / 66% | 65% / 43% | 60% / 38% | 49% / 32% | 45% / 28% |
| Building loans | 209 / 24 | 300 / 42 | 432 / 50 | 525 / 60 | 581 / 67 |
| Homes lost to the bank that year | 1 / 2 | 0 / 8 | 0 / 4 | 0 / 9 | 2 / 7 |
| Businesses | 288 / 376 | 307 / 531 | 319 / 535 | 322 / 579 | 325 / 630 |
| Business owners (by trade) | 93 / 210 | 84 / 252 | 66 / 255 | 48 / 275 | 49 / 285 |
| Opened / closed that year, America | 307 / 231 | 262 / 223 | 148 / 134 | 83 / 79 | 73 / 61 |
| Opened / closed that year, Classic | 274 / 112 | 278 / 115 | 104 / 85 | 133 / 81 | 146 / 86 |
| Money the banks have made so far | 1.5m / 608 | 8.5m / 608 | 14.0m / 608 | 30.0m / 608 | 37.7m / 608 |

What it shows:

- **Pay doubles.** It passes 200 in the first year and settles near 450, as Classic's goes from 8 to 27. Prices stop at twice where they started, the most they're allowed.
- **Newborns are why there's so much money.** Each is given an average share of everything, and the rich pull that average up: 64 million of the 102 million made in America went to them, and 38 million to loans.
- **Building dries up.** By year 2 a home costs more to build than it sells for, because building prices doubled and rents didn't. 11 buildings went up in year 5, with about 2.6 people to a home.
- **Businesses end up in few hands:** 178 owners become 49.
