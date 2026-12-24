import { describe, expect, it } from 'vitest';
import { AD_RULES, buyCampaigns, campaignBoost, campaignCost, losingGround, type AdCampaign } from './advertisingSimulation';
import { appeal, type FoodMarketState } from './foodMarketSimulation';
import { checkMoney, checkWorld } from './healthChecks';
import { createMedia } from './mediaSimulation';
import { PLAYER_ID, townOfBuilding } from './people';
import { withPlayer } from './playerActions';
import { buildingsInWorld, countyOf } from '../world/worldMap';
import { createWorldState, endDay, shareSpending, type WorldState } from './world';

const always = () => 0;
const never = () => 0.99;

/** A bare shop in town `t`: only the fields the advertising code reads. */
function shopIn(id: string, basePrice: number, price: number): FoodMarketState {
  return { id, kind: 'shop', ownerId: `${id}-owner`, buildingId: `t/${id}`, basePrice, price, cash: 0, stock: 100, workers: [], regulars: 0 } as unknown as FoodMarketState;
}

describe('advertising rules', () => {
  it('a campaign costs a set multiple of the shop base price, and boosts appeal only while it runs', () => {
    const shop = shopIn('shop-1', 4, 4);
    expect(campaignCost(shop)).toBe(4 * AD_RULES.costMultiple);
    const campaigns: Record<string, AdCampaign> = { [shop.id]: { marketId: shop.id, townId: 't', until: 10 } };
    expect(campaignBoost(shop.id, campaigns, 10)).toBe(AD_RULES.boost);
    expect(campaignBoost(shop.id, campaigns, 11)).toBe(1);
    expect(campaignBoost('someone-else', campaigns, 10)).toBe(1);
  });

  it('a shop with an even or better share of its town is not losing ground', () => {
    const a = shopIn('shop-1', 4, 4);
    const b = shopIn('shop-2', 4, 4);
    expect(losingGround(a, [a, b])).toBe(false);
    const pricey = { ...b, price: 12 };
    expect(losingGround(a, [a, pricey])).toBe(false);
    expect(losingGround(pricey, [a, pricey])).toBe(true);
    expect(losingGround(a, [a])).toBe(false);
  });
});

describe('buying campaigns', () => {
  const pricey = shopIn('shop-1', 4, 12);
  const cheap = shopIn('shop-2', 4, 4);
  const markets = { [pricey.id]: pricey, [cheap.id]: cheap };
  const places = { townOf: () => 't', mediaFor: () => 't-media-1', pay: () => true };

  it('a losing shop whose owner can pay buys a campaign, starting on the day given', () => {
    const bought = buyCampaigns(markets, {}, 5, always, places);
    expect(bought.purchases).toEqual([{ marketId: pricey.id, ownerId: pricey.ownerId, companyId: 't-media-1', cost: campaignCost(pricey) }]);
    expect(bought.campaigns[pricey.id]).toEqual({ marketId: pricey.id, townId: 't', until: 5 + AD_RULES.days - 1 });
    expect(bought.campaigns[cheap.id]).toBeUndefined();
  });

  it('nothing is bought without the owner having the savings, the chance, or a company to buy from', () => {
    const poor = { ...places, pay: () => false };
    expect(buyCampaigns(markets, {}, 5, always, poor).purchases).toEqual([]);
    expect(buyCampaigns(markets, {}, 5, never, places).purchases).toEqual([]);
    expect(buyCampaigns(markets, {}, 5, always, { ...places, mediaFor: () => null }).purchases).toEqual([]);
  });

  it('a shop already running a campaign does not buy another', () => {
    const running = { [pricey.id]: { marketId: pricey.id, townId: 't', until: 7 } };
    const again = buyCampaigns(markets, running, 5, always, places);
    expect(again.purchases).toEqual([]);
    expect(again.campaigns[pricey.id]).toEqual(running[pricey.id]);
  });

  it('a shop that closed takes its campaign with it', () => {
    const running = { gone: { marketId: 'gone', townId: 't', until: 7 } };
    expect(buyCampaigns(markets, running, 5, never, places).campaigns).toEqual({});
  });

  it("a player's shop never buys a campaign", () => {
    const mine = { ...pricey, ownerId: PLAYER_ID };
    expect(buyCampaigns({ [mine.id]: mine, [cheap.id]: cheap }, {}, 5, always, places).purchases).toEqual([]);
  });

  it('a campaign shifts town spending toward the advertised shop', () => {
    const shops = { [pricey.id]: pricey, [cheap.id]: cheap };
    const plain = shareSpending(shops, { t: 1000 });
    const boosted = shareSpending(shops, { t: 1000 }, { [cheap.id]: { marketId: cheap.id, townId: 't', until: 9 } }, 9);
    expect(boosted[cheap.id]).toBeGreaterThan(plain[cheap.id]);
    expect(boosted[pricey.id]).toBeLessThan(plain[pricey.id]);
    expect(appeal(cheap)).toBeGreaterThan(0);
  });
});

describe('advertising in the world', () => {
  /** Runs days in a world, checking the money and the health of every day. */
  function run(world: WorldState, days: number): WorldState[] {
    const out: WorldState[] = [];
    let w = world;
    for (let d = 0; d < days; d++) {
      const ended = endDay(w);
      expect(checkMoney(w, ended.world, ended.money)).toBeNull();
      expect(checkWorld(ended.world)).toEqual([]);
      out.push(ended.world);
      w = ended.world;
    }
    return out;
  }

  it('campaigns are bought in a world, paid by owners, money balances every day, and they are checked for the right town', () => {
    const start = withPlayer(createWorldState(3));
    // A media company in each town with a free storefront and someone to run it, and plenty of savings for every shop owner.
    const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
    const people = { ...start.people };
    const markets = { ...start.markets };
    for (const townId of start.towns) {
      const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id));
      const ownerId = Object.keys(people).sort().find((id) => people[id].role === 'unemployed' && people[id].townId === townId);
      if (!front || !ownerId) continue;
      people[ownerId] = { ...people[ownerId], role: 'shop-owner' };
      markets[`${townId}-media-1`] = { ...createMedia(`${townId}-media-1`, ownerId, 4, front.id), cash: 300 };
      used.add(front.id);
    }
    for (const m of Object.values(markets)) if (m.kind === 'shop') people[m.ownerId] = { ...people[m.ownerId], bank: people[m.ownerId].bank + 5000 };
    const days = run({ ...start, people, markets }, 60);
    expect(days.some((d) => Object.keys(d.campaigns ?? {}).length > 0)).toBe(true);
    for (const d of days) {
      for (const c of Object.values(d.campaigns ?? {})) {
        expect(d.markets[c.marketId]).toBeDefined();
        expect(townOfBuilding(d.markets[c.marketId].buildingId)).toBe(c.townId);
        expect(countyOf(c.townId)).toBeDefined();
      }
    }
  }, 120_000);
});
