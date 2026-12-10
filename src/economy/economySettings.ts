/**
 * The numbers for the economy calculator (2026-12-10). A first draft to tune: change anything here and run
 * `npm run economy` to see how many people it feeds, houses and employs. Not used by the game yet.
 *
 * How to read an industry: `price` is what one item costs at the till. Each link, from the bottom up, takes
 * `sharePercent` of that price, and each of its workers handles `itemsPerWorker` items a day. A link's workers earn
 * their wage when (price × share ÷ 100 × itemsPerWorker) is at least the wage; more than that is the owner's profit.
 * The bottom links take the biggest shares, so they employ the most people (the user, 2026-12-10).
 */

import type { EconomySettings } from './economyModel';

export const ECONOMY_SETTINGS: EconomySettings = {
  population: 1000,
  // About what the game's worlds hold per person today (some 490 coins each).
  money: 500_000,
  // Wages start at 10 and move between the minimum wage and 20: up where workers are short, down where they're not.
  wage: 10,
  wageRange: { min: 8, max: 20 },
  wageStepPercent: 2,
  joblessToLowerPercent: 3,
  // 0: a fixed population. Try 5 or 10 to see the world grow (newcomers arrive with no money).
  growthPercentPerYear: 0,
  // Printed for each newborn, straight into their wallet (the user, 2026-12-10).
  newbornMoney: 300,
  // Prices move between half and double their starting price: up where workers are short, down where people are out of work.
  priceRangePercent: { min: 50, max: 200 },
  priceStepPercent: 1,
  // Whole-coin prices, as the game has (option A, the user's choice).
  wholeCoins: true,
  ownersPercent: 8,
  wantsPercentOfSavings: 2,
  cushion: 100,
  // The game's wealth tax, as the user likes it.
  wealthTax: { from: 1000, percent: 75, everyDays: 30 },
  industries: [
    {
      id: 'food',
      name: 'Food',
      price: 3,
      needPerPerson: 1,
      links: [
        { name: 'farm', sharePercent: 40, itemsPerWorker: 10, staffPerBusiness: 8 },
        { name: 'warehouse', sharePercent: 20, itemsPerWorker: 20, staffPerBusiness: 6 },
        { name: 'depot', sharePercent: 15, itemsPerWorker: 25, staffPerBusiness: 5 },
        { name: 'food shop', sharePercent: 25, itemsPerWorker: 15, staffPerBusiness: 4 },
      ],
    },
    {
      id: 'housing',
      name: 'Housing',
      // A night's roof, per person.
      price: 3,
      needPerPerson: 1,
      links: [
        { name: 'builders (upkeep)', sharePercent: 30, itemsPerWorker: 12, staffPerBusiness: 5 },
        { name: 'landlord', sharePercent: 70, itemsPerWorker: 0 },
      ],
    },
    {
      id: 'clothing',
      name: 'Clothing',
      price: 5,
      wantWeight: 3,
      links: [
        { name: 'cotton farm', sharePercent: 35, itemsPerWorker: 7, staffPerBusiness: 8 },
        { name: 'mill', sharePercent: 25, itemsPerWorker: 9, staffPerBusiness: 10 },
        { name: 'workshop', sharePercent: 20, itemsPerWorker: 11, staffPerBusiness: 6 },
        { name: 'clothing store', sharePercent: 20, itemsPerWorker: 11, staffPerBusiness: 3 },
      ],
    },
    {
      id: 'tavern',
      name: 'Tavern',
      price: 3,
      wantWeight: 3,
      links: [
        { name: 'grain farm', sharePercent: 30, itemsPerWorker: 12, staffPerBusiness: 8 },
        { name: 'brewery', sharePercent: 30, itemsPerWorker: 12, staffPerBusiness: 6 },
        { name: 'tavern', sharePercent: 40, itemsPerWorker: 9, staffPerBusiness: 4 },
      ],
    },
    {
      id: 'barber',
      name: 'Barber',
      price: 4,
      wantWeight: 2,
      links: [{ name: 'barber', sharePercent: 100, itemsPerWorker: 3, staffPerBusiness: 2 }],
    },
    {
      id: 'luxury',
      name: 'Luxury goods',
      price: 30,
      wantWeight: 2,
      links: [
        { name: 'mine', sharePercent: 40, itemsPerWorker: 1, staffPerBusiness: 10 },
        { name: 'factory', sharePercent: 35, itemsPerWorker: 1.2, staffPerBusiness: 10 },
        { name: 'luxury store', sharePercent: 25, itemsPerWorker: 1.6, staffPerBusiness: 3 },
      ],
    },
  ],
};
