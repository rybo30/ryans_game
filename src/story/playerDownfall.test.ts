import { describe, expect, it } from 'vitest';
import { totalMoney } from '../simulation/healthChecks';
import { withPlayer } from '../simulation/playerActions';
import { openBusiness } from '../simulation/storefrontOpening';
import { buildingsInWorld } from '../world/worldMap';
import { PLAYER_ID } from '../simulation/people';
import { savingsOf } from '../simulation/bankSimulation';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';
import { applyEffect, nextOpeningScene, OPENING_CAST, type StagedScene } from './martaOpening';
import {
  answerOffer,
  applyDownfallEffect,
  DOWNFALL_BEATS,
  giveLifeSavings,
  LIFE_SAVINGS,
  nextDownfallScene,
  noteBusiness,
  playerBusinessesInTinStreet,
  WRECK_AFTER_DAYS,
  wreckingGang,
  type DownfallScene,
} from './playerDownfall';
import { isDone, newStory, type StoryState } from './storyState';

const watching = { name: 'Ryan', isNear: () => true };

/** A Tin Street game just after the opening: Marta sold to Voss, and the player has their life savings. */
function afterOpening(): { world: WorldState; story: StoryState } {
  let state = giveLifeSavings(withPlayer(tutorialWorld(7), 'tin-street'), newStory());
  for (let i = 0; i < 2; i++) {
    const scene = nextOpeningScene(state.world, state.story, { hasCreature: true, nearShop: true }) as StagedScene;
    for (const line of scene.lines) if (line.effect) state = applyEffect(state.world, state.story, scene, line.effect);
  }
  return state;
}

/** The player opens a food shop in one of Tin Street's empty storefronts. */
function openShop(world: WorldState): { world: WorldState; marketId: string } {
  const used = new Set(Object.values(world.markets).map((m) => m.buildingId));
  const empty = buildingsInWorld('tin-street', world.built ?? {}).filter((b) => b.kind === 'storefront' && !used.has(b.id));
  const opened = openBusiness(world, empty[0].id, 'shop');
  if (!opened.outcome.done) throw new Error(`Couldn't open a shop: ${opened.outcome.reason}`);
  return { world: opened.world, marketId: opened.outcome.marketId };
}

/** After the opening, the player buys a Tin Street business, and the days pass until the Crew comes. */
function owningOne(): { world: WorldState; story: StoryState; marketId: string } {
  const { world, story } = afterOpening();
  const { world: bought, marketId } = openShop(world);
  const noted = noteBusiness(bought, story);
  return { world: { ...bought, day: bought.day + WRECK_AFTER_DAYS }, story: noted, marketId };
}

function play(state: { world: WorldState; story: StoryState }, scene: DownfallScene) {
  for (const line of scene.lines) if (line.effect) state = applyDownfallEffect(state.world, state.story, scene, line.effect);
  return state;
}

describe('the life savings', () => {
  it('are given once: enough to buy a business in Tin Street', () => {
    const world = withPlayer(tutorialWorld(7), 'tin-street');
    const once = giveLifeSavings(world, newStory());
    expect(once.world.people[PLAYER_ID].bank).toBe(world.people[PLAYER_ID].bank + LIFE_SAVINGS);
    expect(isDone(once.story, DOWNFALL_BEATS.savings)).toBe(true);
    expect(giveLifeSavings(once.world, once.story).world).toBe(once.world);
    const { world: after } = afterOpening();
    expect(() => openShop(after)).not.toThrow();
  });
});

describe("the player's downfall", () => {
  it('waits for the opening, for a business in Tin Street, and for the days to pass', () => {
    const fresh = giveLifeSavings(withPlayer(tutorialWorld(7), 'tin-street'), newStory());
    expect(nextDownfallScene(fresh.world, fresh.story, watching)).toBeNull();
    const { world, story } = afterOpening();
    expect(nextDownfallScene(world, story, watching)).toBeNull();
    const bought = openShop(world).world;
    const noted = noteBusiness(bought, story);
    expect(nextDownfallScene(bought, noted, watching)).toBeNull();
    expect(nextDownfallScene({ ...bought, day: bought.day + WRECK_AFTER_DAYS }, noted, watching)).not.toBeNull();
  });

  it('waits until the player is near their business to watch', () => {
    const { world, story } = owningOne();
    expect(nextDownfallScene(world, story, { name: 'Ryan', isNear: () => false })).toBeNull();
  });

  it('the Crew empties the pockets of the player (by name), then wrecks the business anyway; the coins go to the gang', () => {
    const { world, story, marketId } = owningOne();
    const pocket = 37;
    const rich = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: pocket } } };
    const scene = nextDownfallScene(rich, story, watching)!;
    expect(scene.beatId).toBe(DOWNFALL_BEATS.wrecked);
    expect(scene.lines[0].text).toContain('Ryan');
    expect(scene.lines.map((l) => l.effect).filter(Boolean)).toEqual(['rob', 'wreck']);
    const gangBefore = rich.gangs[OPENING_CAST.gangId].bank;
    const after = play({ world: rich, story }, scene);
    expect(after.world.people[PLAYER_ID].bank).toBe(0);
    expect(after.world.gangs[OPENING_CAST.gangId].bank).toBe(gangBefore + pocket);
    expect(after.world.markets[marketId].wrecked).toBe(true);
    expect(totalMoney(after.world)).toBe(totalMoney(rich));
    expect(isDone(after.story, DOWNFALL_BEATS.robbed) && isDone(after.story, DOWNFALL_BEATS.wrecked)).toBe(true);
  });

  it('then Voss offers his price, and the player may sell: Voss pays and takes it, Chapter 1 ends', () => {
    const start = owningOne();
    const wrecked = play(start, nextDownfallScene(start.world, start.story, watching)!);
    const scene = nextDownfallScene(wrecked.world, wrecked.story, watching)!;
    expect(scene.beatId).toBe(DOWNFALL_BEATS.offered);
    expect(scene.actorIds).toEqual([OPENING_CAST.politicianId]);
    expect(scene.choice?.options.map((o) => o.id)).toEqual(['sell', 'keep']);
    const savings = savingsOf(wrecked.world, PLAYER_ID);
    const sold = answerOffer(wrecked.world, wrecked.story, start.marketId, 'sell');
    expect(sold.world.markets[start.marketId].ownerId).toBe(OPENING_CAST.politicianId);
    expect(savingsOf(sold.world, PLAYER_ID)).toBeGreaterThan(savings);
    expect(totalMoney(sold.world)).toBe(totalMoney(wrecked.world));
    expect(sold.story.chapter).toBe(2);
    expect(sold.story.choices['voss-offer']).toBe('sell');
    expect(nextDownfallScene(sold.world, sold.story, watching)).toBeNull();
  });

  it('or keep the wreck: it stays theirs, and Chapter 1 ends all the same', () => {
    const start = owningOne();
    const wrecked = play(start, nextDownfallScene(start.world, start.story, watching)!);
    const kept = answerOffer(wrecked.world, wrecked.story, start.marketId, 'keep');
    expect(kept.world.markets[start.marketId].ownerId).toBe(PLAYER_ID);
    expect(kept.world.markets[start.marketId].wrecked).toBe(true);
    expect(kept.story.chapter).toBe(2);
    expect(playerBusinessesInTinStreet(kept.world)).toContain(start.marketId);
    expect(nextDownfallScene(kept.world, kept.story, watching)).toBeNull();
  });

  it("if the Crew has broken up, whichever gang is about comes instead, so the chapter can't get stuck", () => {
    const { world, story } = owningOne();
    // The Crew's members, under another gang's name: the Crew itself is gone.
    const { [OPENING_CAST.gangId]: crew, ...others } = world.gangs;
    const noCrew: WorldState = { ...world, gangs: { ...others, 'other-gang': { ...crew, id: 'other-gang', name: 'The Other Lot' } } };
    const gang = wreckingGang(noCrew);
    expect(gang).toBe('other-gang');
    expect(wreckingGang({ ...world, gangs: others })).toBeNull();
    const scene = nextDownfallScene(noCrew, story, watching)!;
    expect(scene.gangId).toBe(gang);
    expect(scene.actorIds.every((id) => noCrew.gangs[gang!].memberIds.includes(id))).toBe(true);
    const after = play({ world: noCrew, story }, scene);
    expect(isDone(after.story, DOWNFALL_BEATS.wrecked)).toBe(true);
  });
});
