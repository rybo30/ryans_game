import { describe, expect, it } from 'vitest';
import { withPlayer } from '../simulation/playerActions';
import { openBusiness } from '../simulation/storefrontOpening';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';
import { chapter1Objective, emptyShopsInTinStreet } from './chapter1Goals';
import { applyEffect, nextOpeningScene, OPENING_CAST, type StagedScene } from './martaOpening';
import { DOWNFALL_BEATS, giveLifeSavings, noteBusiness, WRECK_AFTER_DAYS } from './playerDownfall';
import { markDone, newStory, nextChapter, type StoryState } from './storyState';

function newGame(): { world: WorldState; story: StoryState } {
  return giveLifeSavings(withPlayer(tutorialWorld(7), 'tin-street'), newStory());
}

function afterOpening(): { world: WorldState; story: StoryState } {
  let state = newGame();
  for (let i = 0; i < 2; i++) {
    const scene = nextOpeningScene(state.world, state.story, { hasCreature: true, nearShop: true }) as StagedScene;
    for (const line of scene.lines) if (line.effect) state = applyEffect(state.world, state.story, scene, line.effect);
  }
  return state;
}

describe("Chapter 1's goal on screen", () => {
  it('starts by sending the player to Marta, with an arrow over her', () => {
    const { world, story } = newGame();
    const goal = chapter1Objective(world, story, false)!;
    expect(goal.text).toContain('Marta');
    expect(goal.targets).toEqual([{ buildingId: world.markets[OPENING_CAST.shopId].buildingId, personId: OPENING_CAST.ownerId }]);
  });

  it('with an egg taken, points back to her shop', () => {
    const { world, story } = newGame();
    expect(chapter1Objective(world, story, true)!.text).toContain('show Marta');
  });

  it("after the opening, points to Tin Street's empty shops", () => {
    const { world, story } = afterOpening();
    const goal = chapter1Objective(world, story, true)!;
    expect(goal.text).toContain('empty shops');
    expect(emptyShopsInTinStreet(world).length).toBeGreaterThan(0);
    expect(goal.targets).toEqual(emptyShopsInTinStreet(world).map((buildingId) => ({ buildingId })));
  });

  it('once the player owns a business, says when to check on it, then to check on it', () => {
    let { world, story } = afterOpening();
    const opened = openBusiness(world, emptyShopsInTinStreet(world)[0], 'shop');
    if (!opened.outcome.done) throw new Error(opened.outcome.reason);
    world = opened.world;
    story = noteBusiness(world, story);
    const business = [{ buildingId: world.markets[opened.outcome.marketId].buildingId }];
    const waiting = chapter1Objective(world, story, true)!;
    expect(waiting.text).toContain(`day ${world.day + WRECK_AFTER_DAYS}`);
    expect(waiting.targets).toEqual(business);
    const later = { ...world, day: world.day + WRECK_AFTER_DAYS };
    expect(chapter1Objective(later, story, true)!.text).toContain('check on your business');
  });

  it('is gone once Voss has had his answer, and outside Chapter 1', () => {
    const { world, story } = newGame();
    expect(chapter1Objective(world, markDone(story, DOWNFALL_BEATS.offered), true)).toBeNull();
    expect(chapter1Objective(world, nextChapter(story), true)).toBeNull();
  });
});
