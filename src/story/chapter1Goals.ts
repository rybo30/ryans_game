/**
 * Chapter 1's goal on screen (the user, 2026-12-20): a green line saying
 * what to do next, with arrows to where, from the first step (talk to
 * Marta) to the end of the chapter. It only reads the world and the story.
 */

import type { WorldState } from '../simulation/world';
import { buildingsInWorld } from '../world/worldMap';
import { OPENING_BEATS, OPENING_CAST } from './martaOpening';
import { boughtDay, DOWNFALL_BEATS, LIFE_SAVINGS, playerBusinessesInTinStreet, WRECK_AFTER_DAYS } from './playerDownfall';
import type { Objective } from './rockBottom';
import { isDone, type StoryState } from './storyState';

/** Tin Street's empty storefronts, where the player can open a business, in a fixed order. */
export function emptyShopsInTinStreet(world: WorldState): string[] {
  const taken = new Set(Object.values(world.markets).map((m) => m.buildingId));
  return buildingsInWorld('tin-street', world.built ?? {})
    .filter((b) => b.kind === 'storefront' && !taken.has(b.id))
    .map((b) => b.id)
    .sort();
}

/** What Chapter 1 asks the player to do next. Null outside Chapter 1, or once Voss's offer is answered. */
export function chapter1Objective(world: WorldState, story: StoryState, hasCreature: boolean): Objective | null {
  if (story.chapter !== 1 || isDone(story, DOWNFALL_BEATS.offered)) return null;
  const shop = world.markets[OPENING_CAST.shopId];

  // The opening at Marta's: take an egg, then see what happens at her shop.
  if (!isDone(story, OPENING_BEATS.sold) && shop) {
    const marta = { buildingId: shop.buildingId, personId: OPENING_CAST.ownerId };
    if (!hasCreature) return { text: 'Goal: Marta Quill is giving away creature eggs. Go and talk to her at her shop.', targets: [marta] };
    return { text: "Goal: show Marta your new creature, outside her shop.", targets: [{ buildingId: shop.buildingId }] };
  }

  // The player's own business in Tin Street.
  const mine = playerBusinessesInTinStreet(world);
  const since = boughtDay(story);
  if (since === null || mine.length === 0) {
    const empty = emptyShopsInTinStreet(world);
    return {
      text: `Goal: you have ${LIFE_SAVINGS} coins of life savings. Open a business in one of Tin Street's empty shops.`,
      targets: empty.map((buildingId) => ({ buildingId })),
    };
  }
  const business = { buildingId: world.markets[mine[0]].buildingId };
  const checkDay = since + WRECK_AFTER_DAYS;
  if (world.day < checkDay) {
    return { text: `Goal: your business is open! Press B to run it, and check on it on day ${checkDay}.`, targets: [business] };
  }
  return { text: 'Goal: check on your business in Tin Street.', targets: [business] };
}
