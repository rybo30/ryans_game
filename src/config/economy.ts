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
/** How many times the ordinary game's coins the story, creatures and items cost (Real America: 10). */
export const MONEY: { readonly times: number } = { times: 1 };

/**
 * THE FOOD PRICE (2026-12-09). The usual price of one item of food, in coins. Every town, shop and
 * starting business reads its price from here, so change it once to change the whole economy.
 * Links to: TOWN_BASE_PRICES (below), the food chain percentages (FOOD_MARKET_RULES, DISTRIBUTOR_RULES, DEPOT_RULES),
 * food cost per person (WORK_RULES.foodCost), and the chain's even split (farm 25%, warehouse 25%, depot 25%, store 25%; 2026-12-10).
 */
export const FOOD_PRICE = {
  /** Coins for one item of food at its base price: the food industry's starting price (2026-12-10, from the calculator). */
  basePrice: 3,
} as const;

// ---------------------------------------------------------------------------
// THE CHAIN ENGINE (2026-12-10, see src/simulation/chainEngine.ts and docs/ECONOMY_ENGINE.md)
// ---------------------------------------------------------------------------

/**
 * How wages and prices move in every industry, as in the economy calculator (src/economy/economySettings.ts).
 * - A business short of workers raises its wage, if its takings can pay it. One fully staffed lowers it while people
 *   in its county are out of work, or while it loses money. Wages never go below the minimum wage, and have no top
 *   (the user, 2026-12-10): a business only raises them while its takings can pay, so each job's wage is held to what
 *   one worker brings in.
 * - An industry with a link short of workers raises its price; with people out of work it lowers it. Prices stay in
 *   `priceRangePercent` of the starting price, and never so low that a link's worker brings in less than the minimum wage.
 */
export const CHAIN_RULES = {
  /** How far a business moves its wage in a day, in percent of it. */
  wageStepPercent: 2,
  /** Out-of-work people, as a percent of those who could work, above which wages and prices come down. */
  joblessToLowerPercent: 3,
  /**
   * An industry raises its price only when, across the world, its businesses are short by more than this share of the
   * workers they need, in percent (2026-12-10: rising on any one business short kept every price at its top).
   */
  shortToRaisePercent: 3,
  /**
   * The living wage (the user, 2026-12-10): no chain business pays less than a meal at today's food price, a room's rent,
   * and this many coins over, so a full-time worker can always live and save a little. It follows the food price.
   */
  livingWageSpare: 2,
  /** The range an industry's price moves in, in percent of its starting price. */
  priceRangePercent: { min: 50, max: 200 },
  /** How far an industry moves its price in a day, in percent of it. */
  priceStepPercent: 1,
  /** A business staffs for the items it handled over about this many days (smoothed), so one slow day sacks nobody. */
  handledDays: 7,
} as const;

/** One link of an industry's chain, as the game runs it: a kind of business, its share of each coin, and its work. */
export interface ChainLinkRule {
  kind: 'farm' | 'distributor' | 'depot' | 'shop' | 'mine' | 'factory' | 'luxury' | 'builder' | 'mill' | 'workshop' | 'clothing' | 'brewery' | 'tavern' | 'barber' | 'sawmill' | 'joinery' | 'furniture' | 'papermill' | 'press' | 'newsstand' | 'roaster' | 'cafe';
  /** Its share of each coin spent at the till, in percent. An industry's shares add up to 100. */
  sharePercent: number;
  /** Items one worker handles in a day (grows, carries, sells). */
  itemsPerWorker: number;
  /** Where it serves a till from: its own town (falling back to the county), or anywhere in the county. */
  area: 'town' | 'county';
}

/** An industry: its starting price and its chain, from the bottom to the till (the last link). */
export interface IndustryRule {
  id: string;
  price: number;
  links: readonly ChainLinkRule[];
  /**
   * The materials its mines and factories work, where the same kinds of business serve more than one industry: a
   * business is in the industry only if its material is one of these, and a till's coins go only to businesses of its
   * own material (a jeweller's to the gold mines and goldsmiths). Undefined: every business of its kinds.
   */
  materials?: readonly ('gold' | 'silver' | 'gems' | 'stone')[];
  /** What its farms grow, if not food (a farm is in the industry only if it grows this). */
  crop?: 'cotton' | 'grain' | 'timber' | 'pulpwood' | 'coffee';
  /** The most its price may reach, if less than the top of its usual range (never below what pays the living wage). */
  maxPrice?: number;
}

/**
 * Food (the calculator's numbers, 2026-12-10). The bottom of the chain takes the biggest share, so it employs the most
 * people: per 1,000 meals a day, 100 on the farms, 50 in the warehouses, 40 at the depots and 67 in the shops.
 */
export const FOOD_INDUSTRY: IndustryRule = {
  id: 'food',
  price: FOOD_PRICE.basePrice,
  links: [
    { kind: 'farm', sharePercent: 40, itemsPerWorker: 10, area: 'county' },
    { kind: 'distributor', sharePercent: 20, itemsPerWorker: 20, area: 'county' },
    { kind: 'depot', sharePercent: 15, itemsPerWorker: 25, area: 'town' },
    { kind: 'shop', sharePercent: 25, itemsPerWorker: 15, area: 'town' },
  ],
};

/**
 * Luxury goods (the calculator's numbers, 2026-12-10): mines dig gold, silver or gems, factories make them into
 * pieces, and luxury stores sell them. Each store's coins go to the mines and factories of its own line in its county.
 */
export const LUXURY_INDUSTRY: IndustryRule = {
  id: 'luxury',
  price: FOOD_PRICE.basePrice * 10,
  materials: ['gold', 'silver', 'gems'],
  links: [
    { kind: 'mine', sharePercent: 40, itemsPerWorker: 1, area: 'county' },
    { kind: 'factory', sharePercent: 35, itemsPerWorker: 1.2, area: 'county' },
    { kind: 'luxury', sharePercent: 25, itemsPerWorker: 1.6, area: 'town' },
  ],
};

/**
 * Building (2026-12-10): stone quarries (mines of stone) dig it, brickworks (factories of stone) fire it into bricks,
 * and builder firms lay them, a load at a time. The price is what a developer or a repair pays for each load laid.
 * Nothing is stocked: a load laid was dug and fired by the links behind it, so builders never run out of bricks.
 * A quarry hand digs, and a brickworks hand fires, 2 loads a day; a builder lays 1.
 */
export const BUILDING_INDUSTRY: IndustryRule = {
  id: 'building',
  price: 30,
  materials: ['stone'],
  links: [
    { kind: 'mine', sharePercent: 30, itemsPerWorker: 2, area: 'county' },
    { kind: 'factory', sharePercent: 25, itemsPerWorker: 2, area: 'county' },
    { kind: 'builder', sharePercent: 45, itemsPerWorker: 1, area: 'town' },
  ],
};

/**
 * Clothing (the calculator's numbers, 2026-12-10): cotton farms grow it, mills spin it, workshops sew it, and clothing
 * stores sell it.
 */
export const CLOTHING_INDUSTRY: IndustryRule = {
  id: 'clothing',
  price: 5,
  crop: 'cotton',
  links: [
    { kind: 'farm', sharePercent: 35, itemsPerWorker: 7, area: 'county' },
    { kind: 'mill', sharePercent: 25, itemsPerWorker: 9, area: 'county' },
    { kind: 'workshop', sharePercent: 20, itemsPerWorker: 11, area: 'county' },
    { kind: 'clothing', sharePercent: 20, itemsPerWorker: 11, area: 'town' },
  ],
};

/** Taverns (the calculator's numbers, 2026-12-10): grain farms grow it, breweries brew it, and taverns pour it. */
export const TAVERN_INDUSTRY: IndustryRule = {
  id: 'tavern',
  price: 3,
  crop: 'grain',
  links: [
    { kind: 'farm', sharePercent: 30, itemsPerWorker: 12, area: 'county' },
    { kind: 'brewery', sharePercent: 30, itemsPerWorker: 12, area: 'county' },
    { kind: 'tavern', sharePercent: 40, itemsPerWorker: 9, area: 'town' },
  ],
};

/** Barbers (the calculator's numbers, 2026-12-10): a haircut needs nothing but the barber. 5 coins at most (the user). */
export const BARBER_INDUSTRY: IndustryRule = {
  id: 'barber',
  price: 5,
  maxPrice: 5,
  links: [{ kind: 'barber', sharePercent: 100, itemsPerWorker: 3, area: 'town' }],
};

/** Furniture (2026-12-23): forests grow the timber, sawmills cut it, joiners make it up, and furniture stores sell it. */
export const FURNITURE_INDUSTRY: IndustryRule = {
  id: 'furniture',
  price: 20,
  crop: 'timber',
  links: [
    { kind: 'farm', sharePercent: 30, itemsPerWorker: 2, area: 'county' },
    { kind: 'sawmill', sharePercent: 25, itemsPerWorker: 2.4, area: 'county' },
    { kind: 'joinery', sharePercent: 25, itemsPerWorker: 2.4, area: 'county' },
    { kind: 'furniture', sharePercent: 20, itemsPerWorker: 3, area: 'town' },
  ],
};

/**
 * Newspapers (2026-12-23): forests grow the pulpwood, paper mills make the paper, presses print it, and newsstands sell it.
 * Readers hear about rigged votes (see NEWS_RULES).
 */
export const NEWS_INDUSTRY: IndustryRule = {
  id: 'news',
  price: 3,
  crop: 'pulpwood',
  links: [
    { kind: 'farm', sharePercent: 25, itemsPerWorker: 16, area: 'county' },
    { kind: 'papermill', sharePercent: 25, itemsPerWorker: 16, area: 'county' },
    { kind: 'press', sharePercent: 30, itemsPerWorker: 13, area: 'county' },
    { kind: 'newsstand', sharePercent: 20, itemsPerWorker: 20, area: 'town' },
  ],
};

/** Coffee (2026-12-23): coffee farms grow it, roasters roast it, and cafés pour it. It perks a town's workers up (see COFFEE_RULES). */
export const COFFEE_INDUSTRY: IndustryRule = {
  id: 'coffee',
  price: 3,
  crop: 'coffee',
  links: [
    { kind: 'farm', sharePercent: 35, itemsPerWorker: 12, area: 'county' },
    { kind: 'roaster', sharePercent: 25, itemsPerWorker: 16, area: 'county' },
    { kind: 'cafe', sharePercent: 40, itemsPerWorker: 10, area: 'town' },
  ],
};

/** What coffee does for work: in a town drinking a cup a day for everyone who lives there, each chain worker gets this much more done, in percent; less coffee, less of it. */
export const COFFEE_RULES = { mostExtraWorkPercent: 15 } as const;

/**
 * What newspapers do for elections: a voter a gang has beaten into backing its candidate votes as they please after all if
 * they read about it. The chance is the share of the town that buys a paper, at most this, in percent. Stands owned by a
 * gang member, or by the candidate who paid the gang, don't print a word of it.
 */
export const NEWS_RULES = { mostReadersPercent: 60 } as const;

/** Every industry on the chain engine, in the order their tills settle each day. */
export const INDUSTRIES: readonly IndustryRule[] = [FOOD_INDUSTRY, LUXURY_INDUSTRY, BUILDING_INDUSTRY, CLOTHING_INDUSTRY, TAVERN_INDUSTRY, BARBER_INDUSTRY, FURNITURE_INDUSTRY, NEWS_INDUSTRY, COFFEE_INDUSTRY];

/**
 * The industries people spend their wants on whose businesses (all but the farms) open in storefronts. To add another: its
 * rule above, a place here and in INDUSTRIES, its share of wants in SPENDING_RULES, and a name for each new kind of
 * business wherever the type checker asks for one.
 */
export const STOREFRONT_INDUSTRIES: readonly IndustryRule[] = [CLOTHING_INDUSTRY, TAVERN_INDUSTRY, BARBER_INDUSTRY, FURNITURE_INDUSTRY, NEWS_INDUSTRY, COFFEE_INDUSTRY];

export const TOWN_BASE_PRICES: Readonly<Record<TownType, readonly [number, number]>> = {
  rural: [FOOD_PRICE.basePrice, FOOD_PRICE.basePrice],
  suburban: [FOOD_PRICE.basePrice, FOOD_PRICE.basePrice],
  urban: [FOOD_PRICE.basePrice, FOOD_PRICE.basePrice],
};

// ---------------------------------------------------------------------------
// PEOPLE'S DAILY LIFE, WAGES AND WORK
// ---------------------------------------------------------------------------

export const WORK_RULES = {
  /** What one person spends on living each day: food and a roof, in coins. */
  livingCost: 7,
  /** Of the living cost, how much goes on food from the town's shops: a meal at the food industry's starting price. The rest (4) is the roof. */
  foodCost: FOOD_PRICE.basePrice,
  /** What a homeless person spends on living each day. Living rough is cheaper. */
  homelessLivingCost: 2,
  /** The lowest daily wage any owner may pay, in coins. Raised to 12 (2026-12-07) with the higher prices; it is the one place this is set. */
  minimumWage: 8,
  /** A new business can take on its first worker once it has this many days of profit on record (it used to wait the full 30 days, so new shops never hired). 2026-12-07. */
  firstHireAfterDays: 3,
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

/**
 * What a business starts paying, by its kind, in coins a day. A kind that isn't here (none are, in the ordinary
 * game) starts at the minimum wage. Real America fills it in (realAmerica.ts).
 */
export const JOB_PAY: Readonly<Record<string, number>> = {};

/**
 * What people start with in the bank, if not their town's range (townTypes.ts): the middle person's savings and the
 * average, which between them say how unequal people are. Real America sets them. `exceptTowns` always keep their ranges:
 * Tin Street's people are poor whatever the country.
 */
export const STARTING_SAVINGS: { readonly median: number | null; readonly mean: number | null; readonly exceptTowns: readonly string[] } = { median: null, mean: null, exceptTowns: ['tin-street'] };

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
  /** Starting food stock for a new shop, farm, depot, etc. in units. Links to: the owner's cash (startingCashDays). */
  startingStock: 12,
  /** Starting cash for a new food business, in days of its base price. Links to: startingStock. */
  startingCashDays: 4,
  /** How strongly the price drives customers away: a shop at double its base price keeps 1 ÷ (2 to this power) of its appeal. Links to: the shop's price and the owner's pricing rules (SHOP_OWNER_RULES). */
  appealPriceExponent: 2,
  /** How many hands the owner counts as in a farm, warehouse or depot (the owner works the business too). Used when counting who can work the fields, carry the goods, and drive the trucks. */
  ownerHands: 1,
  /** A farm's fields always have work for at least this many hands, however small they are. */
  minFieldHands: 1,
  /** Marta's starting corner shop: the price of its first items, in coins. */
  martaShopPrice: FOOD_PRICE.basePrice,
  /** Marta's starting corner shop: its rent, in coins a day. */
  martaShopRent: 7,
  /** How many customers one person in a shop serves in a day, the owner included (2026-12-07). Customers beyond that are turned away, so busy shops need hands. */
  customersPerPersonPerDay: 40,
  /** Daily rent for a new shop, as a percentage of its base price. 100 means rent equals one item's usual price. Fixed once the shop opens. */
  rentPercent: 100,
  /**
   * Daily rent for a warehouse or depot (the middle links of the food chain), as a percentage of its base price.
   * Lower than the shops' rent, because the middle links keep only a few percent of each item's price.
   */
  middlemanRentPercent: 25,
  /**
   * What the supplier (the depot) charges for each item, as a percentage of the base price.
   * 75 (2026-12-10, the user's even split): farm, warehouse, depot and store each keep 25% of the price.
   * The chain: farm sells at DISTRIBUTOR_RULES.farmGatePercent (25), warehouse at DEPOT_RULES.buyPercent (50), depot at this (75), store at 100.
   */
  supplierCostPercent: 75,
  /** The most items a shop can keep on its shelves. */
  maxStock: 50,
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
  /**
   * The chance, in percent, that on a given day one struggling food shop in a town with too many changes trade (2026-12-23):
   * to something its people would spend enough on, or a supplier the county has room for. See tradesToChangeTo.
   */
  changeTradeChancePercent: 20,
  /** After a business of a kind fails in a town, nobody opens that kind there for this many days (2026-12-10): stops a town opening the same losing business over and over. */
  reopenAfterFailureDays: 90,
  /** A plain shop opens only if the town's people have at least this much food money a day for each shop there would be, counting the new one. 2026-12-07: stops shops opening into towns that can't feed them. */
  foodPerShopToOpen: 40,
  /** How much more likely someone is to take a storefront in their own town than someone from elsewhere. 30 means thirty times as likely: outsiders mostly come where nobody local can afford it. (2026-12-23: was 3, and people from the city, being so many, kept moving out to open kennels and vets in farm towns.) */
  localPreference: 30,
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
  allowancePerDay: WORK_RULES.foodCost + 2, // (2026-12-09: enough to feed a hungry person and leave them 2 coins over; paid only to the hungry.)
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
 * Spending in the new economy (2026-12-10, see src/simulation/spending.ts and docs/ECONOMY_ENGINE.md): everyone buys
 * their needs, and spends a share of what they have above a cushion on wants, so the rich spend the most. The numbers
 * were found with the economy calculator (npm run economy).
 */
export const SPENDING_RULES = {
  /** Of a day's pay left after food and rent, the share spent on wants the same day, in percent, on top of the share of savings below (Real America: most people live on what they earn). */
  wantsPercentOfPay: 0,
  /** Coins a person keeps aside before spending any on wants. */
  cushion: 100,
  /** Of a person's savings (wallet and bank accounts) above the cushion, the share spent on wants each day, in percent. */
  wantsPercentOfSavings: 3, // (the user, 2026-12-10: was 2, as in the calculator; 3 spends down the rich and makes more jobs)
  /**
   * How wants are shared between the industries, in percent (the user, 2026-12-10). An industry not in the game yet
   * gives its share to food until it arrives (`inGame`). (2026-12-23: furniture, newspapers and coffee took theirs from
   * food, jewellery and clothing, which had 40, 20 and 20.)
   */
  wantsSplitPercent: { food: 30, luxury: 15, clothing: 15, tavern: 10, barber: 10, furniture: 8, news: 5, coffee: 7 } as Readonly<Record<string, number>>,
  /** The industries people can spend their wants at today. */
  inGame: ['food', 'luxury', 'clothing', 'tavern', 'barber', 'furniture', 'news', 'coffee'] as readonly string[],
} as const;

/**
 * The wealth tax (2026-12-09, flat, the user's call): once every `everyDays` days, every coin a person holds in their
 * wallet and in their bank accounts pays to the town's council, above a threshold. Businesses, buildings and business
 * tills are not savings, so they are not taxed. Each band taxes only the coins inside it, at its percentage.
 */
export const WEALTH_RULES = {
  /** Coins from `from` upward, up to the next band, pay `percent`. Savings under the first band pay nothing. */
  bands: [
    { from: 1000, percent: 75 },
  ],
  /** How often the wealth tax is collected, in days. */
  everyDays: 30,
} as const;

// ---------------------------------------------------------------------------
// POLICE AND JUSTICE
// ---------------------------------------------------------------------------

export const JUSTICE_RULES = {
  /** The chance, in percent, that a perfectly honest officer arrests someone they saw rob or wreck a place. (60 until 2026-12-27, when every crime was looked into whether anyone saw it or not.) */
  arrestChancePercent: 90,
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
  /** What each bank has of its own when the world is made, to lend. */
  startingMoney: 0,
  /** Everyone keeps this many coins to hand. The rest goes into the bank. (2026-12-08: was 100.) */
  cashOnHand: 300,
  /** Interest a bank pays its depositors each day, in basis points (2 = 0.02%, about 7% a year). Paid from the bank's income, so it can't pay more than it takes in. (2026-12-08.) */
  depositInterestBasisPointsPerDay: 2,
} as const;

/** Loan terms for the player buying into a business or building. */
export const LOAN_RULES = {
  /**
   * Mortgages (Real America): the yearly interest for each of `termDays`, in percent, charged each day on what's still
   * owed. Null: every loan adds `BANK_RULES.interestPercent` at the start, and NPCs borrow the whole price.
   */
  yearlyPercents: null as readonly number[] | null,
  /** With mortgages, an NPC keeps this many payments by after the down payment, or this many if they have no job. */
  keepPayments: 30,
  joblessPayments: 365,
  /** What a developer pays of each load as it's laid, in percent, the bank lending the rest as a mortgage on the finished building. Null: all of it. */
  buildDownPercent: null as number | null,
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

/**
 * Shop rents (the user, 2027-01-01): like homes', they go by how wanted the town's storefronts are. Up `stepPercent` of the
 * usual a day where every one is taken and somebody would open another; down a step where more than `emptyPercent` stand
 * empty; otherwise back toward the usual. Kept in `WorldState.shopRents`. (Steady in the ordinary game: no step.)
 */
export const SHOP_RENT_RULES = { stepPercent: 0, emptyPercent: 10, minPercent: 50, maxPercent: 200 } as const;

export const HOME_RULES = {
  /** What each person living in a home pays for their roof each day, in coins, at the town's usual rent. Living cost minus food cost. */
  roofRent: WORK_RULES.livingCost - WORK_RULES.foodCost,
  /** Rent for a whole home, shared by the people it's built for (Real America). Null: `roofRent` a person. */
  homeRent: null as number | null,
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
  /**
   * Housing on the chain engine (the user, 2026-12-10, from the calculator): this share of every night's rent is upkeep, paid
   * into the county's upkeep pot for its builder firms; the rest goes to the landlord (a person or the council). Someone who
   * owns their home pays the upkeep share and nothing else. Builders lay the pot as loads of upkeep work the next day.
   */
  upkeepSharePercent: 30,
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

/** The vampires who own nearly everything at the start of a new game (the user, 2026-12-30; see vampires.ts). */
export const VAMPIRE_RULES = {
  /** How many of every thousand people are vampires: about 45 in the whole county. */
  perThousand: 55,
  /** The share of all buildings they start with. */
  ownPercent: 85,
  /** The share of the councils' seats they start in. The other vampires live on their rents. */
  politiciansPercent: 50,
  /** They only sell for at least this many percent more than a building is worth (anybody else: MARKET_RULES.sellAbovePercent). Offers stop at offerSpreadPercent, unless they like the buyer. */
  sellAbovePercent: 15,
  /** How evenly it's shared out among them: lower, and the oldest few own far more than the rest. */
  evenness: 6,
} as const;

/** Everybody with cash to spare invests it in buildings, and bids against everybody else (the user, 2026-12-30; see buildingBids.ts). */
export const BUILDING_BID_RULES = {
  /** Anybody with this many coins saved goes looking (the user, 2026-12-30). */
  from: 150,
  /** What they keep back for themselves, in coins. */
  cushion: 50,
  /** The chance each day that someone with that much goes looking, in percent, at middling ambition. */
  looksPercent: 5,
  /** An owner with less than this in savings has to sell what they own (never the home they live in). */
  sellBelow: 25,
  /** The share of their spare cash someone will bid for one building, in percent. */
  bidPercent: 50,
  /** The most anybody bids, as a percentage of what a building is worth. (At 300 it still pays for itself in three months.) */
  mostPercent: 300,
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
  /**
   * A gang's demand at each visit: its cut, a percentage of what that one business earned on each day since the last visit.
   * Days with no earnings (zero or a loss) add nothing, and a visit with nothing to take is skipped.
   *
   * It never goes past the cut that brings in the most (2026-12-23, `bestCut`): beyond it, more owners refuse than the extra
   * is worth. Greedy gangs used to climb to 100% and starve.
   *
   * The cut has no other cap (the user, 2026-12-10, replacing a fixed 10%): a gang bids for members like an employer bids for workers.
   * Each day, a gang with room for more members whose members get less than the living wage where it's based raises its cut a
   * step (the user: gangs prey on the lowest earners); a gang with all the members it needs lowers it a step. Owners refuse more often as the cut grows (see scoreOwnerResponse).
   */
  startingCutPercent: 10,
  /** A gang whose members get more than this percentage over the wage to beat lowers its cut: it pays no more than it must. */
  overWageToBeatPercent: 25,
  /** Whether gangs bid against what jobs really pay, rather than the least one pays, and never ease off for being full (Real America). */
  bidsWithWages: false,
  /** How far a gang's cut moves in a day, in percent of itself (like a wage step). */
  cutStepPercent: 5,
  /** The least and most a gang's cut can be, in percent of earnings (the most is all of them). */
  cutPercent: { min: 1, max: 100 },
  /** An owner is squeezed at most once a day, by anyone (the user, 2026-12-10): a gang that finds them already squeezed today comes back tomorrow. */
  squeezesPerOwnerPerDay: 1,
  /** What a gang reckons a new shop will pay before its first visit (when weighing recruits). 0 since 2026-12-10: the first visit sets it. */
  startingDemand: 0,
  /** The least the player's extortion asks of a business (see extortionDemand). Gangs no longer have a floor (2026-12-10). */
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
  /**
   * How many shops a gang can run for each member. (2026-12-23: it was one shop for every 3 members. A visit takes two of
   * them once every 3 days, so three to a shop left most of a gang idle, and no small town's shop could feed three.)
   */
  racketsPerMember: 2,
  /** A gang only takes on a recruit if each member would still get at least this many coins a day, or the shops the recruit lets it take on would pay their way. */
  minSharePerDay: 3,
  /** How many people it takes to start a new gang. */
  foundersNeeded: 3,
  /** Coins a gang keeps back for bribes and lean days before sharing out the rest. */
  reserve: 100,
  /** The chance, in percent, that someone in work weighs their wage against gang life on a given day. */
  temptedChancePercent: 10,
  /** The chance, in percent, that a gang member weighs their share against honest work on a given day (2026-12-23). */
  goStraightChancePercent: 10,
  /** A gang's recent share per member moves by this percentage of the gap each day after a share-out. */
  recentSharePercent: 10,
} as const;

// ---------------------------------------------------------------------------
// LUXURY GOODS (jewellers, silversmiths, gem dealers)
// ---------------------------------------------------------------------------

export const LUXURY_RULES = {
  /** A luxury item costs this many times the town's usual food price. */
  priceMultiple: 10,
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

// ---------------------------------------------------------------------------
// FARMS, WAREHOUSES AND DEPOTS (the food chain)
// ---------------------------------------------------------------------------

/** Roads between towns, for how far apart they are (see trucking.ts). */
export const ROAD_RULES = {
  /** A road run is counted both ways (there and back), so the trip length is multiplied by this. */
  routeTripFactor: 2,
  /** A run that stays inside one town, there and back, in tiles. */
  localRunTiles: 20,
} as const;

// ---------------------------------------------------------------------------
// COUNTY FOOD, PRINTING MONEY, INVESTMENT, BARGAINS, BANKRUPTCY
// (moved here from the simulation files on 2026-12-09; the values are unchanged)
// ---------------------------------------------------------------------------

/**
 * Investment: how people decide whether to buy a business, and what they
 * offer. Investors look at business values; the value of a business comes
 * from its rent (see MARKET_RULES.valueDaysOfRent, in the simulation).
 * It links to: the bank's interest rate (BANK_RULES), people's savings, and
 * their nerve and ambition traits.
 */
export const INVEST_RULES = {
  /** The yield a building has to promise, in percent of its price a day. Null: what the banks charge, over `valueDaysOfRent`. */
  buildingReturnPercent: null as number | null,
  /** An investor wants this many times the return they'd get from lending money to a bank, because a business can fail. */
  businessRiskMultiple: 8,
  /** The most extra return an investor asks for, in percent a day, when every business is losing money. Scaled down by nerve. */
  riskPremiumPercent: 2,
  /** A seller asks this much more than a business is worth to them, in percent. */
  attachmentPercent: 25,
  /** ...and asks this much more again when they live above the business. */
  homeAttachmentPercent: 25,
  /** Only people with at least this many coins saved look at buying a business. */
  minInvestorSavings: 150, // (the user, 2026-12-30: was 1000, right where the wealth tax starts, so hardly anybody ever got there)
  /** Chance, in percent, that a person with the savings looks around on a given day. Scaled by ambition. */
  lookChancePercent: 5,
  /** An investor keeps at least this many coins after buying. */
  keepAfterBuying: 50,
  /**
   * An NPC who owns no business can buy their first by putting down this share of its price (the user, 2027-01-01), in
   * percent, and paying its seller the rest over `firstLoanDays`, if the payment is no more than `firstLoanProfitPercent` of what
   * the business makes a day. Null: NPCs pay cash.
   */
  firstLoanDownPercent: null as number | null,
  firstLoanDays: 3650,
  firstLoanProfitPercent: 80,
  /** A bidder offers this much under what a business is worth to them, in percent, to get a bargain. */
  bidMarginPercent: 10,
} as const;

/**
 * Councillor bargains: when a gang robs or wrecks a business in the
 * councillor's town, the owner may sell it to the councillor cheaply for a
 * short time.
 * It links to: business values (see INVEST_RULES) and gang activity.
 */
export const BARGAIN_RULES = {
  /** The bargain price is this much under the business's value, in percent. */
  discountPercent: 40,
  /** A bargain stays open for this many days. */
  days: 7,
} as const;

/**
 * Bankruptcy: what happens when a business or its owner can't pay its debts.
 * It links to: savings (people's money in the bank), which pays creditors
 * first; the rest of the debt is written off.
 */
export const BANKRUPTCY_RULES = {
  /** Days after going bankrupt before the owner can open or take on another business. */
  banDays: 60,
  /** True: a business that fails on its own goes bankrupt and its debt is written off. False: the debt passes to the owner to work off. */
  failureIsBankruptcy: true,
  /**
   * A business that has earned nothing (zero or a loss) this many days in a row (the user, 2026-12-10): an NPC owner closes it
   * at the end of that day, and the player may declare it bankrupt. A pit, which earns on one fight night a week, is judged on its
   * total over the same days instead. A business needs this many days on record first, so a new one gets a week's grace.
   */
  losingDaysToClose: 7,
  /** A business must have this many days on record before a losing week counts (a new one is still finding its feet). At most 30, the days an owner remembers. */
  graceDays: 30,
} as const;

// ---------------------------------------------------------------------------
// GANG LEADERS, GUARDS, POLICE, AND THE GANGS' AND OFFICERS' DECISIONS
// (moved here from the simulation files on 2026-12-09; the values are unchanged)
// ---------------------------------------------------------------------------

/**
 * Gang leaders: how members score their leader and how their mood toward
 * the leader moves. The leader is the highest scorer; members turn on them
 * when the gang shrinks.
 * It links to: businesses (owned by members), people's savings, and the
 * gang's mood (see gangLeaders.ts).
 */
export const LEADER_RULES = {
  /** Savings worth one point of a member's leadership score. */
  coinsPerPoint: 100,
  /** Points for each business a member owns. */
  businessPoints: 10,
  /** The mood toward a leader runs from this far against them (the members overthrow them) to this far for them. */
  moodLimit: 10,
  /** The members judge the leader this often, in days (as often as a gang collects), against how the gang was last time. */
  judgeEveryDays: 7,
  /** A change in the gang's income smaller than this, in percent, counts as no change. */
  steadyMoneyPercent: 5,
} as const;

/**
 * A gang boss's orders (see gangBoss.ts; the user, 2026-12-24). An NPC boss's traits pick each one: ambition the squeeze,
 * ruthlessness the refusals, nerve the skim.
 * It links to: a gang's cut (nextCut), punishments (scoreGangResponse) and the members' share (shareTakings).
 */
export const BOSS_RULES = {
  /** A trait below this picks the gentlest order, and above `highTrait` the harshest. */
  lowTrait: 1 / 3,
  highTrait: 2 / 3,
  /** What a gang aims to pay its members, in percent of the wage it has to beat. Its cut moves to match. */
  payPercent: { light: 85, usual: 100, heavy: 120 },
  /** How keen it is to punish a refusal, in percent of the usual. */
  punishPercent: { patient: 50, usual: 100, brutal: 200 },
  /** What the boss takes of each share-out before the members split the rest, in percent. */
  skimPercent: { fair: 0, taste: 10, greedy: 25 },
} as const;

/**
 * Smugglers, the police and gangs' protection (see smugglerProtection.ts; the user, 2026-12-24).
 * It links to: what a store pays a smuggler (BLACK_MARKET_RULES), the fine (JUSTICE_RULES), and the boss's orders:
 * the squeeze sets the fee, and the refusals how often the gang hijacks runs nobody protects.
 */
export const SMUGGLING_RULES = {
  /** How often the police search a run, in percent. Whether they do anything about it is down to their honesty. */
  searchPercent: 30,
  /** What a gang takes of a protected smuggler's sales, in percent. */
  feePercent: { light: 15, usual: 25, heavy: 35 },
  /** How often a gang hijacks an unprotected run in its town, in percent. */
  robPercent: { patient: 5, usual: 12, brutal: 25 },
  /** What the gang pays an officer to find nothing on a protected run. */
  bribe: 10,
  /** How large a likely loss looms, less the smuggler's nerve: the timid count it 1.5 times over, the boldest half. */
  caution: 1.5,
} as const;

/**
 * Cherry-Leaves and Zoom-Dust, the gangs' joke goods (see jokeGoods.ts; the user, 2026-12-24).
 * It links to: gang kitties and so members' shares (CAREER_RULES), and what people have left to spend elsewhere.
 */
export const JOKE_GOODS_RULES = {
  /** People with less ambition than this buy Cherry-Leaves, and people with more nerve than this buy Zoom-Dust. */
  ambitionBelow: 0.2,
  nerveAbove: 0.8,
  /** A customer spends 1 coin a day, and 1 more for every this many coins they have saved, up to the most (the user's limit). */
  savingsPerExtraCoin: 1000,
  mostADay: 25,
  /** Nobody spends what would leave them with less than this in their pocket. */
  keepForFood: 10,
} as const;

/** Strikes and boycotts at one business (the user, 2026-12-25; see simulation/disputes.ts). */
export const DISPUTE_RULES = {
  /** An owner who holds out this many days has won. */
  holdOutDays: 5,
  /** The chance, in percent, that an owner with no nerve at all gives in on any one night (the boldest never do). */
  crackPercentANight: 30,
  /** If they give in, prices fall (or wages rise) by this much; if they hold out, prices rise (or wages fall) by this much. */
  gaveInPercent: 20,
  heldOutPercent: 12,
  /** Then it's back to the going rate after this many days. */
  termsDays: 20,
} as const;

/**
 * Gang wars and alliances (see gangWars.ts; the user, 2026-12-24). Rare, and only over money.
 * It links to: what a gang shares out a day (recentShare), its members' creatures, buyouts of wrecked businesses
 * (POLITICS_RULES), and repairs (which stay at the builders' usual pace).
 */
export const WAR_RULES = {
  /** No war starts before this day: a new player's story comes first. */
  notBeforeDay: 60,
  /** Bosses think about it this often, in days, with about this chance (in percent; more with nerve) when their members get less than this a day. */
  lookEveryDays: 7,
  lookChancePercent: 25,
  hungryBelowShare: 10,
  /** Better-off bosses fight only for customers: a gang selling this many times what theirs does in black-market goods, and this many coins a day more. */
  envyTimes: 1.5,
  leastTrade: 50,
  /** The fewest members a gang attacks with. */
  leastMembers: 2,
  /** How many nearby towns a gang looks for a target in, and how many it could draw allies from. */
  reachTowns: 3,
  allyTowns: 6,
  /** After a war, a gang stays out of others for this long. */
  peaceDays: 60,
  /** From the declaration to the first night's fighting. */
  warningDays: 4,
  /** The first side to win this many nights wins the war. */
  nightsToWin: 3,
  /** What a member is worth in a fight, in creature levels. */
  memberStrength: 8,
  /** Turf is valued at this many days of what its gang brings in, and fighting at this much a member. */
  prizeDays: 60,
  costPerMember: 40,
  /** A boss attacks only with at least this chance of winning. */
  leastChance: 0.55,
  /** Allies: the most a side can have, the share of the turf each gets, the share offered by a side that's losing, and the odds at which a side stops asking. */
  mostAllies: 2,
  sharePercent: 25,
  desperateSharePercent: 40,
  comfortableChance: 0.75,
  /** A boss won't help someone they feel this badly about. */
  wontHelpBelow: -30,
  /** Buying an attacker off costs this share of what the turf is worth, and at least this. A nervous boss pays when their chances are below this. */
  tributePercent: 15,
  leastTribute: 50,
  payOffBelowChance: 0.35,
  /** Each night wrecks this share of the town's businesses, at least and at most this many. */
  wreckPercentANight: 15,
  leastWrecksANight: 2,
  mostWrecksANight: 8,
  /** Who bids for the ruins once politicians have passed: this ambitious, this many of the richest. */
  developerAmbition: 0.6,
  developersBidding: 3,
  /** The player: the most creatures they face, how much a win strengthens their side that night, and what it does to their name. */
  mostFoes: 4,
  playerBoost: 1.5,
  fightNotoriety: 5,
  /** What the attackers want to leave an owner's businesses alone, in percent of what repairing them would cost. */
  sparePercent: 50,
} as const;

/**
 * Politics inside a gang: elections, threats for votes and coups (see gangElections.ts; the user, 2026-12-24).
 * It links to: a member's leadership score and the boss's mood (LEADER_RULES), the boss's skim (BOSS_RULES), and
 * relationships (from -100 to 100).
 */
export const GANG_POLITICS_RULES = {
  /** How often a gang votes for its boss, in days (like the towns). */
  voteEveryDays: 50,
  /** The most members who stand against the boss (the player besides). */
  challengers: 2,
  /** How ambitious a member must be to stand, or to plot. */
  ambitionToStand: 0.5,
  /** A vote's pull: 1, plus up to this much for strength, for love (or minus it for hate), and for the boss's mood. */
  strengthWeight: 2,
  loveWeight: 2.5,
  moodWeight: 1.5,
  /** What the members make of a boss's skim when they vote. */
  skimAppeal: { fair: 0.5, taste: 0, greedy: -0.75 },
  leastAppeal: 0.1,
  /** A ruthless candidate leans on this many members, whose nerve is below `timidNerve`. */
  leansPerCandidate: 2,
  timidNerve: 0.5,
  /** The player leaning on a member: a member of no nerve always gives in, and the boldest this much less often. */
  leanNerve: 0.8,
  leanNotoriety: 5,
  /** What leaning on someone does to how they feel about you. */
  leanedOn: -20,
  /** An NPC plots once the members' mood toward the boss is this low, with this chance a night, if they have the nerve. */
  coupMood: -3,
  coupChancePercent: 5,
  coupNerve: 0.6,
  /** Taking sides in a coup, in relationship points: a point of mood, of skim appeal, and being leaned on; strength counts up to the limit. */
  coupMoodWeight: 6,
  coupSkimWeight: 20,
  coupLean: 30,
  coupStrengthLimit: 20,
  /** The most creatures the player faces in a coup. */
  coupMostFoes: 6,
  coupNotoriety: 15,
  /** How a coup leaves people feeling about the player: the boss, those who backed a winner, and those who stood by the boss. */
  toppled: -60,
  backedWinner: 15,
  opposed: -15,
} as const;

/**
 * Guards: a shop can hire a guard beast to stop gang collectors.
 * It links to: an owner's savings (affordTimes) and the gang's own pressure.
 */
export const GUARD_RULES = {
  /** An owner who is being squeezed buys a guard when their savings are at least this many times the guard's price. */
  affordTimes: 2,
  /** An owner nobody is squeezing buys a guard anyway, this many times as keen, in percent (the "luxury" rule). */
  unthreatenedKeennessPercent: 10,
  /** The experience a guard of the player's gets from each day on its feet at its post, besides what it learns from fights (2026-12-25). */
  dutyExperience: 4,
  /**
   * A gang turned away this many times running from one of the player's businesses brings hired muscle the next time: a
   * creature this much of the guard's level, in percent. (Measured 2026-12-25: gangs' own creatures rarely pass level 10,
   * so a level 15 guard never lost.)
   */
  grudgeAfter: 3,
  musclePercent: [85, 110],
} as const;

/**
 * Police protection: a corrupt or honest officer can take money from a shop
 * to keep gangs away. Owners pay the officer or the gang.
 * It links to: how much owners trust the officer, and the gang's own
 * demands (GANG_RULES, and the decision weights below).
 */
export const POLICE_RULES = {
  /** What the officer charges an owner each time the gang comes to collect. */
  protectionFee: 40,
  /** A gang offers the officer this much more, in percent, than the owner pays. */
  bribeMarkupPercent: 25,
  /** How much trust an owner loses when the officer they paid lets the gang in. */
  trustLostPerBetrayal: 0.4,
  /** How much trust an owner gets back for each visit they don't pay the officer. */
  trustRegainedPerVisit: 0.1,
  /** Owners prefer paying the law to paying criminals, by this factor, when they trust the officer. */
  preferenceForPolice: 1.5,
} as const;

/**
 * Police staffing: how many officers each town has, what they earn, and how
 * they are promoted.
 * It links to: town population (residents), the council's money to pay
 * salaries (see POLICE_PAY and COUNCIL_RULES), and bribes taken.
 */
export const STAFFING_RULES = {
  /** One officer for every this many residents, with at least one officer in any town that has people. */
  residentsPerOfficer: 20,
  /** Each day, a jobless or working person in a short-staffed town takes the job with this chance, in percent. */
  joinPercent: 3,
  /** An officer's salary a day at rank 0, paid by the council. Set in POLICE_PAY. */
  salary: POLICE_PAY.officerSalaryPerDay,
  /** Extra salary a day for each rank above 0. */
  rankRaise: 4,
  /** The highest rank an officer can reach. */
  maxRank: 2,
  /** Bribes taken to reach rank 1. Each later rank needs this many more (so 5, then 15 in total for rank 2). */
  bribesPerRank: 5,
} as const;

/**
 * Gang decisions: how a gang picks its collectors, how owners respond to
 * a demand, and how the gang responds to what the owner does. These are
 * the weights behind those choices (a bigger weight is more likely).
 * It links to: GANG_RULES (demands and visits), and each owner's recent
 * income (the "burden" of a demand: how much of the owner's profit it takes).
 */
export const GANG_DECISION_RULES = {
  /** Base weight for a member being picked to collect; their nerve adds to it. */
  collectorBaseWeight: 0.2,
  /** Punishments counted toward fear (a gang that has punished more is more feared). */
  fearCap: 3,
  /** Owner paying: base value of paying, before the burden is taken off. */
  payBase: 4,
  /** Owner paying: the burden at which paying stops being worth it (above this, pay value is 0). */
  payBurdenLimit: 1.25,
  /** Owner refusing: base value of refusing. */
  refuseBase: 0.5,
  /** Owner refusing: how much a heavier burden pushes toward refusing (multiplied by burden squared). */
  refuseBurdenWeight: 4,
  /** Gang after being paid: how keen it is to ask for more, scaled by room left in the owner's profit. */
  raiseWeight: 4,
  /** Gang after being paid: base value of keeping the demand as it is. */
  keepBase: 1,
  /** Gang after being paid: how much a heavy burden makes it content to keep things as they are. */
  keepBurdenWeight: 2,
  /** Gang after a refusal: how much it's willing to lower a demand that's too heavy. */
  lowerWeight: 4,
  /** Gang after a refusal: base value of punishing the owner, before each refusal in a row adds to it. */
  punishBase: 2,
  /** A gang punishes with "stole all" (not half) when it has been refused this many times in a row. */
  stealAllAtStrike: 2,
  /** A gang that steals half takes 1 ÷ this of the owner's stock, rounded up. */
  stealHalfDivisor: 2,
} as const;

/**
 * Police decisions: whether an officer takes a bribe, and whether a gang
 * offers one when an officer turns it away. These are the weights behind
 * those choices.
 * It links to: GANG_RULES (what the gang can afford), the bribe offer
 * (POLICE_RULES.bribeMarkupPercent), and each officer's ruthlessness trait.
 */
export const POLICE_DECISION_RULES = {
  /** A gang that can afford it and expects to squeeze more than the bribe costs scores a bribe at this weight. */
  bribeWeight: 3,
  /** A gang that doesn't bribe scores backing off at this weight. */
  backOffWeight: 1,
  /** An officer's score for accepting a bribe: how much it beats the owner's fee, times this... */
  bribeTemptationWeight: 3,
  /** ...times this again, so a tempting bribe is taken more often. */
  bribeTemptationMultiplier: 8,
  /** ...and the officer's ruthlessness, raised to this power (so only ruthless officers take bribes often). */
  ruthlessnessExponent: 3,
  /** An officer's score for refusing a bribe. */
  bribeRefuseWeight: 3,
} as const;

// ---------------------------------------------------------------------------
// PIT FIGHTS, THE COLOSSEUM, BETTING, ELECTIONS, PLATFORMS, VOTING AND GANG VISIT TIMING
// (moved here from the simulation files on 2026-12-09; the values are unchanged)
// ---------------------------------------------------------------------------

export const PIT_RULES = {
  /** What a seat costs on fight night (the pit's price). */
  admission: 3,
  /** What each fighter puts in; the winner takes both. */
  entryFee: 10,
  /** An owner enters with savings of at least this many entry fees. 0: everyone (2026-12-08: all creature owners fight in the pits). */
  entrySavingsTimes: 0,
  /** The chance, in percent, an owner with a creature on its feet enters. 100: all of them (2026-12-08). */
  enterChancePercent: 100,
  /** A creature (NPCs’; the player keeps theirs) that loses this many bouts in a row goes back to the wild (2026-12-08)... */
  defeatsToLeaveWild: 2,
  /**
   * ...if it's below this level (the user, 2026-12-31: champions stay, so strong creatures add up). 0: none ever leave; but then
   * half the catchers and breeders (creature stores now) go out of business, with nobody needing a new creature (2 worlds, 3 years).
   */
  leavesBelowLevel: 10,
  /** The most bouts on one fight night (40 since 2026-12-08, so most owners fight). */
  boutsPerNight: 40,
  /** The pit's cut of every betting pool, in percent: always 5 (the user's call, 2026-12-05). Pits earn from admission and tickets. */
  cutPercent: 5,
  /** The chance, in percent, someone with spare savings comes to watch. */
  attendChancePercent: 40, // (2026-12-08: was 25.)
  /** Fighters and crowds come from the pit's town and this many nearest. */
  nearbyTowns: 2,
  /** A town gets a pit only with at least this many people owning a creature (0: any town may open one, the user's call 2026-12-05). */
  ownersToOpen: 0,
  /**
   * The house stable (the user, 2026-12-20): a pit that exists when the world
   * is made starts with its owner keeping these creatures (kind, level), who
   * fight the player when nobody else nearby will.
   */
  houseStable: [
    { speciesId: 'cragboar', level: 4 },
    { speciesId: 'cinderfox', level: 6 },
    { speciesId: 'mosacroc', level: 9 },
  ],
  /** Spectators one pair of hands sees to on a fight night before the pit wants help. */
  crowdPerHand: 30,
  maxStaff: 3,
  daysBetweenChanges: 7,
  idleToLetGo: 45,
} as const;

/**
 * The fighters' ladder (the user's design, 2026-12-05). A fighter's place is
 * a rung, from 0 (the bottom) to `topRung`. Five wins in a row raise them a
 * rung; three losses in a row drop them one. Each rung widens where they
 * fight: their own town and its nearest towns (`reachTowns`, the last rung
 * is the whole county). The Colosseum takes only top-rung fighters, unless
 * there aren't enough of them. No creature's level is needed.
 */
export const LADDER_RULES = {
  winsToRise: 5,
  lossesToFall: 3,
  /** Nearest towns a fighter draws from, by rung (Infinity: every town). */
  reachTowns: [2, 5, Infinity] as readonly number[],
  topRung: 2,
  /** The fewest top-rung fighters the Colosseum takes before it takes anyone from the county (by level). */
  colosseumMinimum: 2,
} as const;

/** A rung's seats: rural pits 50, suburbs 100 to 300 (a fixed number per town, see pitSeats), other city pits 300. */
export const PIT_SEATS = { rural: 50, suburbanMin: 100, suburbanMax: 300, city: 300 } as const;

/**
 * The colosseum: the same fights as a pit, bigger (the user's design, 2026-12-04).
 * 500 people in three tiers: standing room for anyone who can pay, seats
 * for the comfortable, boxes for the rich. Each tier's admission is the
 * pit's price times its multiple.
 */
export const ARENA_RULES = {
  standing: 300,
  seats: 150,
  boxes: 50,
  /** Savings needed to take a seat, and a box. */
  seatSavings: 400,
  boxSavings: 3000,
  /** Admission as a multiple of the pit's price, by tier. */
  multiple: { standing: 1, seats: 2, boxes: 5 },
} as const;

/**
 * How much people bet at the pits (the user, 2026-12-04). Anyone, the player
 * included, bets a stake of at least `minStake` coins and at most
 * `maxSavingsPercent` of their savings. An NPC's stake is a share of their
 * savings that rises with their recent results: after a run of wins they
 * bet more, after losses less, from `minSavingsPercent` to the cap. A
 * person whose minimum stake would be more than the cap can't bet.
 */
export const BET_RULES = {
  minStake: 10,
  minSavingsPercent: 1,
  maxSavingsPercent: 75,
  /** An even record bets this share of savings, in percent. */
  basePercent: 15, // (2026-12-08: was 10.)
  /** Each win in a row multiplies the share by this, and each loss in a row divides it. */
  perResultFactor: 1.6,
  /** The record counts at most this many results either way. */
  maxStreak: 5,
} as const;

export const ELECTION_RULES = {
  /** Days from one election to the next, for each town and for the county. */
  everyDays: 50,
  /** The day in each cycle on which the county's Federal election falls. */
  federalCycleDay: 25,
  /** One council seat for every this many buildings in a town (at least one seat). Matches the seats the world starts with (worldGenerator.ts). */
  buildingsPerSeat: 12,
} as const;

export const PRESIDENT_RULES = {
  /** The chance, in percent, that a mayor of average ambition runs for President. Ambition scales it, as for a council. */
  mayorRunPercent: 40,
  /** The most mayors who run at once (the President and the player are on top of this). */
  maxMayors: 3,
  /** An NPC candidate splits their bribes between as many gangs as can each get at least this much. */
  smallestShare: 50,
} as const;

/** The County President's special taxes and what they pay for (the user's design, 2026-12-23; see presidentTaxes.ts). */
export const PRESIDENT_TAX_RULES = {
  /** A kind of business is doing extra well when it makes at least this percentage of what the average business makes. */
  boomPercent: 150,
  /** ...and at least this many coins a day each. */
  leastProfit: 5,
  /** The rates a special tax can be set at, in percent of a business's profit. */
  rates: [10, 20, 30],
  /** The most kinds an NPC President taxes at once. */
  mostTaxes: 3,
  /** At this ruthlessness, an NPC President leaves their own line of business alone. */
  sparesOwnRuthlessness: 0.5,
  /** How often an NPC President looks at the taxes again, and the news reports them, in days. */
  reviewDays: 10,
  /** The President's own cut of what the taxes raise, in percent. The rest is spent on the people. */
  presidentPercent: 25,
  /** What a hungry person gets over the price of a meal, in coins. */
  overAMeal: 2,
  /** Work is short when at least this percentage of people have none: welfare then goes to jobs, not an allowance. */
  joblessPercent: 3,
  /** The most welfare's daily allowance gives one person, in coins. */
  mostAllowance: 10,
} as const;

/** The toxic cloud and the towns it empties (the user's design, 2026-12-23; see toxicCloud.ts). */
export const CLOUD_RULES = {
  /** The share of a town that gets out alive, in percent, and the fewest who do. */
  survivorPercent: 8,
  leastSurvivors: 2,
  /** Frightened owners sell a wrecked business for this fraction of its bargain price (one part in...). */
  scareDivisor: 2,
  /** What a ruined building goes for, in percent of the council's usual price: from its owner, and from the council. */
  ownersPercent: 20,
  councilPercent: 10,
  /** The most of their savings the buyer spends on any one thing, in percent. */
  spendPercent: 50,
  /** Days until the air is clear and newcomers move in, one a day, until the town is as big as it was. */
  clearsAfterDays: 7,
} as const;

/** Adverts in elections (the user's design, 2026-12-23; see electionAds.ts). */
export const ELECTION_AD_RULES = {
  /** The most voters adverts can ever reach, in percent, however much is spent. */
  mostReachPercent: 80,
  /** Coins for each voter that reach half as many as that. */
  coinsPerVoterForHalf: 5,
  /** How much warmer a voter who saw them feels about the candidate, in relationship points (which run from -100 to 100). */
  warmth: 100,
  /** An NPC candidate buys adverts if they're at least this ambitious (0 to 1) and have at least this much, in coins. */
  ambition: 0.5,
  leastWealth: 60,
  /** ...spending this percentage of what they have, and up to this much more the more ambitious they are. */
  sharePercent: 5,
  shareAmbitiousPercent: 15,
  /** A town with no media company in its county gets one opening when an election is at most this many days off. */
  opensBeforeVoteDays: 10,
} as const;

export const DECISION_RULES = {
  /** The chance, in percent, that an ordinary adult with average ambition stands in a town's election. Ambition scales it: runPercent times (0.5 + ambition). */
  runPercent: 5,
  /** People with less than the town's median savings are this many times as likely to stand. */
  poorRunFactor: 1.5,
  /** Gang members and police are this many times as likely to stand: winning is a way out. */
  wayOutRunFactor: 2,
  /** A candidate bids only if they are at least this ruthless (0 to 1). */
  bribeRuthlessness: 0.4,
  /** A candidate bids only with at least this much savings, in coins. */
  minBribe: 100,
  /** A bid is this share of savings, plus this much per unit of ruthlessness. */
  bidShareBase: 0.1,
  bidShareRuthless: 0.3,
} as const;

export const PLATFORM_RULES = {
  /** Sales tax every candidate campaigns on when the town is short of money: this at a treasury of 0, falling to half of it at its reserve target. */
  shortTaxAtEmpty: 10,
  shortTaxAtTarget: 5,
} as const;

export const VOTING_RULES = {
  /** A candidate's appeal to voters: 1, plus their savings in thousands, capped at this many thousands. */
  appealCapThousands: 10,
} as const;

/** When the first visit of the day starts, and how far apart they are. */
export const VISIT_TIMING = { firstAt: 0.25, spacing: 0.06, lastAt: 0.6, membersWhoCome: 2 } as const;

// ---------------------------------------------------------------------------
// CATCHERS, KENNELS, VETS, CREATURE STORES, CREATURE OWNERS, CLINICS AND CREATURE EXPERIENCE
// (moved here from the simulation files on 2026-12-09; the values are unchanged)
// ---------------------------------------------------------------------------

export const CATCHER_RULES = {
  /** Trips into the grass a day. */
  tripsPerDay: 2,
  /** The chance, in percent, of catching something on a trip with store food. */
  catchPercentWithFood: 40,
  /** ...and with only scraps. */
  catchPercentWithScraps: 20,
  /** The level of what they catch: wild creatures near town (see wildCreatures.ts). */
  catchLevel: 4,
  /** The most unsold creatures a catcher keeps; with this many they stay home. */
  maxKept: 3,
  /** The most catchers a town supports. */
  maxPerTown: 4,
  /** Besides their own, how many of the nearest towns' creature stores people will buy and sell creatures at. */
  nearbyTowns: 3,
  /** A catcher with less than this (the price of a food) may give it up... */
  giveUpBelowCoins: 1,
  /** ...with this chance, in percent, on a given day. */
  giveUpChancePercent: 20,
  /** A catcher whose hands are full with nowhere to sell waits for the pens to empty, giving up with this chance a day. */
  stuckGiveUpChancePercent: 5,
  /** A worker only leaves a job for catching when a creature store within reach has at most this many creatures in its pens (it's short of stock). */
  shortOfStockAtMost: 3,
} as const;

export const KENNEL_RULES = {
  /** A new kennel's fee: coins a day for each creature it boards. */
  usualFee: 1,
  /** An NPC owner never asks more than this a day. */
  maxFee: 10,
  /** How often an NPC owner reviews the fee, in days. */
  priceReviewDays: 30,
  /** Creatures one pair of hands (the owner's, or a worker's) looks after before the kennel wants help. */
  boardersPerHand: 40,
  /** The most people a kennel takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many creatures' worth of looking after went unused. */
  idleToLetGo: 60,
  /** Besides their own town, people look this many nearest towns away for a kennel. */
  nearbyTowns: 3,
} as const;

/** Tree companies: what clearing land costs, and how fast it goes (the user, 2026-12-31). See treeCompanies.ts. */
export const TREE_RULES = {
  /** Trees one person fells in a day, the owner included. */
  treesPerHand: 10,
  /** What the landowner pays for each tree, in coins (a lot has 135). */
  pricePerTree: 3,
  /** Of what a farm or mine like it makes, the share someone counts on when deciding whether land is worth clearing, in percent: it's a risk, and it takes a while. */
  profitCountedPercent: 50,
  /** Lots one county can have on the go at once, being cleared or built on. */
  lotsAtOnce: 1,
  /** Days after a farm or mine goes up on cleared land before its county clears more: time for the newcomer to show whether there was work for it. */
  settlingDays: 60,
} as const;

/** How NPCs' creatures grow without fighting (the user, 2026-12-31): level 99 in about 20 years with training. See trainingSimulation.ts. */
export const TRAINING_RULES = {
  /** A creature learns by itself once every this many days, and can have one session as often. */
  daysApart: 3,
  /** The experience each NPC's creature picks up by itself every `daysApart` days. */
  freeExperience: 1,
  /** The experience a session teaches. */
  sessionExperience: 1,
  /** A new training company's fee for one creature's session, in coins. */
  usualFee: 3,
  /** An NPC owner never asks more than this a session. */
  maxFee: 15,
  /** How often an NPC owner reviews the fee, in days. */
  priceReviewDays: 30,
  /** Someone sends one creature for every this many sessions their savings would pay for. */
  sessionsInHand: 100,
  /** Creatures one pair of hands teaches in a day before the company wants help. */
  creaturesPerHand: 15,
  /** The most people a training company takes on, besides the owner. */
  maxStaff: 4,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many creatures' worth of teaching went unused in a day. */
  idleToLetGo: 20,
  /** One opens in a town with none in reach (as far as people go for a kennel, KENNEL_RULES.nearbyTowns) once this many people there own a creature. */
  ownersToOpen: 20,
} as const;

export const VET_RULES = {
  /** What a visit costs: every creature the customer has, healed fully. */
  fee: 2,
  /** Customers one pair of hands (the owner's, or a worker's) sees to in a day before the vet wants help. */
  customersPerHand: 10,
  /** The most people a vet takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many customers' worth of time went unused in a day. */
  idleToLetGo: 15,
  /** A creature heals this share of its full health a day on its own, in percent (at least 1 point). */
  restHealPercent: 10,
} as const;

export const CREATURE_STORE_RULES = {
  /** Customers one pair of hands sees to in a day before the store wants help. */
  customersPerHand: 15,
  /** The most people a store takes on, besides the owner. */
  maxStaff: 2,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many customers' worth of time went unused in a day. */
  idleToLetGo: 20,
  /**
   * Competition (the user, 2026-12-31: creature stores earned 20 times what a food shop did). When every creature store in a
   * town averages this many times the hiring line in profit each day, an empty storefront there may open as another,
   * as long as each, sharing the customers, would still have enough to keep one pair of hands busy (`customersPerHand`)...
   */
  competitorAtProfitMultiple: 20,
  /** ...with this chance, in percent, so other trades still get storefronts. The town's stores share its customers out evenly. */
  competitorOpensPercent: 50,
  // Buying and selling creatures (the user, 2026-12-31; breeders did it before).
  /** What the seller of a creature gets, in percent of its list price: paid at once for a cheap one, or when a dear one on display sells. */
  buysAtPercent: 75,
  /** A store buys outright a creature with a list price up to this (level 19). A dearer one goes on display for its owner. */
  cashUpToPrice: 250,
  /** The most creatures of its own a store holds, and the most it has on display for other people. */
  pens: 6,
  displaySpaces: 3,
  /** It asks this many percent more for its own creatures for each empty pen. */
  emptyPenPercent: 5,
  /** An NPC takes their creature home after this many days on display with no buyer. The player's stays until they take it back. */
  displayDays: 30,
} as const;

/** What the things people buy for their creatures do (the user, 2026-12-31; names and prices are in creatures/items.ts). */
export const ITEM_RULES = {
  bandageHealth: 5,
  patchHealth: 15,
  /** A Training Treat's experience. It does nothing from the top level up: the rest has to be earned. */
  treatExperience: 10,
  treatTopLevel: 50,
  /** How many of the opponent's turns a Tourniquet holds for. */
  tourniquetTurns: 2,
  /** The share of attacks a Shuffle Truffle makes miss, and how much harder Cold Cuts make a creature hit, in percent. */
  dodgePercent: 25,
  strongerPercent: 25,
} as const;

/** What NPCs spend on their creatures beyond food: each thing only if it costs at most this share of their savings, in percent. */
export const ITEM_SHOPPING_RULES = {
  healingSharePercent: 20,
  /** Training Treats and what the pits sell are extras, for people with plenty. */
  extrasSharePercent: 5,
  /** The chance a day, in percent, that the most ambitious owner buys a treat; the least ambitious never do. */
  treatChancePercent: 10,
  /** The chance, in percent, that the most ambitious fighter takes something before a bout. */
  pitChancePercent: 50,
  /** Worth a Full Revive from this level. */
  fullReviveFromLevel: 20,
} as const;

export const CREATURE_OWNER_RULES = {
  /** Savings above the comfortable line (see luxurySimulation.ts) it takes to want each creature after the first. */
  savingsPerCreature: 500,
  /** The most of their savings, in percent, someone would spend in a year boarding creatures beyond the 6 they carry. */
  boardBudgetPercent: 5,
  /** How keen anyone is to buy a pet, as a multiple of the chance from their savings (2026-12-08: pets should be a real outlet for spare money). */
  keenness: 3,
  /** Gang members are this many times as keen again. */
  gangKeenness: 2,
  /** Each full 25 points of ambition (0 to 100) wants one more pet on top of what their savings allow. */
  ambitionPerExtraPet: 25,
  /** Someone with less than this in all may sell their best creature, if it's at least this level, with this chance a day in percent (the user, 2026-12-31). Gang members never do. */
  sellBelowSavings: 50,
  sellFromLevel: 10,
  sellChancePercent: 20,
  /**
   * How often the least caring owner buys what a creature could do with on a given day, in percent; the most caring always does. The
   * ambitious are quickest with food, the cautious with medicine, the kind with revives (see ownerShopping.ts).
   */
  leastCarePercent: 30,
  /** The chance, in percent, that someone's creature gets hurt in a scuffle on a given day. */
  scuffleChancePercent: 3,
} as const;

export const CLINIC_RULES = {
  /** The base price of a clinic's practice (the visit fee is set by the vet itself). */
  basePrice: 8,
  /** The council's money put into the clinic's till when it opens, so its first rent and wages don't leave it short. */
  openingCash: 50,
} as const;

/**
 * How creatures grow (the user, 2026-12-03, "start simple"): the winner of
 * a fight gets 30% of the damage it did to the loser's health as
 * experience, and going from level L to L + 1 takes L experience. Two level
 * 50 creatures: the winner did 50 damage, gets 15, and needs 50 to reach
 * 51. Levels run from 1 to 99. A level is also a point of max health, so a
 * creature that levels up gains that point of health too, and a point of
 * attack (the user, 2026-12-03: attack goes up by 1 with each level, so the
 * two keep pace; something more dynamic can come later).
 */
export const EXPERIENCE_RULES = {
  /** The share of the damage done that the winner gets as experience, in percent. */
  sharePercent: 30,
  /** No creature goes above this level. */
  maxLevel: 99,
} as const;

/** What each town remembers for its paper, its gossips and the traces in its streets (townStories.ts). */
export const STORY_RULES = {
  /** The most stories a town keeps from one day. */
  perTownADay: 4,
  /** One day in this many, a gang's Cherry-Leaves and Zoom-Dust sales are worth a story. */
  jokeGoodsOneIn: 12,
  /** How many days a story is remembered. */
  keptDays: 3,
};

/**
 * The uprising (the user, 2026-12-27): own too much of the county and its people take it back. Judged on the share of
 * all businesses, not on wealth: in a long-running world no townsperson came near this, but one was richer than the player.
 */
export const UPRISING_RULES = {
  /** From this share of all businesses, people start to talk. */
  murmurPercent: 20,
  /** From this share, they come for them... */
  triggerPercent: 25,
  /** ...as long as it's at least this many (a quarter of a tiny world is only a shop or two). */
  minBusinesses: 10,
  /** Days from the first grumbles to the mob. */
  graceDays: 2,
  /** Days until the mob is back after it loses a fight. */
  returnDays: 3,
  /** What the player is left with, as a share of all businesses: if they sign without a fight, and if they lose one. */
  keepIfSigned: 15,
  keepIfLost: 10,
  /** What each business is signed away for. */
  price: 1,
  /** How much more someone given a business likes whoever signed it over without a fight. */
  thanks: 20,
  /** How many people come, and how many creatures they bring; each time they're beaten they bring one more, up to 6, and stronger by this share. */
  people: 4,
  creatures: 4,
  strength: 1.05,
  strongerEachTime: 0.17,
} as const;

/** What the police see, and what the player can do about it (the user, 2026-12-29; witness.ts, playerPolice.ts). */
export const ASSASSIN_RULES = {
  /** What a gang asks: this many days of a room's rent where the target lives, whoever they are (the user, 2026-12-27: about what it costs in real life). */
  rentDays: 60,
  /** The assassin's part of that, in percent, paid first. The gang keeps the rest. */
  sharePercent: 50,
  /** The assassin's cut of what the target had, in percent, on top of their part of the price (the user, 2026-12-27). */
  cutPercent: 10,
  /** The chance, in percent, that the target sees them coming, and it's a fair fight... */
  spottedPercent: 35,
  /** ...and otherwise how much health the target's creatures start with, in percent, from and to. */
  ambushHealthPercent: [25, 50],
  /** The coins the player is left with. */
  playerKeeps: 100,
  /** The gang makes sure an assassin sent for the player has at least this many creatures, this strong beside the player's best, in percent. */
  lentPercent: [105, 100, 100, 95],
  /** With an officer about they put it off, a day at a time, and give up after this many. */
  givesUpAfterDays: 6,
  /** The chance, in percent, that an officer comes round the corner just as they go for it. */
  caughtPercent: 10,
  /** The chance, in percent, that a caught or beaten assassin says who sent them (the player's always does). */
  talksPercent: 50,
  /** The fine for it, and for having it done, in coins. */
  fine: 300,
  /** Whoever lives through one is left alone this many days; the player for longer. */
  safeDays: 20,
  playerSafeDays: 10,
  /** Whoever has killed for money is known for it from then on: the most notorious there is, wearing off by 1 only every this many days (the player's, by 1 every day: the user, 2026-12-27)... */
  fadesEveryDays: 10,
  playerFadesADay: 1,
  /** ...and a media campaign always does something, but only this much of what it would for anybody else, in percent. */
  cleansPercent: 25,
  /** Somebody this fond of the dead turns on the killer, this much. (Short of `hatred`: only learning who paid sends them to a gang about it. At -40, feuds fed themselves, and killings quadrupled in 200 days.) */
  fondOf: 30,
  killedMyFriend: -25,
  /** The closest this many go looking for them, for this many days, each with this chance a day of finding them, in percent. */
  mostAvengers: 2,
  looksForDays: 20,
  findsPercent: 15,
  /** How they feel about the player afterwards, on top: having been told who paid, and not having been. */
  toldMe: 25,
  wouldntSay: -20,
  /** An assassin at least this ruthless, whose target turned out to be worth this much, may think a tenth isn't enough, with this chance, in percent, and go back for whoever hired them... */
  greedyFrom: 0.4,
  filthyRich: 1500,
  greedPercent: 50,
  /** ...this many days later. */
  greedDays: 2,
  /** An assassin with this many coins saved thinks about leaving the gang, with this chance a day, in percent... */
  movesOnWith: 400,
  movesOnPercent: 10,
  /** ...the ones at least this ruthless to start a gang of their own, and the rest to go straight. */
  ownGangRuthlessness: 0.5,
  /** Somebody starting their own takes friends along, and only from a gang that still has this many left. */
  leavesBehind: 3,
  /** Nobody goes after the player before this day, or takes a grudge to a gang before that one. */
  playerNotBeforeDay: 40,
  notBeforeDay: 20,
  /** Every this many days, people who hate someone this much (see relationships.ts)... */
  lookEveryDays: 2,
  hatred: -30,
  /** ...and are at least this ruthless think about it, with this chance, in percent. */
  ruthlessness: 0.35,
  grudgePercent: 40,
  mostNewANight: 2,
  /** The chance, in percent, that a boss who'd lose a war sends someone after the other boss instead. */
  warPercent: 75,
  /** The player's offered work from people who hate somebody this much, and has this many days to do it. */
  wouldPay: -20,
  daysToDoIt: 5,
  /** How a client feels about a player who took the money and never got round to it. */
  neverDidIt: -15,
  /** Someone on these terms with the player is on their list of people they might want gone. */
  dislikes: -20,
  /** How feelings change: having had them sent after you, having your life saved, and having your plan spoilt. */
  unforgiven: -60,
  savedMyLife: 40,
  spoiltIt: -30,
} as const;

export const WITNESS_RULES = {
  /** How far an officer sees, in tiles. */
  sightTiles: 9,
  /** Out of the player's sight: how many businesses an officer has in view as they walk about... */
  placesInSight: 3,
  /** ...the most likely they are to be passing any one of them, in percent... */
  mostPassingPercent: 40,
  /** ...and how much of their time goes on the places on their beat. */
  onBeatPercent: 50,
  /** The player's fine for each crime, in coins: far more than a gang member's, since nobody goes to jail (the user, 2026-12-27: "it should clean them out"). Anyone with less pays everything they have. */
  fines: { 'demanded-job': 100, 'demanded-cut': 100, robbed: 200, extorted: 200, 'forced-sale': 300, wrecked: 300 },
  /** What the player must offer an officer to look away, in percent of owning up. */
  bribePercent: 125,
  /** How fast an officer's ruthlessness turns into taking it (see bribeChance). */
  greed: 10,
  /** The police dog, for an officer with no creature: its level beside the player's strongest, in percent, and at least this. */
  dogPercent: 85,
  dogLeast: 6,
  notorietyForFighting: 20,
} as const;
