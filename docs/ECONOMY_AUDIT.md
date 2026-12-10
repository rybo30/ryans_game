# Economy audit: fixed numbers outside the config

Generated 2026-12-09 by scanning the code for numbers (excluding 0, 1 and 100, and comments). Each row is one line of code with a fixed number in it. Nothing here has been moved yet. The goal is to decide, line by line, which numbers belong in `src/config/economy.ts`.

Lines: 411. Files: 57. Lines are in the order of the file. "Values" lists the numbers found on that line.

## src/creatures/pricing.ts (11 lines)

| Line | Values | Code |
|---|---|---|
| 12 | 90 | `[90, 1_000_000],` |
| 13 | 80 | `[80, 370_000],` |
| 14 | 70 | `[70, 140_000],` |
| 15 | 60 | `[60, 52_000],` |
| 16 | 50 | `[50, 19_000],` |
| 17 | 40 | `[40, 7_200],` |
| 18 | 30 | `[30, 2_700],` |
| 19 | 20 | `[20, 1_000],` |
| 20 | 10, 250 | `[10, 250],` |
| 21 | 5, 50 | `[5, 50],` |
| 22 | 20 | `[1, 20],` |

## src/npc/dailyLife.ts (16 lines)

| Line | Values | Code |
|---|---|---|
| 20 | 0.1 | `{ part: 'day', from: 0.1 },` |
| 21 | 0.7 | `{ part: 'evening', from: 0.7 },` |
| 22 | 0.85 | `{ part: 'night', from: 0.85 },` |
| 106 | 20, 40 | `if (!person.homeId) return wander(20, 40); // Sleeping rough: find a corner and stay there.` |
| 107 | 30 | `return { tile: buildingById(person.homeId).door, linger: 30, goInside: true };` |
| 109 | 3, 8 | `if (part === 'evening') return wander(3, 8);` |
| 117 | 8, 20, 3, 8 | `return shop ? near(shop, 8, 20) : wander(3, 8);` |
| 124 | 6, 14, 4, 10 | `return target ? near(target, 6, 14) : wander(4, 10);` |
| 129 | 0.5 | `const target = random() < 0.5 ? choose(beat, random) : undefined;` |
| 130 | 4, 8, 3, 6 | `return target ? near(target, 4, 8) : wander(3, 6);` |
| 135 | 0.6 | `const target = random() < 0.6 ? choose(owned, random) : (person.homeId ?? undefined);` |
| 136 | 6, 14, 4, 10 | `return target ? near(target, 6, 14) : wander(4, 10);` |
| 141 | 0.5 | `const target = random() < 0.5 ? choose(trade, random) : undefined;` |
| 142 | 4, 10, 6, 14 | `return target ? near(target, 4, 10) : wander(6, 14);` |
| 147 | 0.3 | `const shop = random() < 0.3 ? choose(shops, random) : undefined;` |
| 148 | 3, 6, 3, 8 | `return shop ? near(shop, 3, 6) : wander(3, 8);` |

## src/simulation/advertisingSimulation.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 68 | 2 | `if (townShops.length < 2) return false;` |

## src/simulation/bankruptcy.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 30 | 60 | `banDays: 60,` |

## src/simulation/blackMarket.ts (20 lines)

| Line | Values | Code |
|---|---|---|
| 16 | 2 | `importToHub: 2,` |
| 20 | 50 | `storeBuyPercent: 50,` |
| 22 | 3 | `storeStockTarget: 3,` |
| 24 | 0.05 | `smugglingChance: 0.05,` |
| 26 | 3 | `maxImport: 3,` |
| 28 | 0.5 | `buyChance: 0.5,` |
| 30 | 5 | `maxBuyerQuantity: 5,` |
| 32 | 1000 | `smugglerExitSavings: 1000,` |
| 34 | 33 | `creatureDeathPercent: 33,` |
| 36 | 0.7 | `highTrait: 0.7,` |
| 37 | 0.3 | `lowTrait: 0.3,` |
| 62 | 80 | `{ id: 'glow-serum', name: 'Glow Serum', price: 80, buyers: [HIGH('nerve'), HIGH('ambition')], effect: '+0 levels, +5 health', weakness: 'Crumble Strik` |
| 63 | 150 | `{ id: 'poppys-secret-juice', name: "Poppy's Secret Juice", price: 150, buyers: [HIGH('ambition')], effect: '+1 level (other stats rise as usual with a` |
| 64 | 250 | `{ id: 'rambo-rage-cookie', name: 'Rambo Rage Cookie', price: 250, buyers: [HIGH('ambition')], effect: '+10 attack', weakness: null },` |
| 66 | 35 | `{ id: 'burning-bush', name: 'Burning Bush', price: 35, buyers: [HIGH('nerve')], effect: 'Cannot miss its attack moves', weakness: 'Cannot fight the ne` |
| 67 | 250 | `{ id: 'nuclear-material', name: 'Nuclear Material', price: 250, buyers: [], effect: 'Learns Baby Nuke, even if not a fire type', weakness: 'Must unlea` |
| 68 | 125 | `{ id: 'grippy-socks', name: 'Grippy Socks', price: 125, buyers: [LOW('nerve')], effect: 'Super effective in its next fight, whatever the opponent', we` |
| 69 | 10 | `{ id: 'easy-street', name: 'Easy Street', price: 10, buyers: [], effect: 'Learns one move of choice (not one that works outside battle)', weakness: 'L` |
| 70 | 200 | `{ id: 'buss-it-dern', name: 'Buss it Dern', price: 200, buyers: [], effect: '+5 attack, +1 level, -3 health', weakness: 'Weak to every Earth creature,` |
| 222 | 4 | `const wanted = Math.max(1, Math.floor(b.bank / (item.price * 4)));` |

## src/simulation/breederSimulation.ts (8 lines)

| Line | Values | Code |
|---|---|---|
| 25 | 90 | `buysAtPercent: 90,` |
| 27 | 5 | `emptyPenPercent: 5,` |
| 29 | 10 | `maxLevelSold: 10,` |
| 31 | 9 | `pens: 9,` |
| 33 | 10 | `customersPerHand: 10,` |
| 35 | 2 | `maxStaff: 2,` |
| 37 | 7 | `daysBetweenChanges: 7,` |
| 39 | 15 | `idleToLetGo: 15,` |

## src/simulation/businessSimulation.ts (3 lines)

| Line | Values | Code |
|---|---|---|
| 23 | 8, 8 | `return TOWNS[townId]?.profile.basePrice ?? [8, 8];` |
| 29 | 2 | `return Math.floor((low + high) / 2);` |
| 68 | 2 | `const savings = Math.min(2, person.bank / cost);` |

## src/simulation/careerSimulation.ts (8 lines)

| Line | Values | Code |
|---|---|---|
| 43 | 0.3 | `const workChance = isHireable(person) ? 1 : 0.3;` |
| 45 | 3 | `'look-for-work': (1 + 3 * (1 - ruthlessness)) * workChance,` |
| 46 | 0.5, 3, 1.5 | `'turn-to-crime': 0.5 + 3 * ruthlessness + (person.homeless ? 1.5 : 0),` |
| 47 | 0.3, 1.5 | `'move-town': 0.3 + 1.5 * person.traits.nerve,` |
| 82 | 3 | `'keep-the-job': 1 + 3 * (1 - ruthlessness),` |
| 83 | 0.5, 2.5 | `'turn-to-crime': (0.5 + 2.5 * ruthlessness + nerve) * pull,` |
| 150 | 2 | `for (let n = 2; ; n++) if (!taken.includes('the Crew No. ${n}')) return 'the Crew No. ${n}';` |
| 155 | 9 | `return name.replace(/^the\s+/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-\|-$/g, '');` |

## src/simulation/catcherSimulation.ts (11 lines)

| Line | Values | Code |
|---|---|---|
| 36 | 2 | `tripsPerDay: 2,` |
| 38 | 40 | `catchPercentWithFood: 40,` |
| 40 | 20 | `catchPercentWithScraps: 20,` |
| 42 | 4 | `catchLevel: 4,` |
| 44 | 3 | `maxKept: 3,` |
| 46 | 4 | `maxPerTown: 4,` |
| 48 | 3 | `nearbyTowns: 3,` |
| 52 | 20 | `giveUpChancePercent: 20,` |
| 54 | 5 | `stuckGiveUpChancePercent: 5,` |
| 56 | 3 | `shortOfStockAtMost: 3,` |
| 69 | 0.3, 1.5 | `return 0.3 + 1.5 * nerve;` |

## src/simulation/clinicSimulation.ts (2 lines)

| Line | Values | Code |
|---|---|---|
| 25 | 8 | `basePrice: 8,` |
| 27 | 50 | `openingCash: 50,` |

## src/simulation/constructionSimulation.ts (9 lines)

| Line | Values | Code |
|---|---|---|
| 55 | 5 | `tilesPerLoad: 5,` |
| 59 | 25 | `marginPercent: 25,` |
| 61 | 10 | `maxBuilders: 10,` |
| 63 | 3 | `daysBetweenChanges: 3,` |
| 65 | 2 | `idleToLetGo: 2,` |
| 67 | 10 | `bookedUpDays: 10,` |
| 69 | 200 | `keepAfterBuilding: 200,` |
| 71 | 10 | `roadTilesPerLoad: 10,` |
| 73 | 50 | `landMarginPercent: 50,` |

## src/simulation/councilElections.ts (2 lines)

| Line | Values | Code |
|---|---|---|
| 117 | 2 | `const medianSavings = savings.length === 0 ? 0 : savings[Math.floor((savings.length - 1) / 2)];` |
| 219 | 16777619 | `for (const ch of townId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;` |

## src/simulation/councilSimulation.ts (7 lines)

| Line | Values | Code |
|---|---|---|
| 143 | 2 | `foodPerWorkerDay: 2,` |
| 145 | 60 | `maxFoodStock: 60,` |
| 147 | 6 | `unitsPerShopDay: 6,` |
| 157 | 30 | `onAboveEmptyPercent: 30,` |
| 159 | 10 | `offBelowEmptyPercent: 10,` |
| 163 | 30 | `maxPerMarketDay: 30,` |
| 258 | 2 | `const median = sorted.length === 0 ? 0 : sorted[Math.floor((sorted.length - 1) / 2)];` |

## src/simulation/creatureStoreSimulation.ts (4 lines)

| Line | Values | Code |
|---|---|---|
| 21 | 15 | `customersPerHand: 15,` |
| 23 | 2 | `maxStaff: 2,` |
| 25 | 7 | `daysBetweenChanges: 7,` |
| 27 | 20 | `idleToLetGo: 20,` |

## src/simulation/depotSimulation.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 56 | 2 | `return Math.ceil(DEPOT_RULES.store * depotBuyPrice(depot)) + 2 * dailyRent(depot);` |

## src/simulation/distributorSimulation.ts (2 lines)

| Line | Values | Code |
|---|---|---|
| 59 | 2 | `return Math.ceil(warehouseStore() * farmGatePrice(warehouse)) + 2 * dailyRent(warehouse);` |
| 88 | 2 | `length = 2 * (Math.abs(a.x - b.x) + Math.abs(a.y - b.y));` |

## src/simulation/electionDecisions.ts (7 lines)

| Line | Values | Code |
|---|---|---|
| 26 | 5 | `runPercent: 5,` |
| 28 | 1.5 | `poorRunFactor: 1.5,` |
| 30 | 2 | `wayOutRunFactor: 2,` |
| 32 | 0.4 | `bribeRuthlessness: 0.4,` |
| 36 | 0.1 | `bidShareBase: 0.1,` |
| 37 | 0.3 | `bidShareRuthless: 0.3,` |
| 45 | 0.5 | `return ((DECISION_RULES.runPercent / 100) * (0.5 + person.traits.ambition) * factors);` |

## src/simulation/elections.ts (3 lines)

| Line | Values | Code |
|---|---|---|
| 20 | 50 | `everyDays: 50,` |
| 22 | 25 | `federalCycleDay: 25,` |
| 24 | 12 | `buildingsPerSeat: 12,` |

## src/simulation/farmSimulation.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 37 | 2 | `idleToLetGo: 2,` |

## src/simulation/foodMarketSimulation.ts (13 lines)

| Line | Values | Code |
|---|---|---|
| 114 | 12 | `stock: 12,` |
| 115 | 4 | `cash: 4 * basePrice,` |
| 126 | 15, 7 | `return { ...createFoodMarket('marta-shop', 'marta', 15, 'tin-street/building-26-8'), rent: 7 };` |
| 210 | 2 | `return staffing * (market.basePrice / price) ** 2;` |
| 321 | 6 | `return { restock: 0, 'lower-price': 0, 'raise-price': 0, repair: canRepair ? 6 : 0, 'carry-on': 1 };` |
| 325 | 3 | `const canRestock = affordableRestock(market) >= 3;` |
| 328 | 0.7 | `const slow = !soldOut && sales.sold < expected * 0.7;` |
| 335 | 6 | `if (market.stock < expected * FOOD_MARKET_RULES.stockDays) restock = 6;` |
| 340 | 3 | `if (slow) lowerPrice += 3;` |
| 341 | 3 | `if (market.stock > sales.sold * 3) lowerPrice += 1; // Shelves full of things nobody buys.` |
| 346 | 3 | `if (soldOut) raisePrice += 3;` |
| 347 | 3 | `if (broke && market.stock > 0) raisePrice += 3; // Squeeze more out of what's left.` |
| 350 | 0.5, 2 | `const carryOn = market.stock < expected && canRestock ? 0.5 : 2; // Empty shelves need dealing with.` |

## src/simulation/gangLeaders.ts (2 lines)

| Line | Values | Code |
|---|---|---|
| 21 | 10 | `businessPoints: 10,` |
| 23 | 10 | `moodLimit: 10,` |

## src/simulation/gangSimulation.ts (8 lines)

| Line | Values | Code |
|---|---|---|
| 106 | 0.2 | `const picked = pickWeighted(left.map((id) => ({ item: id, weight: 0.2 + people[id].traits.nerve })), roll);` |
| 164 | 3 | `const fear = Math.min(racket.timesPunished, 3);` |
| 166 | 4, 1.25 | `pay: (4 + fear) * Math.max(0, 1.25 - burden),` |
| 167 | 0.5, 4, 2 | `refuse: 0.5 + 4 * burden ** 2,` |
| 190 | 4, 2 | `return { raise: 4 * Math.max(0, 1 - burden), keep: 1 + 2 * burden, lower: 0, punish: 0 };` |
| 193 | 4, 2 | `return { raise: 0, keep: 0, lower: canLower ? 4 * burden : 0, punish: 2 + racket.strikes };` |
| 201 | 2 | `if (strikes === 2) return 'stole-all';` |
| 295 | 2 | `stolen = punishment === 'stole-all' ? market.stock : Math.ceil(market.stock / 2);` |

## src/simulation/guaranteedBusinesses.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 173 | 2 | `for (let n = 2; world.markets[id]; n++) id = '${base}-${n}';` |

## src/simulation/guardSimulation.ts (2 lines)

| Line | Values | Code |
|---|---|---|
| 35 | 2 | `affordTimes: 2,` |
| 37 | 10 | `unthreatenedKeennessPercent: 10,` |

## src/simulation/investmentSimulation.ts (11 lines)

| Line | Values | Code |
|---|---|---|
| 41 | 8 | `businessRiskMultiple: 8,` |
| 43 | 2 | `riskPremiumPercent: 2,` |
| 45 | 25 | `attachmentPercent: 25,` |
| 47 | 25 | `homeAttachmentPercent: 25,` |
| 49 | 1000 | `minInvestorSavings: 1000,` |
| 51 | 5 | `lookChancePercent: 5,` |
| 53 | 200 | `keepAfterBuying: 200,` |
| 55 | 10 | `bidMarginPercent: 10,` |
| 77 | 1.5 | `return interestPercentPerDay() + risk * INVEST_RULES.riskPremiumPercent * (1.5 - traits.nerve);` |
| 104 | 0.5 | `return (INVEST_RULES.lookChancePercent / 100) * (0.5 + person.traits.ambition);` |
| 162 | 10000 | `const bid = Math.floor((worth * (100 - INVEST_RULES.bidMarginPercent) * sharePercent) / 10000);` |

## src/simulation/kennelSimulation.ts (9 lines)

| Line | Values | Code |
|---|---|---|
| 37 | 10 | `maxFee: 10,` |
| 39 | 30 | `priceReviewDays: 30,` |
| 41 | 40 | `boardersPerHand: 40,` |
| 43 | 2 | `maxStaff: 2,` |
| 45 | 7 | `daysBetweenChanges: 7,` |
| 47 | 60 | `idleToLetGo: 60,` |
| 49 | 3 | `nearbyTowns: 3,` |
| 78 | 4 | `if (boarders < KENNEL_RULES.boardersPerHand / 4) return Math.max(1, fee - 1);` |
| 128 | 1000 | `const rank = markets[id].price * 1000 + near;` |

## src/simulation/luxurySimulation.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 79 | 2 | `const showiness = (traits.ambition + traits.nerve) / 2;` |

## src/simulation/management.ts (4 lines)

| Line | Values | Code |
|---|---|---|
| 42 | 70, 85, 125, 150 | `pricePercents: [70, 85, 100, 125, 150],` |
| 48 | 2, 3, 4, 5, 6, 8, 10 | `export const PIT_ADMISSION_CHOICES = [1, 2, 3, 4, 5, 6, 8, 10] as const;` |
| 49 | 5 | `export const PIT_CUT_CHOICES = [5] as const;` |
| 77 | 2, 3, 4, 5 | `if (market.kind === 'kennel') return [1, 2, 3, 4, 5];` |

## src/simulation/mediaSimulation.ts (16 lines)

| Line | Values | Code |
|---|---|---|
| 34 | 12 | `priceMultiple: 12,` |
| 36 | 40 | `notorietyCleaned: 40,` |
| 38 | 2 | `groupMinimum: 2,` |
| 40 | 60 | `groupNotorietyCleaned: 60,` |
| 42 | 10 | `groupDiscountPerExtraPercent: 10,` |
| 44 | 60 | `groupMaxDiscountPercent: 60,` |
| 48 | 30 | `buyChancePercent: 30,` |
| 50 | 2 | `campaignsPerHand: 2,` |
| 52 | 3 | `maxStaff: 3,` |
| 54 | 7 | `daysBetweenChanges: 7,` |
| 56 | 3 | `idleToLetGo: 3,` |
| 58 | 2 | `customersToOpen: 2,` |
| 60 | 3 | `competitorAtProfitMultiple: 3,` |
| 62 | 5 | `priceStepPercent: 5,` |
| 64 | 50 | `minPricePercent: 50,` |
| 66 | 200 | `maxPricePercent: 200,` |

## src/simulation/migrationSimulation.ts (4 lines)

| Line | Values | Code |
|---|---|---|
| 19 | 40 | `arrivalChancePercent: 40,` |
| 21 | 10 | `comingOfAgeEveryDays: 10,` |
| 23 | 5 | `birthEveryDays: 5,` |
| 25 | 3 | `peoplePerHome: 3,` |

## src/simulation/people.ts (15 lines)

| Line | Values | Code |
|---|---|---|
| 50 | 0.5, 0.5, 0.5 | `export const AVERAGE_TRAITS: Traits = { ambition: 0.5, ruthlessness: 0.5, nerve: 0.5 };` |
| 113 | 20 | `export const OLD_AGE_RULES = { everyDays: 20 } as const;` |
| 118 | 31 | `for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;` |
| 119 | 18, 63, 365 | `return (18 + (hash % 63)) * 365;` |
| 199 | 0.4, 0.1, 0.5 | `marta: createPerson('Marta Quill', 'shop-owner', 0, HOMES.martasShop, t(0.4, 0.1, 0.5)),` |
| 200 | 0.5, 0.8, 0.6 | `'officer-pike': createPerson('Dale Pike', 'officer', 0, HOMES.southHouse, t(0.5, 0.8, 0.6)),` |
| 201 | 0.4, 0.15, 0.7 | `'officer-hale': createPerson('June Hale', 'officer', 0, HOMES.haleHouse, t(0.4, 0.15, 0.7)),` |
| 202 | 0.95, 0.7, 0.6 | `'councillor-voss': createPerson('Edmund Voss', 'politician', POLITICS_RULES.startingBank, HOMES.vossHouse, t(0.95, 0.7, 0.6)),` |
| 210 | 40, 0.3, 0.6, 0.5 | `'abel-coyle': createPerson('Abel Coyle', 'unemployed', 40, HOMES.southHouse, t(0.3, 0.6, 0.5)),` |
| 211 | 40, 0.6, 0.2, 0.4 | `'ivy-marsh': createPerson('Ivy Marsh', 'unemployed', 40, HOMES.southHouse, t(0.6, 0.2, 0.4)),` |
| 212 | 40, 0.5, 0.5, 0.6 | `'wren-halloway': createPerson('Wren Halloway', 'unemployed', 40, HOMES.southHouse, t(0.5, 0.5, 0.6)),` |
| 221 | 20 | `const GANG_MEMBER_NOTORIETY = 20;` |
| 225 | 0.6, 0.9, 0.7 | `'dace-mercer': known(createPerson('Dace Mercer', 'gang-member', 0, HOMES.crewHouse, t(0.6, 0.9, 0.7))),` |
| 226 | 0.3, 0.8, 0.6 | `'lonnie-vick': known(createPerson('Lonnie Vick', 'gang-member', 0, HOMES.crewHouse, t(0.3, 0.8, 0.6))),` |
| 227 | 0.5, 0.85, 0.8 | `'tamsin-rook': known(createPerson('Tamsin Rook', 'gang-member', 0, HOMES.crewHouse, t(0.5, 0.85, 0.8))),` |

## src/simulation/petSimulation.ts (7 lines)

| Line | Values | Code |
|---|---|---|
| 29 | 500 | `savingsPerCreature: 500,` |
| 31 | 5 | `boardBudgetPercent: 5,` |
| 33 | 3 | `keenness: 3,` |
| 35 | 2 | `gangKeenness: 2,` |
| 37 | 25 | `ambitionPerExtraPet: 25,` |
| 39 | 3 | `scuffleChancePercent: 3,` |
| 51 | 365 | `const boardable = fee === null \|\| fee <= 0 ? 0 : Math.floor((savings * CREATURE_OWNER_RULES.boardBudgetPercent) / 100 / (fee * 365));` |

## src/simulation/pitSimulation.ts (33 lines)

| Line | Values | Code |
|---|---|---|
| 38 | 3 | `admission: 3,` |
| 40 | 10 | `entryFee: 10,` |
| 46 | 2 | `defeatsToLeaveWild: 2,` |
| 48 | 40 | `boutsPerNight: 40,` |
| 50 | 5 | `cutPercent: 5,` |
| 52 | 40 | `attendChancePercent: 40, // (2026-12-08: was 25.)` |
| 54 | 2 | `nearbyTowns: 2,` |
| 58 | 30 | `crowdPerHand: 30,` |
| 59 | 3 | `maxStaff: 3,` |
| 60 | 7 | `daysBetweenChanges: 7,` |
| 61 | 45 | `idleToLetGo: 45,` |
| 73 | 5 | `winsToRise: 5,` |
| 74 | 3 | `lossesToFall: 3,` |
| 76 | 2, 5 | `reachTowns: [2, 5, Infinity] as readonly number[],` |
| 77 | 2 | `topRung: 2,` |
| 79 | 2 | `colosseumMinimum: 2,` |
| 107 | 50, 300, 300 | `export const PIT_SEATS = { rural: 50, suburbanMin: 100, suburbanMax: 300, city: 300 } as const;` |
| 117 | 31 | `for (let i = 0; i < townId.length; i++) hash = (hash * 31 + townId.charCodeAt(i)) >>> 0;` |
| 140 | 300 | `standing: 300,` |
| 141 | 150 | `seats: 150,` |
| 142 | 50 | `boxes: 50,` |
| 144 | 400 | `seatSavings: 400,` |
| 145 | 3000 | `boxSavings: 3000,` |
| 147 | 2, 5 | `multiple: { standing: 1, seats: 2, boxes: 5 },` |
| 172 | 31, 7 | `for (const ch of pitId) hash = (hash * 31 + ch.charCodeAt(0)) % 7;` |
| 173 | 7 | `return (day + hash) % 7 === 0;` |
| 235 | 2 | `for (let i = 0; i + 1 < sorted.length && bouts.length < max; i += 2) bouts.push([sorted[i], sorted[i + 1]]);` |
| 253 | 10 | `minStake: 10,` |
| 255 | 75 | `maxSavingsPercent: 75,` |
| 257 | 15 | `basePercent: 15, // (2026-12-08: was 10.)` |
| 259 | 1.6 | `perResultFactor: 1.6,` |
| 261 | 5 | `maxStreak: 5,` |
| 295 | 0.5 | `return PIT_RULES.attendChancePercent * (0.5 + nerve);` |

## src/simulation/platforms.ts (3 lines)

| Line | Values | Code |
|---|---|---|
| 25 | 10 | `shortTaxAtEmpty: 10,` |
| 26 | 5 | `shortTaxAtTarget: 5,` |
| 45 | 0.5 | `freeHealthcare: nerve >= 0.5,` |

## src/simulation/playerActions.ts (24 lines)

| Line | Values | Code |
|---|---|---|
| 258 | 15 | `notorietyForRobbery: 15,` |
| 259 | 15 | `notorietyForExtortion: 15,` |
| 260 | 10 | `notorietyForDemandingJob: 10,` |
| 264 | 50 | `gangCutPercent: 50,` |
| 266 | 10 | `notorietyForDemandingCut: 10,` |
| 267 | 15 | `notorietyForForcingSale: 15,` |
| 269 | 25 | `partnerSharePercent: 25,` |
| 271 | 50 | `maxPartnersPercent: 50,` |
| 275 | 50 | `wreckedPricePercent: 50,` |
| 277 | 25 | `minWreckedPrice: 25,` |
| 279 | 10 | `notorietyForWrecking: 10,` |
| 281 | 50 | `forcedSalePercent: 50,` |
| 283 | 15 | `giveInChancePercent: 15,` |
| 285 | 20 | `giveInPerThreatPercent: 20,` |
| 287 | 20 | `giveInNervePercent: 20,` |
| 289 | 90 | `maxGiveInChancePercent: 90,` |
| 458 | 0.25, 0.1 | `const desperation = (isStruggling(person) ? 0.25 : 0) + (person.role === 'unemployed' ? 0.1 : 0);` |
| 459 | 0.6 | `return person.traits.ruthlessness + desperation >= 0.6;` |
| 506 | 24 | `export const GANG_NAME_MAX = 24;` |
| 516 | 4 | `const bare = fullGangName(name).slice(4);` |
| 517 | 2 | `if (bare.length < 2) return 'The name needs at least two letters.';` |
| 519 | 9 | `if (!/^[A-Za-z0-9' -]+$/.test(bare)) return 'Only letters, numbers, spaces, hyphens and apostrophes.';` |
| 528 | 7919, 1000, 1000 | `return newGangName(Object.values(world.gangs).map((g) => g.name), () => (world.day * 7919) % 1000 / 1000).replace(/^the\s+/i, '');` |
| 946 | 3 | `export const SELL_RULES = { bidsShown: 3 } as const;` |

## src/simulation/playerPit.ts (3 lines)

| Line | Values | Code |
|---|---|---|
| 51 | 7 | `for (let d = day; d < day + 7; d++) if (isFightNight(pitId, d)) return d;` |
| 52 | 7 | `return day + 7;` |
| 148 | 2 | `const people = { ...paid.people, [winnerId]: { ...paid.people[winnerId], bank: paid.people[winnerId].bank + 2 * fee } };` |

## src/simulation/playerStore.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 183 | 2 | `const learnedCreature = goodId === 'easy-street' ? { ...result.creature, health: Math.max(1, Math.floor(result.creature.health / 2)) } : result.creatu` |

## src/simulation/policeSimulation.ts (7 lines)

| Line | Values | Code |
|---|---|---|
| 21 | 40 | `protectionFee: 40,` |
| 23 | 25 | `bribeMarkupPercent: 25,` |
| 25 | 0.4 | `trustLostPerBetrayal: 0.4,` |
| 27 | 0.1 | `trustRegainedPerVisit: 0.1,` |
| 29 | 1.5 | `preferenceForPolice: 1.5,` |
| 134 | 3 | `return { bribe: worthIt ? 3 : 0, 'back-off': 1 };` |
| 147 | 3, 8, 3, 3 | `return { accept: 3 * (offer / beat.fee) * 8 * ruthlessness ** 3, refuse: 3 };` |

## src/simulation/policeStaffing.ts (7 lines)

| Line | Values | Code |
|---|---|---|
| 19 | 20 | `residentsPerOfficer: 20,` |
| 21 | 3 | `joinPercent: 3,` |
| 25 | 4 | `rankRaise: 4,` |
| 27 | 2 | `maxRank: 2,` |
| 29 | 5 | `bribesPerRank: 5,` |
| 44 | 2 | `return (STAFFING_RULES.bribesPerRank * rank * (rank + 1)) / 2;` |
| 55 | 16777619 | `for (const ch of townId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;` |

## src/simulation/politicsSimulation.ts (9 lines)

| Line | Values | Code |
|---|---|---|
| 23 | 6000 | `startingBank: 6000,` |
| 25 | 50 | `valueDaysOfRent: 50,` |
| 27 | 40 | `openingOfferPercent: 40,` |
| 29 | 15 | `raisePerRefusalPercent: 15,` |
| 33 | 7 | `daysBetweenOffers: 7,` |
| 35 | 6 | `attachment: 6,` |
| 111 | 3 | `(situation.stuckWrecked ? 3 : 0) +` |
| 112 | 2 | `(situation.inDebt ? 2 : 0) +` |
| 113 | 0.5, 3 | `0.5 * Math.min(situation.timesPunished, 3) +` |

## src/simulation/population.ts (7 lines)

| Line | Values | Code |
|---|---|---|
| 43 | 2 | `residentsPerHome: [1, 2],` |
| 44 | 150, 900 | `savings: [150, 900],` |
| 45 | 300, 1200 | `ownerSavings: [300, 1200],` |
| 46 | 10, 14 | `basePrice: [10, 14],` |
| 47 | 70 | `startsWithWorkerPercent: 70,` |
| 80 | 50 | `for (let tries = 0; tries < 50 && (!name \|\| usedNames.has(name)); tries++) {` |
| 86 | 2 | `for (let n = 2; usedIds.has(id); n++) id = '${base}-${n}';` |

## src/simulation/portfolio.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 28 | 10 | `export const WEAK_PROFIT = 10;` |

## src/simulation/propertySimulation.ts (5 lines)

| Line | Values | Code |
|---|---|---|
| 56 | 2, 2 | `const [low, high] = TOWNS[townId]?.profile.residentsPerHome ?? [2, 2];` |
| 57 | 2 | `return (low + high) / 2;` |
| 124 | 2 | `return Math.round(value * (1 + ((roll * 2 - 1) * MARKET_RULES.offerSpreadPercent) / 100));` |
| 193 | 0.5 | `return (HOME_RULES.buyChancePercent / 100) * (0.5 + person.traits.ambition);` |
| 216 | 0.5 | `return (percent / 100) * (0.5 + person.traits.ambition);` |

## src/simulation/random.ts (4 lines)

| Line | Values | Code |
|---|---|---|
| 22 | 15 | `t = Math.imul(t ^ (t >>> 15), t \| 1);` |
| 23 | 7, 61 | `t ^= t + Math.imul(t ^ (t >>> 7), t \| 61);` |
| 24 | 14, 4294967296 | `return ((t ^ (t >>> 14)) >>> 0) / 4294967296;` |
| 30 | 4294967296 | `return Math.floor(Math.random() * 4294967296) >>> 0;` |

## src/simulation/relationships.ts (14 lines)

| Line | Values | Code |
|---|---|---|
| 22 | 20 | `fired: -20,` |
| 24 | 10 | `payCut: -10,` |
| 26 | 15 | `rentRise: -15,` |
| 31 | 30 | `robbed: -30,` |
| 32 | 20 | `extorted: -20,` |
| 33 | 15 | `'demanded-job': -15,` |
| 34 | 15 | `'demanded-cut': -15,` |
| 35 | 25 | `'forced-sale': -25,` |
| 36 | 25 | `wrecked: -25,` |
| 41 | 25 | `export const PRICE_RULES = { maxShiftPercent: 25 } as const;` |
| 49 | 25 | `loveAcceptBoostPercent: 25,` |
| 51 | 0.5 | `loveVoteBonus: 0.5,` |
| 53 | 0.5 | `hateVoteCost: 0.5,` |
| 84 | 20 | `return Math.round((clamped - RELATIONSHIP_RULES.min) / 20);` |

## src/simulation/shippingSimulation.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 24 | 2 | `const median = savings[Math.floor((savings.length - 1) / 2)] ?? 0;` |

## src/simulation/storefrontOpening.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 146 | 2 | `for (let n = 2; markets[id]; n++) id = '${base}-${n}';` |

## src/simulation/storySeeds.ts (1 lines)

| Line | Values | Code |
|---|---|---|
| 38 | 8 | `['market:${MARTAS_SHOP}']: { id: 'marta-shop', basePrice: 8 },` |

## src/simulation/townStats.ts (6 lines)

| Line | Values | Code |
|---|---|---|
| 91 | 1000, 10 | `const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10);` |
| 93 | 30 | `const YIELD_DAYS = 30;` |
| 98 | 10 | `const top = Math.ceil(savingsAscending.length / 10);` |
| 111 | 2 | `const median = savings.length === 0 ? 0 : savings[Math.floor((savings.length - 1) / 2)];` |
| 153 | 2 | `ownersWithSeveral: [...ownerCounts.values()].filter((n) => n >= 2).length,` |
| 234 | 2 | `const median = savings.length === 0 ? 0 : savings[Math.floor((savings.length - 1) / 2)];` |

## src/simulation/vetSimulation.ts (6 lines)

| Line | Values | Code |
|---|---|---|
| 25 | 2 | `fee: 2,` |
| 27 | 10 | `customersPerHand: 10,` |
| 29 | 2 | `maxStaff: 2,` |
| 31 | 7 | `daysBetweenChanges: 7,` |
| 33 | 15 | `idleToLetGo: 15,` |
| 35 | 10 | `restHealPercent: 10,` |

## src/simulation/voting.ts (3 lines)

| Line | Values | Code |
|---|---|---|
| 24 | 10 | `appealCapThousands: 10,` |
| 29 | 0.5 | `return 0.5 + person.traits.ruthlessness;` |
| 34 | 1000, 1000 | `return 1 + Math.min(Math.max(0, candidate.bank), VOTING_RULES.appealCapThousands * 1000) / 1000;` |

## src/simulation/world.ts (10 lines)

| Line | Values | Code |
|---|---|---|
| 216 | 2, 60, 1000 | `export const DAY_LENGTH_MS = 2 * 60 * 1000;` |
| 219 | 200 | `export const MAX_EVENTS = 200;` |
| 337 | 2 | `goodForDays: 2,` |
| 1931 | 2 | `const brickOrder = Math.max(0, crewPace(firm) * 2 - bricks);` |
| 2372 | 1000, 1000 | `const best = standing.reduce((x, y) => (y.creature.level * 1000 + y.creature.health > x.creature.level * 1000 + x.creature.health ? y : x));` |
| 2401 | 2 | `entryTakings += 2 * PIT_RULES.entryFee;` |
| 2462 | 2 | `const prize = Math.min(2 * PIT_RULES.entryFee, Math.max(0, takings));` |
| 4031 | 2 | `for (let n = 2; markets[marketId]; n++) marketId = '${storefront.townId}-${word}-${n}';` |
| 4695 | 2 | `idleToLetGo: 2,` |
| 4818 | 40, 7 | `export const BARGAIN_RULES = { discountPercent: 40, days: 7 } as const;` |

## src/simulation/worldGenerator.ts (9 lines)

| Line | Values | Code |
|---|---|---|
| 35 | 20 | `buildingsPerOfficer: 20,` |
| 37 | 12 | `buildingsPerCouncilSeat: 12,` |
| 39 | 34 | `councillorShopsPercent: 34,` |
| 76 | 2166136261 | `let h = 2166136261 ^ seed;` |
| 77 | 16777619 | `for (let i = 0; i < townId.length; i++) h = Math.imul(h ^ townId.charCodeAt(i), 16777619);` |
| 210 | 9 | `id: written?.id ?? name.replace(/^the\s+/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),` |
| 247 | 2 | `market = hire(market, worker, between([WORK_RULES.minimumWage, WORK_RULES.minimumWage + 2]), 1);` |
| 272 | 4 | `world.markets[store.id] = { ...store, price: luxuryPrice(foodPrice), stock: Math.floor(LUXURY_RULES.maxStock / 4) };` |
| 332 | 3 | `world.markets[depot.id] = { ...depot, stock: Math.floor(DEPOT_RULES.store / 3) };` |

## src/simulation/worldRunner.ts (5 lines)

| Line | Values | Code |
|---|---|---|
| 202 | 20 | `const MAX_PROBLEMS = 20;` |
| 221 | 10 | `const richestTenth = savings.slice(0, Math.max(1, Math.ceil(savings.length / 10))).reduce((sum, b) => sum + b, 0);` |
| 227 | 5 | `.slice(0, 5)` |
| 255 | 2 | `fighterRungs: [0, 1, 2].map((rung) => Object.values(world.people).filter((p) => (p.creatures?.length ?? 0) > 0 && (p.pitRung ?? 0) === rung).length),` |
| 405 | 365 | `const { snapshotEvery = 365, checks = true } = options;` |

## src/world/mine.ts (11 lines)

| Line | Values | Code |
|---|---|---|
| 17 | 330, 462 | `const MINE_AT: Cell = { x: 330, y: 462 };` |
| 18 | 18 | `const MOUTH_LOCAL: Cell = { x: 18, y: 1 };` |
| 23 | 11 | `const WIDTH = 11;` |
| 24 | 9 | `const HEIGHT = 9;` |
| 26 | 4 | `const UP: Cell = { x: 1, y: 4 };` |
| 27 | 9, 4 | `const DOWN: Cell = { x: 9, y: 4 };` |
| 29 | 2, 4 | `const FROM_ABOVE: Cell = { x: 2, y: 4 };` |
| 30 | 8, 4 | `const FROM_BELOW: Cell = { x: 8, y: 4 };` |
| 40 | 290, 448 | `{ id: 'mine-level-1', at: { x: 290, y: 448 }, deepest: false },` |
| 41 | 306, 448 | `{ id: 'mine-level-2', at: { x: 306, y: 448 }, deepest: false },` |
| 42 | 322, 448 | `{ id: 'mine-level-3', at: { x: 322, y: 448 }, deepest: true },` |

## src/world/ports.ts (12 lines)

| Line | Values | Code |
|---|---|---|
| 25 | 4, 14 | `export const SOUTH_COAST = { id: 'coast-south', gap: 4, height: 14 } as const;` |
| 75 | 4, 6, 14 | `const EAST_PIER = { x: 4, width: 6, length: 14 } as const;` |
| 80 | 2, 3 | `const first = Math.max(0, Math.floor(width / 2) - 3);` |
| 81 | 6, 8 | `paint(grid, first, 0, 6, 8, '=');` |
| 137 | 3 | `for (const road of townRoads) for (const town of towns) if (distanceTo(road, town) <= 3) targets.set(keyOf(road), town.id);` |
| 159 | 2 | `const height = Math.max(...pieces.map((p) => p.at.y + p.rows.length), ...roads.map((r) => r.y + 2));` |
| 177 | 2, 3 | `const pierX = Math.max(0, Math.floor(width / 2) - 3);` |
| 178 | 6 | `lay('port-south', 'port', Array.from({ length: 6 }, (_, i) => ({ x: pierX + i, y: south.at.y - 1 })));` |
| 187 | 4, 2 | `at: { x: COAST_EAST.at.x + EAST_PIER.x + 4, y: COAST_EAST.at.y + EAST_PIER.length + 2 },` |
| 188 | 4, 2 | `from: { x: width + 4, y: COAST_EAST.at.y + EAST_PIER.length + 2 },` |
| 193 | 3, 2 | `at: { x: pierX + 3, y: south.at.y + SOUTH_COAST.height - 2 },` |
| 194 | 3, 3 | `from: { x: pierX + 3, y: south.at.y + SOUTH_COAST.height + 3 },` |

## src/world/townTypes.ts (18 lines)

| Line | Values | Code |
|---|---|---|
| 30 | 9, 3 | `rural: { minBuildings: 1, maxBuildings: 9, farmland: 'all-around', farms: [1, 3], warehouses: [0, 0], depots: [0, 0] },` |
| 31 | 10, 99, 2, 2 | `suburban: { minBuildings: 10, maxBuildings: 99, farmland: 'some', farms: [1, 2], warehouses: [1, 2], depots: [0, 0] },` |
| 37 | 25 | `ruralMinPercent: 25,` |
| 64 | 2, 4 | `residentsPerHome: [2, 4],` |
| 65 | 80 | `savings: [0, 80],` |
| 66 | 50, 250 | `ownerSavings: [50, 250],` |
| 68 | 30 | `startsWithWorkerPercent: 30,` |
| 71 | 3 | `membersPerStartingGang: 3,` |
| 75 | 3 | `residentsPerHome: [1, 3],` |
| 76 | 50, 400 | `savings: [50, 400],` |
| 77 | 150, 700 | `ownerSavings: [150, 700],` |
| 79 | 50 | `startsWithWorkerPercent: 50,` |
| 82 | 3 | `membersPerStartingGang: 3,` |
| 86 | 2, 4 | `residentsPerHome: [2, 4],` |
| 87 | 300 | `savings: [0, 300],` |
| 88 | 200, 1500 | `ownerSavings: [200, 1500],` |
| 90 | 60 | `startsWithWorkerPercent: 60,` |
| 93 | 3 | `membersPerStartingGang: 3,` |

