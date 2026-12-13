import { describe, expect, it } from 'vitest';
import { totalMoney } from '../simulation/healthChecks';
import { buyoutPrice } from '../simulation/directedActions';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { applyEffect, nextOpeningScene, OPENING_BEATS, OPENING_CAST, skipOpening, type StagedScene } from './martaOpening';
import { isDone, newStory } from './storyState';

const ready = { hasCreature: true, nearShop: true };

/** Plays a scene's effects, as the street would when each line is said. */
function play(world: ReturnType<typeof tutorialWorld>, story: ReturnType<typeof newStory>, scene: StagedScene) {
  let state = { world, story };
  for (const line of scene.lines) if (line.effect) state = applyEffect(state.world, state.story, scene, line.effect);
  return state;
}

describe("chapter 1's opening at Marta's shop", () => {
  it('waits until the player has taken an egg and is near the shop', () => {
    const world = tutorialWorld(7);
    expect(nextOpeningScene(world, newStory(), { hasCreature: false, nearShop: true })).toBeNull();
    expect(nextOpeningScene(world, newStory(), { hasCreature: true, nearShop: false })).toBeNull();
  });

  it('first the Crew wrecks the shop, with Marta and up to three of them', () => {
    const world = tutorialWorld(7);
    const scene = nextOpeningScene(world, newStory(), ready) as StagedScene;
    expect(scene.beatId).toBe(OPENING_BEATS.wrecked);
    expect(scene.actorIds[0]).toBe(OPENING_CAST.ownerId);
    expect(scene.actorIds.slice(1).every((id) => world.gangs[OPENING_CAST.gangId].memberIds.includes(id))).toBe(true);
    expect(scene.lines.filter((l) => l.effect)).toHaveLength(1);
    const after = play(world, newStory(), scene);
    expect(after.world.markets[OPENING_CAST.shopId].wrecked).toBe(true);
    expect(isDone(after.story, OPENING_BEATS.wrecked)).toBe(true);
  });

  it('then Voss names his price out loud, and Marta sells: she loses the shop and her home, and no money is made', () => {
    const first = nextOpeningScene(tutorialWorld(7), newStory(), ready) as StagedScene;
    const wrecked = play(tutorialWorld(7), newStory(), first);
    const scene = nextOpeningScene(wrecked.world, wrecked.story, ready) as StagedScene;
    expect(scene.beatId).toBe(OPENING_BEATS.sold);
    expect(scene.actorIds).toEqual([OPENING_CAST.ownerId, OPENING_CAST.politicianId]);
    const price = buyoutPrice(wrecked.world, OPENING_CAST.politicianId, OPENING_CAST.shopId);
    expect(scene.lines.some((l) => l.speakerId === OPENING_CAST.politicianId && l.text.includes(`${price} coins`))).toBe(true);
    const sold = play(wrecked.world, wrecked.story, scene);
    expect(sold.world.markets[OPENING_CAST.shopId].ownerId).toBe(OPENING_CAST.politicianId);
    expect(sold.world.people[OPENING_CAST.ownerId].homeless).toBe(true);
    expect(totalMoney(sold.world)).toBe(totalMoney(wrecked.world));
    expect(nextOpeningScene(sold.world, sold.story, ready)).toBeNull();
  });

  it("is skipped in a game where Marta no longer runs the shop, so the story goes on", () => {
    const world = tutorialWorld(7);
    const elsewhere = { ...world, markets: { ...world.markets, [OPENING_CAST.shopId]: { ...world.markets[OPENING_CAST.shopId], ownerId: 'someone-else' } } };
    expect(nextOpeningScene(elsewhere, newStory(), ready)).toBe('skip');
    const story = skipOpening(newStory());
    expect(isDone(story, OPENING_BEATS.wrecked) && isDone(story, OPENING_BEATS.sold)).toBe(true);
  });
});
