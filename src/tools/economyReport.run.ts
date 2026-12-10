/**
 * `npm run economy`: runs the economy calculator (src/economy) for 3 years with the numbers in
 * src/economy/economySettings.ts, and prints how many people it employs, feeds and houses, and what every link of
 * every chain earns. Takes a moment; change the numbers and run it again.
 *
 * Optional: ECONOMY_YEARS=10 for a longer run, ECONOMY_GROWTH=5 for a population growing 5% a year.
 */
import { it } from 'vitest';
import { moneyIn, needsCost, runEconomy, tillPrice, type EconomyDay, type LinkDay } from '../economy/economyModel';
import { ECONOMY_SETTINGS } from '../economy/economySettings';

/** Settings from the environment (Node's `process.env`; this file only ever runs under Node). */
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const YEARS = Number(env.ECONOMY_YEARS ?? 3);
const DAYS = YEARS * 365;
const BASE = env.ECONOMY_GROWTH === undefined ? ECONOMY_SETTINGS : { ...ECONOMY_SETTINGS, growthPercentPerYear: Number(env.ECONOMY_GROWTH) };
// ECONOMY_WHOLE=0 lets prices be fractions of a coin, to compare.
const S = env.ECONOMY_WHOLE === undefined ? BASE : { ...BASE, wholeCoins: env.ECONOMY_WHOLE !== '0' };
const pad = (v: string | number, n: number) => String(v).padStart(n);
const whole = (n: number) => Math.round(n).toLocaleString('en-US');

/** The last `days` days' links, averaged per link. */
function averageLinks(days: EconomyDay[]): LinkDay[] {
  const out = new Map<string, LinkDay>();
  for (const d of days) {
    for (const l of d.links) {
      const key = `${l.industryId}|${l.link}`;
      const a = out.get(key) ?? { ...l, coins: 0, needed: 0, workers: 0, wages: 0, profit: 0, wage: 0, businesses: 0 };
      const n = days.length;
      out.set(key, { ...a, coins: a.coins + l.coins / n, needed: a.needed + l.needed / n, workers: a.workers + l.workers / n, wages: a.wages + l.wages / n, profit: a.profit + l.profit / n, wage: a.wage + l.wage / n, businesses: a.businesses + l.businesses / n });
    }
  }
  return [...out.values()];
}

it('economy report', () => {
  const days = runEconomy(S, DAYS);
  const lines: string[] = [];
  lines.push(`Economy calculator: ${S.population} people to start, ${whole(S.money)} coins (${whole(S.money / S.population)} each), growing ${S.growthPercentPerYear}% a year; wages ${S.wageRange.min} to ${S.wageRange.max} (start ${S.wage}); needs ${needsCost(S)} a day; ${S.wantsPercentOfSavings}% of savings above ${S.cushion} spent on wants each day.`);
  lines.push('');
  lines.push(`${'day'.padEnd(6)}${pad('people', 8)}${pad('working', 9)}${pad('jobs %', 8)}${pad('council', 9)}${pad('jobless', 9)}${pad('unfed', 7)}${pad('wage', 7)}${pad('prices', 8)}${pad('food', 6)}${pad('firms', 7)}${pad('wants/p', 9)}${pad('$ each', 8)}${pad('worker $', 10)}${pad('owner $', 10)}${pad('owners %', 10)}`);
  const marks = [1, 30, 180, ...Array.from({ length: YEARS }, (_, y) => (y + 1) * 365)];
  for (const d of marks) {
    const x = days[d];
    const per = (g: { people: number; money: number }) => (g.people > 0 ? whole(g.money / g.people) : '-');
    const labour = x.population - x.owners.people;
    const share = (x.owners.money / moneyIn(x)) * 100;
    const hired = x.links.reduce((sum, l) => sum + l.workers, 0);
    const wage = hired > 0 ? x.links.reduce((sum, l) => sum + l.wage * l.workers, 0) / hired : 0;
    const firms = x.links.reduce((sum, l) => sum + l.businesses, 0);
    const priceIndex = (S.industries.reduce((sum, i) => sum + tillPrice(S, i, x.prices[i.id]) / i.price, 0) / S.industries.length) * 100;
    lines.push(
      `${String(d).padEnd(6)}${pad(x.population, 8)}${pad(x.workers.people, 9)}${pad(((x.workers.people / labour) * 100).toFixed(0), 8)}${pad(x.council.hired, 9)}${pad(x.jobless.people, 9)}${pad(Math.round(x.unfed), 7)}${pad(wage.toFixed(1), 7)}${pad(priceIndex.toFixed(0) + '%', 8)}${pad(tillPrice(S, S.industries.find((i) => i.id === 'food')!, x.prices.food).toFixed(2), 6)}${pad(firms, 7)}${pad((x.spentOnWants / x.population).toFixed(1), 9)}${pad(whole(moneyIn(x) / x.population), 8)}${pad(per(x.workers), 10)}${pad(per(x.owners), 10)}${pad(share.toFixed(0), 10)}`,
    );
  }
  lines.push('');
  lines.push('("jobs %": workers, council staff included, out of everyone who isn\'t an owner. "wage": the average a hired worker is paid. "prices": the average price of an industry, against its starting price. "food": the price of a meal. "firms": businesses, at each link\'s usual staff. "wants/p": spent on wants a day, per person. "$" columns: average money per person. "owners %": their share of all the money.)');
  lines.push('');
  lines.push('Every link, averaged over the last 30 days:');
  lines.push(`${'industry'.padEnd(14)}${'link'.padEnd(20)}${pad('coins/day', 11)}${pad('workers', 9)}${pad('needed', 8)}${pad('wage', 7)}${pad('firms', 7)}${pad('profit', 9)}${pad('per worker', 12)}`);
  const recent = averageLinks(days.slice(-30));
  for (const l of recent) {
    const perWorker = l.workers > 0 ? (l.coins / l.workers).toFixed(1) : '-';
    lines.push(`${l.industryId.padEnd(14)}${l.link.padEnd(20)}${pad(whole(l.coins), 11)}${pad(l.workers.toFixed(0), 9)}${pad(l.needed.toFixed(0), 8)}${pad(l.wage.toFixed(1), 7)}${pad(l.businesses.toFixed(0), 7)}${pad(whole(l.profit), 9)}${pad(perWorker, 12)}`);
  }
  lines.push('("per worker": the coins each worker brings in; at least the wage, or the link loses money.)');
  lines.push('');
  const jobsBy = new Map<string, number>();
  for (const l of recent) jobsBy.set(l.industryId, (jobsBy.get(l.industryId) ?? 0) + l.workers);
  lines.push(`Jobs by industry: ${[...jobsBy].map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`);
  const drift = Math.max(...days.map((d) => Math.abs(moneyIn(d) - S.money - d.printed)));
  const last = days[days.length - 1];
  lines.push(`Money: ${whole(S.money)} at the start, ${whole(last.printed)} printed for newborns, ${whole(moneyIn(last))} at the end. The most it ever drifted from that was ${drift.toFixed(6)} coins.`);
  console.log(lines.join('\n'));
});
