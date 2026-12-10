/**
 * The economy calculator (the user's call, 2026-12-10: "replace the economy with a replicable engine that doesn't care
 * about asset classes... sustainable to the amount of people it can support based on population and jobs").
 *
 * This is a planning model, not the game: it follows the whole world's money as a few groups of people (workers, the
 * jobless, and business owners) instead of one person at a time, so a run of years takes a moment. We use it to find
 * prices, wages and spending that feed, house and employ everyone, before the game's own economy is rebuilt on them.
 *
 * Every industry is the same kind of thing: a price, and a chain of links from the bottom (farm, mine, cotton field)
 * to the till (shop, tavern, clothing store). Each link takes a share of the price, and each of its workers handles
 * so many items a day. So a link needs (items sold ÷ items per worker) workers, and earns (coins spent × its share).
 * A link with no workers (a landlord) just keeps its share.
 *
 * Each day:
 * 1. Everyone buys their needs (so many items a day of each needed thing, e.g. a meal and a night's roof), as far as
 *    their money goes; the council pays for the needs of anyone who can't, while its treasury lasts.
 * 2. Everyone spends a share of their savings above a small cushion on wants (clothes, drinks, haircuts...), split
 *    between the industries by weight. So spending grows with what people have: the rich spend the most.
 * 3. The industries take on the workers that what was sold needs (as many as there are people to take on). The
 *    best-paying links fill first.
 * 4. Wages go to the workers; what's left over goes to the owners (a loss comes out of the owners' money).
 *    Each link then moves its wage within the range (the user, 2026-12-10): up when it couldn't find the workers it
 *    needs and can afford more, down when it's fully staffed and people are out of work (or it's losing money).
 * 5. Every so often, the wealth tax takes its share of the money above the threshold and the council spends it on
 *    needs for the broke and on council staff.
 * 6. New people are born (or arrive). Each newborn is given `newbornMoney` coins, printed that day and put straight
 *    into their wallet (the user, 2026-12-10), so money per person holds as the population grows.
 * 7. Prices move within their ranges, as wages do (the user, 2026-12-10): an industry whose links couldn't find the
 *    workers they needed raises its price; one with people out of work around it lowers it, so the same coins buy
 *    more and take on more people. A price never falls below what pays its links' workers the minimum wage.
 *
 * Money is never lost; it's only made for newborns (and counted as printed). No Phaser code.
 */

/** One link in an industry's chain. */
export interface ChainLink {
  name: string;
  /** Its share of each coin spent at the till, in percent. An industry's shares add up to 100. */
  sharePercent: number;
  /** Items one worker handles in a day (grows, makes, carries, sells). 0: the link needs no workers (a landlord). */
  itemsPerWorker: number;
  /** About how many workers one business of this link has (a farm, a corner shop): only for counting businesses. */
  staffPerBusiness?: number;
}

/** Anything people buy: food, a roof, clothes, a drink, a haircut, a luxury. */
export interface Industry {
  id: string;
  name: string;
  /** Coins for one item at the till. */
  price: number;
  /** Its chain, from the bottom (where things come from) to the till. */
  links: ChainLink[];
  /** Items everyone needs a day (a meal, a night's roof). 0 or missing: not a need. */
  needPerPerson?: number;
  /** Its weight among the wants: how much of the spending on wants goes to it. 0 or missing: not a want. */
  wantWeight?: number;
}

export interface EconomySettings {
  population: number;
  /** All the money in the world. It never changes. */
  money: number;
  /** The wage every link starts at, in coins a day. */
  wage: number;
  /** The range wages move in: never below `min` (the minimum wage) or above `max`. */
  wageRange: { min: number; max: number };
  /** How far a link moves its wage in a day, in percent of it. */
  wageStepPercent: number;
  /** Out-of-work people, as a percent of those who could work, above which a fully staffed link lowers its wage and an industry its price. */
  joblessToLowerPercent: number;
  /** How fast the population grows, in percent a year. */
  growthPercentPerYear: number;
  /** Coins printed for each newborn and put in their wallet (0: they arrive with nothing). */
  newbornMoney: number;
  /** The range prices move in, in percent of each industry's `price` (its starting price). */
  priceRangePercent: { min: number; max: number };
  /** How far an industry moves its price in a day, in percent of it. */
  priceStepPercent: number;
  /**
   * Whole-coin prices, as the game has (the user's choice, 2026-12-10, option A): the price drifts as above, but the
   * till charges it rounded to a whole coin (and never below the whole coin that pays the minimum wage).
   */
  wholeCoins?: boolean;
  /** People who own the businesses, as a percentage of the population. They take the profits and don't take jobs. */
  ownersPercent: number;
  /** Of each person's money above `cushion`, the share they spend on wants each day, in percent. */
  wantsPercentOfSavings: number;
  /** Coins a person keeps aside before spending any on wants. */
  cushion: number;
  /** The wealth tax: every `everyDays` days, `percent` of each person's money above `from` goes to the council. */
  wealthTax: { from: number; percent: number; everyDays: number };
  industries: Industry[];
}

/** The people in one group, and the money they hold between them. */
export interface Group {
  people: number;
  money: number;
}

/** One link's day. */
export interface LinkDay {
  industryId: string;
  link: string;
  /** The wage it paid today, and will start from tomorrow (moved within the range). */
  wage: number;
  /** Businesses of this link, at its `staffPerBusiness` (0 if it doesn't say). */
  businesses: number;
  /** Coins it took: its share of what was spent on its industry. */
  coins: number;
  /** Workers what was sold needed. */
  needed: number;
  /** Workers it took on (fewer than needed if there weren't enough people). */
  workers: number;
  wages: number;
  /** Coins minus wages: to the owners (or from them, if negative). */
  profit: number;
}

export interface EconomyDay {
  day: number;
  population: number;
  /** A part-person, carried over until the growth adds up to someone. */
  growthCarry: number;
  /** Each link's wage for tomorrow, by "<industry>|<link>". */
  wages: Record<string, number>;
  /** Each industry's price for tomorrow, by its id, as it drifts (see tillPrice for what the till charges). */
  prices: Record<string, number>;
  /** Coins printed for newborns so far. */
  printed: number;
  workers: Group;
  jobless: Group;
  owners: Group;
  /** The council's treasury; the staff it can afford to keep; and those it took on today (only people no business wanted). */
  council: { treasury: number; staff: number; hired: number };
  /** Coins spent today: on needs, and on wants. */
  spentOnNeeds: number;
  spentOnWants: number;
  /** People whose needs nobody could pay for today (neither they nor the council). */
  unfed: number;
  links: LinkDay[];
}

/** What a person in this group spends on wants today: their share of the money above the cushion. */
function wantsOf(group: Group, settings: EconomySettings): number {
  if (group.people === 0) return 0;
  const above = Math.max(0, group.money / group.people - settings.cushion);
  return (group.people * above * settings.wantsPercentOfSavings) / 100;
}

/** What the till charges for an industry's item, with its price where it has drifted to: in whole coins if the settings say so. */
export function tillPrice(settings: EconomySettings, industry: Industry, drifted: number): number {
  if (!settings.wholeCoins) return drifted;
  return Math.max(1, Math.ceil(priceFloor(settings, industry) - 1e-9), Math.round(drifted));
}

/** What one person's needs cost a day: at the starting prices, or at `prices` (by industry id, as drifted) if given. */
export function needsCost(settings: EconomySettings, prices?: Readonly<Record<string, number>>): number {
  return settings.industries.reduce((sum, i) => sum + (i.needPerPerson ?? 0) * tillPrice(settings, i, prices?.[i.id] ?? i.price), 0);
}

/**
 * The lowest an industry's price may go: its range's bottom, but never so low that any of its links' workers would
 * bring in less than the minimum wage.
 */
export function priceFloor(settings: EconomySettings, industry: Industry): number {
  const range = (industry.price * settings.priceRangePercent.min) / 100;
  const pays = industry.links.filter((l) => l.itemsPerWorker > 0).map((l) => settings.wageRange.min / ((l.sharePercent / 100) * l.itemsPerWorker));
  return Math.max(range, ...pays);
}

/** Checks the settings make sense; returns what's wrong, or an empty list. */
export function settingsProblems(settings: EconomySettings): string[] {
  const problems: string[] = [];
  for (const i of settings.industries) {
    const total = i.links.reduce((sum, l) => sum + l.sharePercent, 0);
    if (Math.abs(total - 100) > 1e-9) problems.push(`${i.name}: its links' shares add up to ${total}%, not 100%`);
    if (i.price <= 0) problems.push(`${i.name}: its price must be above 0`);
  }
  if (settings.ownersPercent < 0 || settings.ownersPercent >= 100) problems.push('ownersPercent must be from 0 to under 100');
  if (settings.wageRange.min > settings.wageRange.max) problems.push('wageRange.min is above wageRange.max');
  if (settings.wage < settings.wageRange.min || settings.wage > settings.wageRange.max) problems.push('the starting wage is outside wageRange');
  return problems;
}

/** The world on day 0: everyone jobless, the money shared out evenly, the owners holding their share of it. */
export function startEconomy(settings: EconomySettings): EconomyDay {
  const owners = Math.round((settings.population * settings.ownersPercent) / 100);
  const each = settings.money / settings.population;
  const wages = Object.fromEntries(settings.industries.flatMap((i) => i.links.map((l) => [linkKey(i.id, l.name), settings.wage])));
  const prices = Object.fromEntries(settings.industries.map((i) => [i.id, i.price]));
  return {
    day: 0,
    population: settings.population,
    growthCarry: 0,
    wages,
    prices,
    printed: 0,
    workers: { people: 0, money: 0 },
    jobless: { people: settings.population - owners, money: each * (settings.population - owners) },
    owners: { people: owners, money: each * owners },
    council: { treasury: 0, staff: 0, hired: 0 },
    spentOnNeeds: 0,
    spentOnWants: 0,
    unfed: 0,
    links: [],
  };
}

const linkKey = (industryId: string, link: string) => `${industryId}|${link}`;

/** Moves `people` from one group to another, taking the average money of the group they leave with them. */
function movePeople(from: Group, to: Group, people: number): void {
  if (people <= 0 || from.people === 0) return;
  const moving = Math.min(people, from.people);
  const money = (from.money / from.people) * moving;
  from.people -= moving;
  from.money -= money;
  to.people += moving;
  to.money += money;
}

/** One day of the economy. */
export function economyDay(settings: EconomySettings, yesterday: EconomyDay): EconomyDay {
  const workers = { ...yesterday.workers };
  const jobless = { ...yesterday.jobless };
  const owners = { ...yesterday.owners };
  const council = { ...yesterday.council };
  const day = yesterday.day + 1;
  const groups = [workers, jobless, owners];
  const prices = { ...yesterday.prices };
  const needs = needsCost(settings, prices);
  const wagesToday = { ...yesterday.wages };

  // 6 (first, so today's newcomers eat today): births and arrivals, with no money of their own. Owners stay the same
  // share of the population, from among the jobless.
  const growth = yesterday.growthCarry + (yesterday.population * settings.growthPercentPerYear) / 100 / 365;
  const born = Math.floor(growth);
  const population = yesterday.population + born;
  jobless.people += born;
  // Each newborn's coins are printed and go straight into their wallet.
  const printedToday = born * settings.newbornMoney;
  jobless.money += printedToday;
  const ownersWanted = Math.round((population * settings.ownersPercent) / 100);
  if (owners.people < ownersWanted) movePeople(jobless, owners, Math.min(ownersWanted - owners.people, jobless.people));

  // 1. Needs: each group pays what it can; the council pays for those who can't, as far as its treasury goes.
  let spentOnNeeds = 0;
  let unfed = 0;
  for (const g of groups) {
    const bill = g.people * needs;
    const paid = Math.min(bill, Math.max(0, g.money));
    g.money -= paid;
    let short = bill - paid;
    const fromCouncil = Math.min(short, council.treasury);
    council.treasury -= fromCouncil;
    short -= fromCouncil;
    spentOnNeeds += bill - short;
    if (needs > 0) unfed += short / needs;
  }
  // The council's staff are paid from its treasury, and live like the workers (they're counted with them).

  // 2. Wants: a share of the money above the cushion.
  let spentOnWants = 0;
  for (const g of groups) {
    const spend = Math.min(Math.max(0, g.money), wantsOf(g, settings));
    g.money -= spend;
    spentOnWants += spend;
  }

  // What each industry took: its needs (in proportion to the needs that were paid for) and its share of the wants.
  const needShare = needs > 0 ? spentOnNeeds / (population * needs) : 0;
  const totalWeight = settings.industries.reduce((sum, i) => sum + (i.wantWeight ?? 0), 0);
  const takings = settings.industries.map((i) => {
    const forNeeds = population * (i.needPerPerson ?? 0) * tillPrice(settings, i, prices[i.id]) * needShare;
    const forWants = totalWeight > 0 ? (spentOnWants * (i.wantWeight ?? 0)) / totalWeight : 0;
    return forNeeds + forWants;
  });

  // 3. The jobs those sales need, filled as far as there are people: the best-paying links first (links paying the
  // same share what's left alike).
  const raw = settings.industries.flatMap((industry, n) =>
    industry.links.map((link) => {
      const coins = (takings[n] * link.sharePercent) / 100;
      const items = takings[n] / tillPrice(settings, industry, prices[industry.id]);
      const needed = link.itemsPerWorker > 0 ? Math.ceil(items / link.itemsPerWorker - 1e-9) : 0;
      const key = linkKey(industry.id, link.name);
      return { industryId: industry.id, link: link.name, key, coins, needed, wage: wagesToday[key] ?? settings.wage, staffPerBusiness: link.staffPerBusiness ?? 0 };
    }),
  );
  // The council is the employer of last resort: businesses take on people first, and it takes on whoever is left.
  const labour = Math.max(0, population - owners.people);
  const taken = new Map<string, number>();
  let left = labour;
  for (const wage of [...new Set(raw.map((l) => l.wage))].sort((a, b) => b - a)) {
    const tier = raw.filter((l) => l.wage === wage);
    const wanted = tier.reduce((sum, l) => sum + l.needed, 0);
    const fill = wanted > left ? left / wanted : 1;
    for (const l of tier) taken.set(l.key, Math.floor(l.needed * fill));
    left -= tier.reduce((sum, l) => sum + taken.get(l.key)!, 0);
  }
  const links: LinkDay[] = raw.map((l) => {
    const workers = taken.get(l.key)!;
    const wages = workers * l.wage;
    const businesses = l.staffPerBusiness > 0 && l.needed > 0 ? Math.max(1, Math.round(l.needed / l.staffPerBusiness)) : 0;
    return { industryId: l.industryId, link: l.link, wage: l.wage, businesses, coins: l.coins, needed: l.needed, workers, wages, profit: l.coins - wages };
  });
  const inBusiness = links.reduce((sum, l) => sum + l.workers, 0);
  council.hired = Math.min(council.staff, labour - inBusiness);
  const jobs = inBusiness + council.hired;

  // People take the jobs (or lose them), carrying their money with them.
  if (jobs > workers.people) movePeople(jobless, workers, jobs - workers.people);
  else movePeople(workers, jobless, workers.people - jobs);

  // 4. Wages to the workers; the rest to the owners. The council pays its own staff.
  const wages = links.reduce((sum, l) => sum + l.wages, 0);
  const profit = links.reduce((sum, l) => sum + l.profit, 0);
  workers.money += wages;
  owners.money += profit;
  // (The council pays its staff the minimum wage.)
  const staffPay = Math.min(council.treasury, council.hired * settings.wageRange.min);
  council.treasury -= staffPay;
  workers.money += staffPay;

  // Each link moves its wage for tomorrow, within the range.
  // The jobless, as a percent of those who could work. (Council staff don't count: tried 2026-12-10, and counting them
  // pinned wages at the minimum for good, leaving workers with half the money.)
  const joblessPercent = labour > 0 ? (jobless.people / labour) * 100 : 0;
  const step = 1 + settings.wageStepPercent / 100;
  for (const l of links) {
    const key = linkKey(l.industryId, l.link);
    if (l.needed === 0) continue;
    const short = l.workers < l.needed;
    const canAfford = l.coins / l.needed >= l.wage * step;
    let next = l.wage;
    if (short && canAfford) next = l.wage * step;
    else if (l.profit < 0 || (!short && joblessPercent > settings.joblessToLowerPercent)) next = l.wage / step;
    wagesToday[key] = Math.min(settings.wageRange.max, Math.max(settings.wageRange.min, next));
  }

  // Each industry moves its price for tomorrow, within its range: up if any of its links was short of workers (people
  // are scarce), down if people are out of work, never below what pays the minimum wage.
  const priceStep = 1 + settings.priceStepPercent / 100;
  for (const industry of settings.industries) {
    const own = links.filter((l) => l.industryId === industry.id);
    const short = own.some((l) => l.workers < l.needed);
    const now = prices[industry.id];
    const next = short ? now * priceStep : joblessPercent > settings.joblessToLowerPercent ? now / priceStep : now;
    const top = (industry.price * settings.priceRangePercent.max) / 100;
    prices[industry.id] = Math.min(top, Math.max(priceFloor(settings, industry), next));
  }

  // 5. The wealth tax, and the council deciding how many staff it can keep for the next stretch.
  if (day % settings.wealthTax.everyDays === 0) {
    for (const g of groups) {
      if (g.people === 0) continue;
      const above = Math.max(0, g.money / g.people - settings.wealthTax.from);
      const tax = (g.people * above * settings.wealthTax.percent) / 100;
      g.money -= tax;
      council.treasury += tax;
    }
    // Keep what the broke's needs might cost for a stretch; the rest pays staff until the next collection.
    const reserve = jobless.people * needs * settings.wealthTax.everyDays;
    const canPay = Math.max(0, council.treasury - reserve);
    council.staff = Math.min(population - owners.people, Math.floor(canPay / (settings.wageRange.min * settings.wealthTax.everyDays)));
  }

  return { day, population, growthCarry: growth - born, wages: wagesToday, prices, printed: yesterday.printed + printedToday, workers, jobless, owners, council, spentOnNeeds, spentOnWants, unfed, links };
}

/** Runs the economy for `days` days from the start, and returns every day. */
export function runEconomy(settings: EconomySettings, days: number): EconomyDay[] {
  const problems = settingsProblems(settings);
  if (problems.length > 0) throw new Error(`Economy settings: ${problems.join('; ')}`);
  const out = [startEconomy(settings)];
  for (let d = 0; d < days; d++) out.push(economyDay(settings, out[out.length - 1]));
  return out;
}

/** All the money: the three groups and the council's treasury. It should always equal settings.money plus `printed`. */
export function moneyIn(day: EconomyDay): number {
  return day.workers.money + day.jobless.money + day.owners.money + day.council.treasury;
}
