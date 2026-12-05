/**
 * Advertising (the user's design, 2026-12-05): a shop that is losing its
 * town's custom can buy a week's campaign from a media company in its
 * county. While the campaign runs, the shop's appeal goes up, so more of
 * the town's food money is spent with it (see shareSpending in world.ts).
 *
 * - **Town-sized only, for now:** a campaign reaches the shop's own town.
 *   Wider reach (several towns, the city) comes later, if this works.
 * - **Who buys:** the shop's owner, from their savings. A shop buys only
 *   when it holds a smaller share of its town's appeal than an even split
 *   would give it, its owner can afford it, and the owner takes the chance
 *   (`buyChancePercent`) on a given day. Player shops are left alone.
 * - **Price:** `costMultiple` times the shop's base price, paid by the owner
 *   to the media company: a transfer, so no money is made.
 * - **Effect:** the shop's appeal is multiplied by `boost` while the
 *   campaign runs. Nothing else changes: the economy still decides how many
 *   customers come, and what they spend.
 *
 * Purchases are decided at the end of a day (see endDay in world.ts), so a
 * campaign bought on day D runs from day D+1 to day D+`days`.
 */

import { appeal, type FoodMarketState } from './foodMarketSimulation';
import { PLAYER_ID } from './people';
import { SeededRandom } from './random';

export const AD_RULES = {
  /** A campaign runs this many days, starting the day after it's bought. */
  days: 7,
  /** The appeal multiplier while a campaign runs. */
  boost: 1.5,
  /** A campaign costs this many times the shop's base price. */
  costMultiple: 15,
  /** The owner buys only with at least this many times the campaign's cost in savings. */
  cashTimes: 1,
  /** The chance, in percent, a losing shop whose owner can afford it buys a campaign on a given day. */
  buyChancePercent: 20,
} as const;

/** A campaign bought for a shop. Running on days up to and including `until`. */
export interface AdCampaign {
  marketId: string;
  townId: string;
  until: number;
}

/** One purchase made: the shop's owner pays the media company. */
export interface CampaignPurchase {
  marketId: string;
  ownerId: string;
  companyId: string;
  cost: number;
}

/** A random stream for advertising, separate from the day's other luck, so ads don't shift everyone else's. */
export function advertisingRandom(rngSeed: number, day: number): () => number {
  const random = new SeededRandom((rngSeed ^ Math.imul(day, 0x85ebca6b) ^ 0x27d4eb2f) >>> 0);
  return () => random.next();
}

/** What a campaign costs a shop. */
export function campaignCost(shop: FoodMarketState): number {
  return shop.basePrice * AD_RULES.costMultiple;
}

/** The appeal multiplier for a shop on a day: its boost while a campaign runs, else none. */
export function campaignBoost(marketId: string, campaigns: Readonly<Record<string, AdCampaign>>, day: number): number {
  const campaign = campaigns[marketId];
  return campaign !== undefined && campaign.until >= day ? AD_RULES.boost : 1;
}

/** The campaigns still running on a day. */
export function runningCampaigns(campaigns: Readonly<Record<string, AdCampaign>>, day: number): Record<string, AdCampaign> {
  return Object.fromEntries(Object.entries(campaigns).filter(([, c]) => c.until >= day));
}

/** Whether a shop holds less of its town's appeal than an even split among its shops would give it. */
export function losingGround(shop: FoodMarketState, townShops: readonly FoodMarketState[]): boolean {
  if (townShops.length < 2) return false;
  const total = townShops.reduce((sum, m) => sum + appeal(m), 0);
  return appeal(shop) / total < 1 / townShops.length;
}

/**
 * The campaigns to run from `day` on, and the purchases that bring them about.
 * Called at the end of a day, with `day` the first day they cover. A shop
 * that is losing ground, whose owner can afford it and takes the chance,
 * buys a campaign from the media company `mediaFor` names for it.
 */
export function buyCampaigns(
  markets: Readonly<Record<string, FoodMarketState>>,
  campaigns: Readonly<Record<string, AdCampaign>>,
  day: number,
  random: () => number,
  places: {
    townOf: (shop: FoodMarketState) => string;
    mediaFor: (shop: FoodMarketState) => string | null;
    /** Takes the cost from the owner's savings into the company's till, if the owner has it; false if not. */
    pay: (ownerId: string, companyId: string, cost: number) => boolean;
  },
): { campaigns: Record<string, AdCampaign>; purchases: CampaignPurchase[] } {
  const running = runningCampaigns(campaigns, day);
  const bought: Record<string, AdCampaign> = { ...running };
  const purchases: CampaignPurchase[] = [];
  const shops = Object.values(markets).filter((m) => m.kind === 'shop' && !m.wrecked);
  const shopsIn = new Map<string, FoodMarketState[]>();
  for (const shop of shops) {
    const town = places.townOf(shop);
    shopsIn.set(town, [...(shopsIn.get(town) ?? []), shop]);
  }
  for (const shop of [...shops].sort((a, b) => a.id.localeCompare(b.id))) {
    if (running[shop.id] || shop.ownerId === PLAYER_ID) continue;
    const townId = places.townOf(shop);
    if (!losingGround(shop, shopsIn.get(townId) ?? [])) continue;
    if (random() * 100 >= AD_RULES.buyChancePercent) continue;
    const cost = campaignCost(shop);
    const companyId = places.mediaFor(shop);
    if (companyId === null) continue;
    if (!places.pay(shop.ownerId, companyId, cost)) continue;
    purchases.push({ marketId: shop.id, ownerId: shop.ownerId, companyId, cost });
    bought[shop.id] = { marketId: shop.id, townId, until: day + AD_RULES.days - 1 };
  }
  return { campaigns: bought, purchases };
}
