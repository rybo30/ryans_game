/**
 * Media companies (the user's idea, 2026-12-03): a bad name stays with
 * someone, fading a little each day, and nobody goes to jail. Anyone with a
 * bad name (the player, gang members, anyone) can pay a media company to
 * clean up their image, so people will work with them again.
 *
 * - A media company is a business like any other (a FoodMarketState of kind
 *   'media', in a storefront). Anyone opens one in an empty storefront of a
 *   county with people needing their names cleaned and no media company yet,
 *   or whose media companies are all doing very well.
 * - **No suppliers**: it sells a campaign, which costs it nothing but its
 *   people's time, so nearly every coin is margin. Each hand (the owner and
 *   each worker) runs `campaignsPerHand` campaigns a day; turning customers
 *   away makes it take someone on, and idle hands make it let someone go.
 * - **Who buys:** anyone in the county whose notoriety is at least
 *   `wantsCleaningFrom` (too much for a shop owner to hire them) and who has
 *   the price in savings, with `buyChancePercent` chance a day. Mostly
 *   gang members, freshly arrested. Each campaign takes `notorietyCleaned`
 *   off their name. Buyers lean towards the cheaper companies in reach.
 * - **Price:** starts at `priceMultiple` times the town's usual food price.
 *   An owner who turned people away puts it up a step; one who sold nothing
 *   brings it down a step; never below `minPricePercent` nor above
 *   `maxPricePercent` of the list price.
 * - Each campaign pays the council its sales tax, as any sale does.
 */

import { ASSASSIN_RULES } from '../config/economy';
import { createFoodMarket, type FoodMarketState } from './foodMarketSimulation';
import { JUSTICE_RULES } from './justiceSimulation';
import type { PersonState } from './people';
import type { MovingStaff } from './workSimulation';

export const MEDIA_RULES = {
  /** A campaign costs this many times the town's usual food price, to start with. */
  priceMultiple: 12,
  /** Each campaign takes this much notoriety off a name. */
  notorietyCleaned: 40,
  /** A gang's members with bad names may buy a group campaign together, from this many of them. */
  groupMinimum: 2,
  /** A group campaign takes this much notoriety off each member (more than a single campaign does). */
  groupNotorietyCleaned: 60,
  /** Each member of a group pays this much less for each member beyond the first, in percent... */
  groupDiscountPerExtraPercent: 10,
  /** ...up to this much off. */
  groupMaxDiscountPercent: 60,
  /** People want their names cleaned from this much notoriety: as much as stops a shop owner hiring them. */
  wantsCleaningFrom: JUSTICE_RULES.unhireableFrom,
  /** The chance, in percent, that someone who wants their name cleaned and can afford it pays for it today. */
  buyChancePercent: 30,
  /** Campaigns each hand (the owner and each worker) runs in a day. */
  campaignsPerHand: 2,
  /** The most people a media company takes on, besides the owner. */
  maxStaff: 3,
  /** Days to wait after taking someone on before taking on or letting go another. */
  daysBetweenChanges: 7,
  /** It lets someone go when this many campaigns' worth of time went unused in a day. */
  idleToLetGo: 3,
  /** How many people in a county must want their names cleaned before someone opens its first media company. */
  customersToOpen: 2,
  /** A county's media companies all making this many times the hiring line a day draw a competitor. */
  competitorAtProfitMultiple: 3,
  /** How far an owner moves the price in a day, in percent. */
  priceStepPercent: 5,
  /** The price never goes below this share of the list price, in percent... */
  minPricePercent: 50,
  /** ...nor above this. */
  maxPricePercent: 200,
} as const;

/** How a media company staffs up and down: by how many campaigns it turned away, or left unrun. */
export const MEDIA_STAFF: MovingStaff = {
  maxStaff: MEDIA_RULES.maxStaff,
  daysBetweenChanges: MEDIA_RULES.daysBetweenChanges,
  idleToLetGo: MEDIA_RULES.idleToLetGo,
};

/** What a campaign costs at a media company in a town whose usual food price is this. */
export function mediaPrice(foodPrice: number): number {
  return foodPrice * MEDIA_RULES.priceMultiple;
}

/** A new media company, at its list price. */
export function createMedia(id: string, ownerId: string, basePrice: number, buildingId: string): FoodMarketState {
  return { ...createFoodMarket(id, ownerId, basePrice, buildingId, 'media'), price: mediaPrice(basePrice), stock: 0 };
}

/** Campaigns a media company can run today: the owner and each worker (none while wrecked). */
export function campaignsToday(company: FoodMarketState): number {
  return company.wrecked ? 0 : (company.workers.length + 1) * MEDIA_RULES.campaignsPerHand;
}

/** Whether someone wants their name cleaned: too notorious to be hired. (A known assassin doesn't throw good money after it.) */
export function wantsCleaning(person: PersonState): boolean {
  return !person.hits && person.notoriety >= MEDIA_RULES.wantsCleaningFrom;
}

/** What each member of a group campaign pays, for a group of this size (the user's call, 2026-12-05: the bigger the group, the cheaper each one's share). */
export function groupPriceFor(price: number, size: number): number {
  const discount = Math.min(MEDIA_RULES.groupMaxDiscountPercent, (size - 1) * MEDIA_RULES.groupDiscountPerExtraPercent);
  return Math.max(1, Math.ceil((price * (100 - discount)) / 100));
}

/** What a campaign that takes `amount` off a name takes off this one: next to nothing, for someone who has killed for money. */
export const cleanedBy = (person: PersonState, amount: number = MEDIA_RULES.notorietyCleaned): number => (person.hits ? Math.round((amount * ASSASSIN_RULES.cleansPercent) / 100) : amount);

/** Someone's name after a group campaign. */
export function groupCleaned(person: PersonState): PersonState {
  return { ...person, notoriety: Math.max(0, person.notoriety - cleanedBy(person, MEDIA_RULES.groupNotorietyCleaned)) };
}

/** Someone's name after a campaign. */
export function cleaned(person: PersonState): PersonState {
  return { ...person, notoriety: Math.max(0, person.notoriety - cleanedBy(person, MEDIA_RULES.notorietyCleaned)) };
}

/**
 * Tomorrow's price for a media company at `price`, whose list price is
 * `list`: up a step if it turned anyone away, down a step if it ran no
 * campaigns, otherwise as it is; always within the bounds around the list.
 */
export function nextMediaPrice(price: number, list: number, day: { sold: number; turnedAway: number }): number {
  const step = MEDIA_RULES.priceStepPercent / 100;
  let next = price;
  if (day.turnedAway > 0) next = Math.max(price + 1, price * (1 + step));
  else if (day.sold === 0) next = Math.min(price - 1, price * (1 - step));
  const floor = Math.ceil((list * MEDIA_RULES.minPricePercent) / 100);
  const ceiling = Math.floor((list * MEDIA_RULES.maxPricePercent) / 100);
  return Math.max(floor, Math.min(ceiling, Math.round(next)));
}
