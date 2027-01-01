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

**Savings:** $8,200 a family in the middle and $62,900 on average ([Federal Reserve, 2025](https://www.federalreserve.gov/publications/october-2026-changes-in-us-family-finances-from-2022-to-2025.htm)), halved for each adult. Tin Street keeps its own, much lower. **Taxes:** 8% sales tax, and 75% of any cash over $250,000 every 30 days (see below). **Savings interest:** 0.39% a year.

## A closed loop of money (both versions)

The user's call, 2027-01-01, replacing banks that made money when they were short: the only new money is newborns'. Banks lend what they have and it comes back as loans are paid off. A town's nearest bank with enough lends; if none has enough, there's no loan.

In Real America everything there is to buy is worth about $169 million two months in, and people start with $26 million, so each of the nine banks starts with $25 million of its own ($225 million). They never lend out deposits, so savings can't multiply. The amount is fixed, so a world that grows a lot can outgrow it. Classic already had more money than everything in it is worth, so it got none.

## First businesses, gangs and shop rents (the user, 2027-01-01)

- **A first business** can be bought by somebody who owns none with 10% down, the rest going to its *seller* over ten years. They buy when it would leave them more than their job pays, and only from somebody with another business. It isn't for sale until it's paid off, and if it closes, the plan ends. Banks lending the price instead was tried and ran away: by year 2 they'd made $4.7 billion, because sellers' cash raised profits, and profits raised prices and loans.
- **Gangs** aim to pay members what jobs really pay, not the legal minimum, and don't ease off for being full. Their cut still stops at 59%, past which refusals cost more than it brings in.
- **Shop rents** rise 1% a day (to 200% at most) where every storefront is taken and somebody would open another, and fall where more than one in ten stands empty.

## Newborns, rent, building and the wealth tax (the user, 2027-01-01)

- **Newborns**, and young people coming of age, start with $2,000. (In Classic it's still an average share of all the money.)
- **Renters move for cheaper rent.** Each day 1 renter in 100 looks around, and goes if somewhere in their county is at least 20% cheaper with a room free. Rent follows crowding, so it falls where they leave and rises where they go. Politicians, council staff, home owners and the story's made-up people stay put.
- **Developers build a home once 75% of a town's beds are taken**, not 90%. Councils don't build homes.
- **The wealth tax** takes 75% of uninvested cash (wallet and bank) over a threshold, every 30 days. Businesses and buildings aren't taxed.

The threshold was picked from three one-year worlds with the same seed:

| After a year | No tax | Over $1,000,000 | Over $250,000 |
|---|---|---|---|
| Savings held by the richest 10% | 69% | 61% | 42% |
| Savings held by the richest 1% | 25% | 15% | 6% |
| Middle savings | 12,997 | 14,873 | 28,952 |
| People with under $250 | 13 | 10 | 0 |
| Tax collected | 0 | 3.0m | 25.0m |
| People who ever paid it | 0 | 5 | 72 |
| Middle wage | 293 | 250 | 270 |
| People who own a business | 121 | 124 | 119 |
| People living in a home they own | 70 | 60 | 82 |
| Homes | 370 | 378 | 375 |
| Rent level | 80% | 67% | 70% |
| Homeless | 27 | 24 | 23 |
| Buildings going up | 26 | 22 | 15 |

The year ends 6 days after a tax day, which flatters the tax: on day 293, 23 days after one, the richest 10% held 64%, 59% and 48%. The tax spreads cash, not ownership: businesses still end up in fewer hands. And newborns' money wasn't what pushed wages up in year 1: they pass 200 just the same, because loans put about 30 million of new money into people's hands.

## What it leaves alone

Income tax, health care and debt at the start aren't in the game. NPCs pay cash for businesses; only the player can borrow for one. A few jokes still mention old prices. A Real America game saved before 2027-01-01's second version has $5-a-coin amounts in it.

## How it works

`WorldState.economy` says which economy a world has, and saves keep it. `useEconomy` sets the sheet's numbers to match when a world is made, when a game is loaded, and at the start of every day. A file with coin amounts of its own hands them over with `tenTimes` or `inAmerica`. So settings must be read when they're used, never copied into a constant when a file loads.

## Five years of it (2027-01-01)

(From before the changes to newborns, rent, building and the wealth tax above.)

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

## Five years with the $250,000 cash tax (2027-01-01)

One world, the same seed as above, with the newborn, rent, building and wealth tax changes. No money or health problems. Compare with the first five-year run above, remembering that several things changed at once.

| End of year | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| People | 1,014 | 1,193 | 1,393 | 1,576 | 1,810 |
| Middle wage | 270 | 255 | 418 | 424 | 442 |
| Middle savings | 28,952 | 41,644 | 62,245 | 58,082 | 67,497 |
| Savings held by the richest 10% | 42% | 40% | 37% | 36% | 35% |
| Out of work | 32 | 43 | 27 | 26 | 23 |
| Homeless | 23 | 32 | 32 | 17 | 30 |
| Homes | 375 | 408 | 528 | 632 | 720 |
| People living in a home they own | 82 | 146 | 221 | 304 | 353 |
| Homes the vampires own | 71% | 60% | 52% | 43% | 39% |
| Average home's value | 169,990 | 206,390 | 223,130 | 207,733 | 208,711 |
| Businesses | 266 | 280 | 282 | 294 | 301 |
| People who own a business | 119 | 113 | 122 | 98 | 106 |
| Businesses the 10 biggest owners hold | 80 | 119 | 135 | 150 | 156 |
| People who own no business or building | 748 | 868 | 1,007 | 1,108 | 1,296 |
| Wealth tax collected that year | 25m | 37m | 84m | 137m | 148m |
| Gangs | 21 | 17 | 12 | 23 | 25 |
| Gang members | 74 | 83 | 86 | 102 | 89 |
| Protection money that year | 1.7m | 2.6m | 2.4m | 1.7m | 2.6m |
| ...as a share of business profits | 3.3% | 4.5% | 2.3% | 1.1% | 1.4% |

Cash spreads out and homes do too, but businesses don't: the ten biggest owners go from 30% of them to 52%. NPCs pay cash for a business, so only people with a lot put by can buy one.

## Three years of the closed loop (2027-01-01)

Two worlds, seeds 1 and 2, with everything above. Each cell is world 1 / world 2. In both, all the money less what newborns brought was the same to the dollar on the last day as on the first.

| End of year | 1 | 2 | 3 |
|---|---|---|---|
| People | 1,006 / 1,001 | 1,184 / 1,151 | 1,308 / 1,286 |
| Middle wage | 293 / 292 | 402 / 443 | 475 / 452 |
| Middle savings | 42,236 / 39,511 | 66,167 / 71,433 | 89,807 / 83,976 |
| Savings held by the richest 10% | 44% / 44% | 41% / 38% | 40% / 40% |
| ...counting buildings, businesses and debts | 85% / 83% | 81% / 80% | 86% / 82% |
| People with under $250 | 0 / 0 | 4 / 1 | 2 / 8 |
| Out of work | 23 / 12 | 28 / 18 | 27 / 31 |
| Homeless | 19 / 33 | 36 / 52 | 28 / 50 |
| Homes | 393 / 368 | 506 / 483 | 612 / 553 |
| People living in a home they own | 69 / 69 | 202 / 180 | 282 / 275 |
| Homes the vampires own | 69% / 71% | 48% / 51% | 38% / 37% |
| Businesses | 279 / 262 | 304 / 286 | 320 / 301 |
| People who own a business | 258 / 246 | 278 / 269 | 285 / 277 |
| Businesses the 10 biggest owners hold | 23 / 23 | 29 / 24 | 35 / 31 |
| Gang members | 94 / 87 | 104 / 109 | 143 / 128 |
| Protection money that year | 5.6m / 5.3m | 15.1m / 15.7m | 20.4m / 20.7m |
| Banks' own money left, of 225m | 174m / 180m | 112m / 125m | 60m / 82m |

To look at next:

- **Banks are running down.** At this pace they'd have nothing left to lend in the fourth or fifth year.
- **Every job pays the same** within a year: wages all rise to one going rate, so the differences between jobs are lost.
- **Nearly all the homeless are gang members with plenty of money**: the rule that finds people a room leaves them out.
- **Shop rents sit at their 200% limit** in nearly every town from year 2, with almost no shop standing empty.
- **Businesses change hands** about 1,500 times a year, more than four times each.
