import { describe, expect, it } from 'vitest';
import { buildingsInWorld, countyOf } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { JUSTICE_RULES } from './justiceSimulation';
import { campaignsToday, cleaned, createMedia, MEDIA_RULES, mediaPrice, nextMediaPrice, wantsCleaning } from './mediaSimulation';
import { createPerson, PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { cleanPlayerName, mediaCompaniesNear } from './playerMedia';
import { createWorldState, endDay, type MediaSalesEvent, type WorldEvent, type WorldState } from './world';

const someone = (notoriety: number) => ({ ...createPerson('Milo Kettle', 'gang-member', 0, null), notoriety });

describe('media companies, on paper', () => {
  it('a campaign costs a dozen times the usual food price', () => {
    expect(mediaPrice(8)).toBe(8 * MEDIA_RULES.priceMultiple);
    expect(createMedia('crestview-media-1', 'x', 8, 'crestview/b').price).toBe(mediaPrice(8));
  });

  it('only people too notorious to be hired want their names cleaned', () => {
    expect(wantsCleaning(someone(JUSTICE_RULES.unhireableFrom - 1))).toBe(false);
    expect(wantsCleaning(someone(JUSTICE_RULES.unhireableFrom))).toBe(true);
  });

  it('a campaign takes a chunk off a name, never below spotless', () => {
    expect(cleaned(someone(60)).notoriety).toBe(60 - MEDIA_RULES.notorietyCleaned);
    expect(cleaned(someone(10)).notoriety).toBe(0);
    // People don't forget an assassin, and assassins know it.
    expect(cleaned({ ...someone(100), hits: 1 }).notoriety).toBe(96);
    expect(wantsCleaning({ ...someone(100), hits: 1 })).toBe(false);
  });

  it('each hand runs a couple of campaigns a day, and a wrecked company runs none', () => {
    const company = createMedia('crestview-media-1', 'x', 8, 'crestview/b');
    expect(campaignsToday(company)).toBe(MEDIA_RULES.campaignsPerHand);
    expect(campaignsToday({ ...company, wrecked: true })).toBe(0);
  });

  it('puts its price up when it turns people away, down when nobody came, within bounds', () => {
    expect(nextMediaPrice(100, 100, { sold: 2, turnedAway: 1 })).toBeGreaterThan(100);
    expect(nextMediaPrice(100, 100, { sold: 0, turnedAway: 0 })).toBeLessThan(100);
    expect(nextMediaPrice(100, 100, { sold: 1, turnedAway: 0 })).toBe(100);
    expect(nextMediaPrice(200, 100, { sold: 2, turnedAway: 5 })).toBe(200);
    expect(nextMediaPrice(50, 100, { sold: 0, turnedAway: 0 })).toBe(50);
  });
});

/** A world with a media company in an empty storefront, and some people in its county with bad names and money. */
function worldWithMedia(): { world: WorldState; companyId: string; notorious: string[] } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  for (const townId of start.towns) {
    const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
    if (!front) continue;
    const ownerId = Object.keys(start.people)
      .sort()
      .find((id) => start.people[id].role === 'unemployed' && start.people[id].townId === townId);
    if (!ownerId) continue;
    const companyId = `${townId}-media-1`;
    const county = countyOf(townId);
    const notorious = Object.keys(start.people)
      .sort()
      .filter((id) => id !== ownerId && id !== PLAYER_ID && countyOf(start.people[id].townId) === county && start.people[id].role === 'unemployed')
      .slice(0, 4);
    const people = { ...start.people, [ownerId]: { ...start.people[ownerId], role: 'shop-owner' as const, bank: start.people[ownerId].bank + 500 } };
    for (const id of notorious) people[id] = { ...people[id], notoriety: 70, bank: people[id].bank + 1000 };
    const markets = { ...start.markets, [companyId]: { ...createMedia(companyId, ownerId, 8, front.id), cash: 300 } };
    return { world: { ...start, people, markets }, companyId, notorious };
  }
  throw new Error('no empty storefront with someone to run it');
}

describe('media companies in the world', () => {
  it('cleans up bad names for a price, and the money only changes hands', () => {
    const setUp = worldWithMedia();
    const { companyId, notorious } = setUp;
    let world = setUp.world;
    expect(checkWorld(world)).toEqual([]);
    const sales: MediaSalesEvent[] = [];
    for (let day = 0; day < 20; day++) {
      const ended = endDay(world);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      expect(checkWorld(ended.world)).toEqual([]);
      const todays = ended.events.filter((e): e is MediaSalesEvent => e.type === 'media-sales');
      // Each buyer had a bad enough name that morning (the world makes more notorious people as it runs).
      for (const s of todays) for (const id of s.buyerIds) expect(world.people[id].notoriety).toBeGreaterThanOrEqual(MEDIA_RULES.wantsCleaningFrom);
      sales.push(...todays);
      world = ended.world;
    }
    expect(sales.length).toBeGreaterThan(0);
    expect(sales.every((s) => s.marketId === companyId)).toBe(true);
    const customers = new Set(sales.flatMap((s) => s.buyerIds));
    // Everyone it served has a name a shop would hire again (or near enough: gang life adds more).
    for (const id of notorious.filter((n) => customers.has(n))) expect(world.people[id].notoriety).toBeLessThan(70);
  });

  it('never runs more campaigns in a day than its hands can', () => {
    let { world } = worldWithMedia();
    for (let day = 0; day < 10; day++) {
      const ended = endDay(world);
      for (const e of ended.events.filter((x): x is MediaSalesEvent => x.type === 'media-sales')) {
        expect(e.buyerIds.length).toBeLessThanOrEqual(campaignsToday(world.markets[e.marketId]));
      }
      world = ended.world;
    }
  });

  it('opens in a county once enough people there have names too bad to be hired', () => {
    let world = withPlayer(createWorldState(5));
    const county = countyOf(world.towns[0]);
    const people = { ...world.people };
    for (const id of Object.keys(people).filter((p) => p !== PLAYER_ID && countyOf(people[p].townId) === county).slice(0, 6)) {
      people[id] = { ...people[id], notoriety: 90 };
    }
    world = { ...world, people };
    const events: WorldEvent[] = [];
    const mediaOpened = (e: WorldEvent) => e.type === 'shop-opened' && !!e.marketId?.includes('-media-');
    // (Up to 400 days: vets and others take the empty storefronts first, so it can take a long while.)
    for (let day = 0; day < 400 && !events.some(mediaOpened); day++) {
      const ended = endDay(world);
      events.push(...ended.events);
      world = ended.world;
    }
    const opened = events.find(mediaOpened);
    expect(opened).toBeDefined();
    expect(countyOf(opened!.marketId!.split('-media-')[0])).toBe(county);
    // (Vets take the first empty storefronts, so this runs many days: up to 2 minutes under a full test run's load.)
  }, 120_000);
});

describe('the player cleaning their name', () => {
  const ready = (notoriety: number, bank: number) => {
    const { world, companyId } = worldWithMedia();
    return { world: { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], notoriety, bank } } }, companyId };
  };

  it('lists the media companies in the county of the town they are in', () => {
    const { world, companyId } = ready(50, 500);
    expect(mediaCompaniesNear(world, townOfBuilding(world.markets[companyId].buildingId))).toEqual([companyId]);
  });

  it('pays the price and takes a chunk off their notoriety, the money only changing hands', () => {
    const { world, companyId } = ready(50, 500);
    const price = world.markets[companyId].price;
    const { world: after, outcome } = cleanPlayerName(world, companyId);
    expect(outcome).toEqual({ done: true, price, before: 50, after: 50 - MEDIA_RULES.notorietyCleaned });
    expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - price);
    expect(after.markets[companyId].cash).toBe(world.markets[companyId].cash + price);
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual([]);
    expect(after.events.at(-1)).toMatchObject({ type: 'media-sales', buyerIds: [PLAYER_ID] });
  });

  it('is turned away with a clean name, without the money, or at a wrecked or missing company', () => {
    const clean = ready(0, 500);
    expect(cleanPlayerName(clean.world, clean.companyId).outcome).toEqual({ done: false, reason: 'clean-already' });
    const broke = ready(50, 0);
    expect(cleanPlayerName(broke.world, broke.companyId).outcome).toEqual({ done: false, reason: 'cannot-afford' });
    const { world, companyId } = ready(50, 500);
    const wrecked = { ...world, markets: { ...world.markets, [companyId]: { ...world.markets[companyId], wrecked: true } } };
    expect(cleanPlayerName(wrecked, companyId).outcome).toEqual({ done: false, reason: 'wrecked' });
    expect(cleanPlayerName(world, 'nowhere-media-9').outcome).toEqual({ done: false, reason: 'gone' });
  });
});
