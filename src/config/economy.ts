/**
 * THE ECONOMY SHEET.
 *
 * Every number and switch that sets how the town economy behaves lives in this
 * one file. To change how the game plays, change the value here. Nothing
 * else needs editing.
 *
 * How to read each entry:
 * - The comment above it says, in plain English, what it does.
 * - Percentages are whole numbers: 25 means 25%.
 * - "Coins" are the game's money.
 * - "Days of rent" means the shop's own daily rent, multiplied by the number.
 * - "Days of living costs" means what one person spends on living in a day.
 * - "Chance, in percent" is the chance per day that the thing happens.
 *
 * Rules for this file:
 * - It holds numbers and switches only. It must not import from the game's
 *   simulation code, so it can always be read on its own.
 * - Change a value, then run `npm test` to check the game still holds together.
 */

import type { TownType } from '../world/townTypes';

// ---------------------------------------------------------------------------
// TOWN PRICES
// ---------------------------------------------------------------------------

/**
 * The usual price of an average product in each kind of town: a range, the
 * base price of each new shop is picked from it. Raised (2026-12-07) so
 * customers pay more and the chain has a margin to live on.
 */
export const TOWN_BASE_PRICES: Readonly<Record<TownType, readonly [number, number]>> = {
  rural: [9, 14],
  suburban: [14, 18],
  urban: [15, 22],
};

// ---------------------------------------------------------------------------
// PEOPLE'S DAILY LIFE, WAGES AND WORK
// ---------------------------------------------------------------------------

export const WORK_RULES = {
  /** What one person spends on living each day: food and a roof, in coins. */
  livingCost: 6,
  /** Of the living cost, how much goes on food from the town's shops. The rest is the roof. */
  foodCost: 4,
  /** What a homeless person spends on living each day. Living rough is cheaper. */
  homelessLivingCost: 2,
  /** The lowest daily wage any owner may pay, in coins. Raised to 12 (2026-12-07) with the higher prices; it is the one place this is set. */
  minimumWage: 12,
  /** A new business can take on its first worker once it has this many days of profit on record (it used to wait the full 30 days, so new shops never hired). 2026-12-07. */
  firstHireAfterDays: 3,
  /** Set to 0 (2026-12-07): food spending is a fixed amount per person, not a share of savings. The savings share collapsed food money from about 3,900 to about 700 a day in 3 years as savings drained, so it is off until people have a steady income to base it on. */
  foodPercentOfSavings: 0,
  /** The most anyone spends on food in a day, however rich (2026-12-07). */
  foodSpendCap: 250,
  /** Savings above this line are spent on top of the usual food (2026-12-07): the rich spend their excess in the shops, so money flows back to jobs. */
  richSavingsLine: 2000,
  /** Each day, this percentage of savings above the rich line is spent in the shops. */
  richSpendPercent: 2,
  /** The most a rich person spends beyond their usual food in a day. */
  richSpendCap: 150,
  /** The highest wage an owner will pay, as a percentage of the minimum wage. */
  maxWagePercent: 1000,
  /** A shop has room for one worker for every this many floor tiles (the building's width times its height). */
  floorTilesPerWorker: 12,
  /** A shop always has room for at least one worker, and never for more than this many. */
  maxWorkersPerShop: 10,
  /** How many days of past profit an owner remembers when deciding whether to hire or sack. */
  profitDaysRemembered: 30,
  /** An owner considers hiring once their average daily profit is at least this percentage of the minimum wage. */
  hireAtProfitPercent: 50,
  /** Days an owner waits after hiring before hiring again. */
  daysBetweenHires: 7,
  /** Of the average profit above the hiring line, the share an owner adds to a new worker's wage, in percent. */
  wageShareOfExtraProfitPercent: 10,
  /** The wages the player can offer when hiring. The first must stay the minimum wage; the rest are extra choices. */
  playerWageChoices: [8, 25, 30, 40],
  /** Newcomers who start in a job are paid the minimum wage up to this many coins above it. */
  newcomerWageSpread: 2,
  /** When nobody is looking for work, an owner raises a job offer by this many coins each step, up to what the worker would be worth to them. */
  bidStepCoins: 1,
  /** When at least this many people are looking for work, an owner lowers the offer again by the same step. */
  plentyOfSeekers: 5,
  /** An owner lets a worker go after this many losing days in a row. */
  fireAfterLosingDays: 10,
  /** ...but only if the business and the owner's savings together would cover the wages for fewer than this many days. */
  fireWhenWagesLastDays: 10,
} as const;

/** Extra coins a truck driver is paid each day on top of their wage, for the long hauls. */
export const DRIVER_BONUS = 2;

/** Police pay. */
export const POLICE_PAY = {
  /** An officer's salary a day at rank 0, paid by the council. Set to the minimum wage. */
  officerSalaryPerDay: WORK_RULES.minimumWage,
} as const;

// ---------------------------------------------------------------------------
// FOOD SHOPS (food market)
// ---------------------------------------------------------------------------

/**
 * Settings shared by every food shop. The "percent" settings are percentages
 * of the shop's base price (the usual price of its average product).
 */
export const FOOD_MARKET_RULES = {
  /** How many customers one person in a shop serves in a day, the owner included (2026-12-07). Customers beyond that are turned away, so busy shops need hands. */
  customersPerPersonPerDay: 6,
  /** Daily rent for a new shop, as a percentage of its base price. 100 means rent equals one item's usual price. Fixed once the shop opens. */
  rentPercent: 100,
  /**
   * Daily rent for a warehouse or depot (the middle links of the food chain), as a percentage of its base price.
   * Lower than the shops' rent, because the middle links keep only a few percent of each item's price.
   */
  middlemanRentPercent: 25,
  /** What the supplier charges for each item, as a percentage of the base price. 40 (2026-12-07): shops pay their suppliers more, so the chain can afford itself. */
  supplierCostPercent: 40,
  /** The lowest price an owner will set, as a percentage of the base price. */
  minPricePercent: 50,
  /** The highest price an owner will set, as a percentage of the base price. */
  maxPricePercent: 200,
  /**
   * Passing trade: customers from outside the world, who bring money into it.
   * true means they come. false means they don't, and the world shrinks.
   */
  passingTradeOn: true as boolean,
  /**
   * With passing trade on: how many outside customers come on an average day
   * when the price is the base price. 2 keeps the world from shrinking over
   * three years (set to 0 in testing, which collapsed the economy). Back to 2 on 2026-12-08, as the user chose, after the closed economy kept failing.
   */
  baseCustomers: 2,
  /** Share of each day's passing-trade takings burned (taken out of the world, and measured in the money flows). 2026-12-08. */
  passingTradeBurnPercent: 30,
  /** The lowest mood factor a day's footfall can have (footfall is multiplied by a random factor). */
  moodMin: 0.6,
  /** The highest mood factor a day's footfall can have. */
  moodMax: 1.4,
  /** The most items a shop can keep on its shelves. */
  maxStock: 50,
  /** A shop keeps this many days of expected sales on its shelves. A restock is due when it falls below. */
  stockDays: 2, // 2026-12-07: was 3. Shops keep fewer days of stock, so they stop tying up cash in goods nobody buys.
  /** How far into debt a supplier lets a shop go for stock, in days of rent. */
  creditLimitDaysOfRent: 7,
  /** The most items a supplier sends on credit at one time. */
  emergencyOrder: 25,
  /** Cash the owner keeps in the till, in days of rent, on top of a full restock. Anything above that goes to the owner's bank. */
  reserveDaysOfRent: 2,
  /** What repairing a wrecked building costs, in days of rent. */
  repairDaysOfRent: 4,
  /** The price a builder firm charges for a repair, as a percentage of the full repair cost. 75 means a 25% discount. */
  repairPricePercent: 75,
  /** A repair takes this many days, counting the day it's paid for. The shop stays shut until it's done. */
  repairTakesDays: 2,
  /** Each worker keeps the shop open longer and brings in this many percent more customers. */
  extraCustomersPerWorkerPercent: 50,
} as const;

// ---------------------------------------------------------------------------
// BUSINESSES OPENING AND CLOSING
// ---------------------------------------------------------------------------

export const BUSINESS_RULES = {
  /** A shop closes once its debt is more than this many days of rent AND its owner has nothing left to cover it. */
  closeAtDebtDaysOfRent: 10,
  /** What it costs to open a shop, in days of its rent: the first stock plus the money in the till. */
  openingCostDaysOfRent: 5,
  /** The chance, in percent, that someone takes on an empty storefront on a given day (if they can afford it). */
  openChancePercent: 10,
  /** A plain shop opens only if the town's people have at least this much food money a day for each shop there would be, counting the new one. 2026-12-07: stops shops opening into towns that can't feed them. */
  foodPerShopToOpen: 40,
  /** How much more likely someone is to take a storefront in their own town than someone from elsewhere. 3 means three times as likely. */
  localPreference: 3,
  /** How many items a newly opened shop starts with on its shelves. */
  openingStock: 20,
} as const;

// ---------------------------------------------------------------------------
// TOWN COUNCIL: TAXES, PAY AND HANDOUTS
// ---------------------------------------------------------------------------

export const COUNCIL_RULES = {
  /** Transfer tax: the percentage of a building or business's sale price that the seller pays to the council. Only on sales. */
  transferTaxPercent: 5,
  /** Luxury tax: the percentage of a luxury store's takings that goes to the council, on top of sales tax. */
  luxuryTaxPercent: 10,
  /** Betting tax: the percentage of each stake at the pits that goes to the council. Winnings are not taxed. */
  betTaxPercent: 5,
  /** Sales tax: the percentage of a shop's takings that goes to its town's council. The customer's price does not change. */
  salesTaxPercent: 5,
  /** How many days of recent income the council looks at when deciding what it can afford. */
  incomeDays: 7,
  /** How many days of wages the council keeps in reserve. */
  /** Coins a council keeps in its treasury before paying anything out (allowance or basic income) (2026-12-07). Was 7 days of wages, which kept most treasuries from paying anyone. */
  reserveCoins: 100,
  /** Days of wages a council keeps in hand before hiring or letting staff go. */
  reserveDays: 7,
  /** Each day, a council pays this percentage of its surplus (treasury above its reserve) out equally to the people of its town: a basic income. It only pays out money the council already has, so no money is made from nothing (2026-12-07). */
  dividendPercent: 50, // (2026-12-08: was 10; councils spend their surplus faster.)
  /** The council employs at most one person for every this many people in its town, so it never takes every jobless person. */
  residentsPerJob: 5,
  /** Anyone with less than this many coins saved (or less than the town's median, if that is higher) gets the council's daily allowance. */
  allowanceBelowSavings: 30,
  /** The most anyone gets from the council's allowance in a day, in coins. Set equal to the living cost. */
  allowancePerDay: WORK_RULES.livingCost + WORK_RULES.foodCost, // 2026-12-07: was living cost only. Now covers living and food, so councils pay the allowance out.
  /** What the council pays a vet clinic each day to give free healthcare. */
  vetSubsidyPerDay: 20,
  /** The wage the council pays its own staff: the minimum wage. */
  wage: WORK_RULES.minimumWage,
} as const;

/**
 * Utility fees (the user's decision, 2026-12-08): whoever owns a building pays the council for it every day. Banks and
 * the council pay nothing; only people do. A home costs a fixed coin a day; a building with a shop in it costs a
 * share of the shop's rent.
 */
export const UTILITY_RULES = {
  /** Each home a person owns: coins a day, paid to the council of its town. */
  homeCoinsPerDay: 1,
  /** A building with a shop in it: the percentage of the shop's rent its owner pays the council each day (at least a coin). */
  commercialPercentOfRent: 25,
} as const;

/**
 * Shipping (the user's decisions, 2026-12-08): a shop that sells to outside customers pays a port or railroad for
 * each of those sales (its export fee), to the closest one. The hub's owner pays its staff from the fees and keeps the
 * rest. A hub hires only while its fees can pay for the staff.
 */
export const SHIPPING_RULES = {
  /** The export fee: coins a business pays its nearest port or railroad for each sale to an outside customer. */
  exportFeePerSale: 2,
  /** The most people a port employs. */
  maxStaffPort: 50,
  /** The most people a railroad employs. */
  maxStaffRailroad: 25,
  /** How many days of fees a hub looks at before it hires or lets someone go. */
  incomeDays: 7,
} as const;

/**
 * The range of whole-number values each council policy can be set to, both
 * ends included. (Mayors choose within these ranges.)
 */
export const POLICY_RANGES = {
  /** Sales tax a council can set, as a percentage. */
  salesTaxPercent: { min: 1, max: 10 },
  /** The daily allowance a council can set, in coins. */
  allowancePerDay: { min: 0, max: 20 },
} as const;

/**
 * The food-money valve: each day, this percentage of each town's food-spending
 * pool goes to its council. 100 means nothing carries over, so no pool builds up.
 */
export const SPENDING_VALVE = { drainPercent: 100 } as const;

/**
 * The wealth tax (progressive, 2026-12-08): once every `everyDays` days, savings (cash plus bank accounts, deposits included)
 * pay to the town's council. Each band taxes only the coins inside it, at its percentage.
 */
export const WEALTH_RULES = {
  /** Coins from `from` upward, up to the next band, pay `percent`. Savings under the first band pay nothing. */
  bands: [
    { from: 1000, percent: 20 },
    { from: 20000, percent: 50 },
    { from: 100000, percent: 80 },
    { from: 300000, percent: 90 }, // (2026-12-08: new top band.)
  ],
  /** How often the wealth tax is collected, in days. */
  everyDays: 30,
} as const;

// ---------------------------------------------------------------------------
// POLICE AND JUSTICE
// ---------------------------------------------------------------------------

export const JUSTICE_RULES = {
  /** The chance, in percent, that a perfectly honest officer arrests someone after a robbery or wrecking. */
  arrestChancePercent: 60,
  /** The fine for being arrested, in coins. Anyone with less pays everything they have. */
  fine: 45,
  /** How many days people were kept in the cells, for old saves from before jail was removed. */
  jailDays: 10,
  /** Notoriety (bad reputation) gained for joining a gang. */
  notorietyForJoining: 20,
  /** Notoriety gained by each gang member who could have taken part in a crime, whether or not they were caught. */
  notorietyForCrime: 5,
  /** Notoriety gained for being arrested. */
  notorietyForArrest: 40,
  /** Notoriety lost each day by anyone not in a gang. */
  notorietyFadesPerDay: 5,
  /** Notoriety can never go above this. */
  maxNotoriety: 100,
  /** Shop owners won't hire anyone with at least this much notoriety. */
  unhireableFrom: 30,
} as const;

// ---------------------------------------------------------------------------
// BANKS AND LOANS
// ---------------------------------------------------------------------------

export const BANK_RULES = {
  /** The interest on a loan, as a percentage of the price, added on top once. */
  interestPercent: 15,
  /** A bank keeps at least this percentage of its deposits in its vault. It only lends the rest. */
  reservePercent: 20,
  /** Everyone keeps this many coins to hand. The rest goes into the bank. (2026-12-08: was 100.) */
  cashOnHand: 300,
  /** Interest a bank pays its depositors each day, in basis points (2 = 0.02%, about 7% a year). Paid from the bank's income, so it can't pay more than it takes in. (2026-12-08.) */
  depositInterestBasisPointsPerDay: 2,
} as const;

/** Loan terms for the player buying into a business or building. */
export const LOAN_RULES = {
  /** The down payments the player can choose, as percentages of the price. */
  downPaymentPercents: [10, 25, 50],
  /** How many days the player can take to pay a loan off. */
  termDays: [30, 60, 90],
  /** Payments missed in a row before the bank takes the business (or the share) back. */
  missedPaymentsToLose: 7,
} as const;

// ---------------------------------------------------------------------------
// HOMES, PROPERTY AND THE PROPERTY MARKET
// ---------------------------------------------------------------------------

export const HOME_RULES = {
  /** What each person living in a home pays for their roof each day, in coins, at the town's usual rent. Living cost minus food cost. */
  roofRent: WORK_RULES.livingCost - WORK_RULES.foodCost,
  /** Before someone can buy a home, they need this many payments (each one a day's rent) saved. */
  paymentsToBuy: 3,
  /** The chance each day that someone who could afford a home buys one. More for the ambitious, less for the content. */
  buyChancePercent: 2,
  /** A home owner who misses this many payments in a row loses the home. */
  missedPaymentsToLose: 7,
  /**
   * Rent level movement: each coin a town's shops make a day, on average,
   * above the hiring line adds this percentage to its rents (and each coin
   * below takes it away).
   */
  percentPerCoinOfProfit: 1,
  /** The most a town's rents can move because of its shops' profit, up or down, in percent. */
  profitRentChangeCapPercent: 50,
  /** In a town where every shop is squeezed by a gang, rents are this many percent lower. */
  gangDiscountPercent: 50,
  /** Rents never fall below this percentage of the usual rent. */
  minRentPercent: 50,
  /** Rents never rise above this percentage of the usual rent. */
  maxRentPercent: 200,
} as const;

export const MARKET_RULES = {
  /** A building is worth this many days of the rent it brings in. */
  valueDaysOfRent: 30,
  /** An owner only sells for at least this many percent more than the building is worth. */
  sellAbovePercent: 10,
  /** The council sells what it still owns at this percentage of its value. Set low on purpose. */
  councilPricePercent: 50,
  /** A buyer's offer for someone's building is its value, give or take this many percent. */
  offerSpreadPercent: 15,
  /** Someone buying a building to let (not to live or trade in) needs savings of at least this percentage of the price. */
  investorSavingsPercent: 20,
} as const;

export const COMMERCIAL_RULES = {
  /** Before a business owner can buy the building they trade from, they need this many payments (each a day's rent) saved. */
  paymentsToBuy: 3,
  /** The chance each day that a business owner who can afford it buys the building they trade from. */
  ownBuildingChancePercent: 3,
  /** The chance each day that someone looks at buying a building in their town to let out. */
  investChancePercent: 2,
} as const;

/** Rents a landlord can ask, as percentages of the business's usual rent. */
export const RENT_RULES = {
  rentPercents: [100, 125, 150, 200, 300],
} as const;

/** Selling a building the player owns to the highest of a few bidders. */
export const BUILDING_SALE_RULES = {
  /** How many bids are shown when selling. */
  bidsShown: 3,
  /** The lowest bid, as a percentage of what the building is worth. The least ambitious bidder offers this. */
  lowestBidPercent: 85,
  /** The highest bid, as a percentage of what the building is worth. The most ambitious bidder offers this. */
  highestBidPercent: 115,
} as const;

// ---------------------------------------------------------------------------
// GANGS AND CAREERS
// ---------------------------------------------------------------------------

export const GANG_RULES = {
  /** The most members one gang can have (2026-12-07). Anyone turned away from a full gang can found a new one, which starts from scratch with an empty kitty. */
  maxMembers: 25,
  /** How often, in days, a gang collects from each shop. */
  collectEveryDays: 3,
  /** The first demand a gang makes of a shop: a flat fee in coins. */
  startingDemand: 50,
  /** How much a gang's demand grows, in percent, when it asks for more. */
  raisePercent: 20,
  /** How much a gang's demand shrinks, in percent, when it backs off. */
  lowerPercent: 20,
  /** A gang never asks for less than this many coins. */
  minDemand: 20,
  /** How many members go on each collection visit. */
  collectorsPerVisit: 2,
  /** A gang member who hasn't done the gang's work for this many days is killed by the gang. */
  provideWithinDays: 30,
  /**
   * Gangs know who is rich. On each visit they assume an owner can pay what the
   * business made since the last visit, plus this percentage of the owner's savings.
   */
  savingsSharePercent: 0.1,
} as const;

export const CAREER_RULES = {
  /** A person out of work with less than this many days of living costs saved is struggling. */
  strugglingBelowDaysOfLiving: 3,
  /** The chance, in percent, that a struggling person stops to rethink their life on a given day. */
  rethinkChancePercent: 20,
  /** A gang can run one shop for every this many members. */
  membersPerRacket: 3,
  /** A gang only takes on a recruit if each member would still get at least this many coins a day, or the recruit lets it take on another shop. */
  minSharePerDay: 3,
  /** How many people it takes to start a new gang. */
  foundersNeeded: 3,
  /** Coins a gang keeps back for bribes and lean days before sharing out the rest. */
  reserve: 100,
  /** The chance, in percent, that someone in work weighs their wage against gang life on a given day. */
  temptedChancePercent: 10,
  /** A gang's recent share per member moves by this percentage of the gap each day after a share-out. */
  recentSharePercent: 10,
} as const;

// ---------------------------------------------------------------------------
// LUXURY GOODS (jewellers, silversmiths, gem dealers)
// ---------------------------------------------------------------------------

export const LUXURY_RULES = {
  /** A luxury item costs this many times the town's usual food price. */
  priceMultiple: 10,
  /** The most a luxury store keeps on its shelves. */
  maxStock: 20,
  /** People only spend on luxuries from savings above this many coins. */
  comfortableSavings: 200,
  /** The share of savings above the comfort level that the least ambitious and bold person spends on luxuries each day, in percent. */
  minSpendPercent: 1,
  /** The share of savings above the comfort level that the most ambitious and bold person spends on luxuries each day, in percent. */
  maxSpendPercent: 25,
  /** When a town's luxury stores all average this many times the hiring line in profit each day, a competitor opens in an empty storefront. */
  competitorAtProfitMultiple: 3,
  /** How many luxury stores each kind of town starts with. An empty storefront opens a new one while there are fewer than this. */
  storesPerTown: { rural: 0, suburban: 1, urban: 2 } as Readonly<Record<TownType, number>>,
  /** How far a luxury store's owner moves the price in a day, as a percentage. */
  priceStepPercent: 5,
  /** A luxury store never sells below what the item costs from the factory, plus this percentage. */
  minMarginPercent: 20,
  /** A luxury store never sells above this percentage of the list price. */
  maxPricePercent: 100,
} as const;

// ---------------------------------------------------------------------------
// ADVERTISING
// ---------------------------------------------------------------------------

export const AD_RULES = {
  /** How many days an advertising campaign runs, starting the day after it's bought. */
  days: 7,
  /** How much a campaign multiplies a shop's appeal to customers while it runs. 1.5 means 50% more. */
  boost: 1.5,
  /** A campaign costs this many times the shop's base price. */
  costMultiple: 15,
  /** A shop owner only buys a campaign when they have at least this many times its cost in savings. */
  cashTimes: 1,
  /** The chance, in percent, that a losing shop whose owner can afford it buys a campaign on a given day. */
  buyChancePercent: 20,
} as const;

// ---------------------------------------------------------------------------
// MINES AND FACTORIES (building materials and luxury goods)
// ---------------------------------------------------------------------------

export const MINE_RULES = {
  /** One person can work this many tiles of quarry. */
  tilesPerMiner: 10,
  /** How many units of material one miner digs out each day. Hard, slow work, so wages are a real cost. */
  unitsPerMinerPerDay: 4, // 2026-12-07: was 1. Mines had only one or two miners, so the luxury and brick lines starved.
  /** A mine's store holds this many days of its full dig. */
  storeDays: 3,
  /** What a factory pays a mine per unit, as a percentage of the factory's own luxury price. */
  minePricePercent: 20,
} as const;

export const FACTORY_RULES = {
  /** Finished pieces the owner and each maker make in a day, one unit of material each. */
  goodsPerMakerPerDay: 1,
  /** The most makers a factory takes on. */
  maxMakers: 24,
  /** The most truck drivers a factory takes on. */
  maxDrivers: 2,
  /** A factory holds this many days of material, at its full pace. */
  materialDays: 3,
  /** A factory holds this many days of finished goods, at its full pace. */
  goodsDays: 3,
  /** A factory with more than this many days of unsold goods lets a maker go. */
  overstockedDays: 2,
  /** Days a factory waits after taking someone on before taking on or letting go of another. */
  daysBetweenChanges: 7,
  /** What a store pays a factory per piece, as a percentage of the store's own price. */
  wholesalePercent: 50,
  /** A factory lets a truck driver go after this many days with nothing to carry. */
  idleDaysToLetDriverGo: 2,
} as const;

// ---------------------------------------------------------------------------
// FARMS, WAREHOUSES AND DEPOTS (the food chain)
// ---------------------------------------------------------------------------

export const FARM_RULES = {
  /** One person can work this many tiles of farmland. */
  tilesPerHand: 40,
  /** Food one person working the fields grows in a day. */
  foodPerHandPerDay: 20,
  /** A farm's store holds this many days of its full harvest. 1 (2026-12-07): a farm grows only what it can sell soon, so unsold food stops production. */
  storeDays: 1,
  /** Days to wait after taking on a hand before taking on or letting go another. */
  daysBetweenChanges: 7, // 2026-12-07: was 30. Staffing waited a month between changes, too slow to follow demand.
  /** A farm with more than this many days of its harvest left unsold lets a hand go. */
  overstockedDays: 2,
  /** The most truck drivers a farm takes on. */
  maxDrivers: 2,
} as const;

export const DISTRIBUTOR_RULES = {
  /** What a warehouse pays a farm per item, as a percentage of the warehouse's base price. Farms keep the rest of their price; warehouses keep the gap up to the depot price. */
  farmGatePercent: 20,
  /** Tiles of road one driver covers in a day. */
  roadPerDriverPerDay: 1500,
  /** Items one truck carries on one run. */
  truckLoad: 100,
  /** A run that stays in the warehouse's own town, there and back, in tiles. */
  localRunTiles: 20,
  /** A warehouse holds this many truckloads. 1 (2026-12-07): it buys only what it can move on soon. */
  storeLoads: 1,
  /** The most drivers a warehouse takes on. */
  maxDrivers: 6,
  /** Days to wait after taking on a driver before taking on or letting go another. */
  daysBetweenChanges: 7, // 2026-12-07: was 30. Staffing waited a month between changes, too slow to follow demand.
  /** A warehouse whose trucks left this many drivers' days of road unused lets one go. */
  idleDriversToLetGo: 2,
} as const;

export const DEPOT_RULES = {
  /** What a depot pays a warehouse per item, as a percentage of the depot's base price. 30 (2026-12-07): the warehouse keeps the gap to this from its farm price. */
  buyPercent: 30,
  /** Items one person (the owner included) carts to the shops in a day. */
  itemsPerHandPerDay: 60,
  /** The most food a depot holds. 60 (2026-12-07): about one day of carting for the owner and one hand. */
  store: 60,
  /** The most hands a depot takes on, besides the owner. */
  maxHands: 3,
  /** Days to wait after taking on a hand before taking on or letting go another. */
  daysBetweenChanges: 7, // 2026-12-07: was 30. Staffing waited a month between changes, too slow to follow demand.
  /** A depot lets a hand go only when its whole crew has been idle. */
  idleHandsToLetGo: 4,
} as const;
