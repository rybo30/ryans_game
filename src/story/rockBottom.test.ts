import { describe, expect, it } from 'vitest';
import { extort, record, rob, withPlayer } from '../simulation/playerActions';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';
import { noteThreats, threatenedOwners } from './rockBottom';
import { newStory, nextChapter, type StoryState } from './storyState';

/** A game in Chapter 2, the player in Crestview. */
function inChapter2(): { world: WorldState; story: StoryState } {
  return { world: withPlayer(tutorialWorld(7), 'crestview'), story: nextChapter(newStory()) };
}

/** Crestview's food shops, in a fixed order. */
function crestviewShops(world: WorldState): string[] {
  return Object.keys(world.markets)
    .filter((id) => world.markets[id].kind === 'shop' && townOfBuilding(world.markets[id].buildingId) === 'crestview')
    .sort();
}

describe('Chapter 2: the owners the player threatens in Crestview', () => {
  it('remembers an owner the player extorts, once, from the world news', () => {
    let { world, story } = inChapter2();
    story = noteThreats(world, story);
    const shop = crestviewShops(world)[0];
    const done = extort(world, shop);
    expect(done.outcome.done).toBe(true);
    world = done.world;
    story = noteThreats(world, story);
    story = noteThreats(world, story);
    expect(threatenedOwners(story)).toEqual([world.markets[shop].ownerId]);
  });

  it('counts a threat their guard creature saw off, and an owner robbed in the street', () => {
    let { world, story } = inChapter2();
    story = noteThreats(world, story);
    const [first, second] = crestviewShops(world).map((id) => world.markets[id].ownerId).filter((id, i, all) => all.indexOf(id) === i);
    world = record(world, [{ type: 'threat', day: world.day, marketId: null, ownerId: first, byId: PLAYER_ID, act: 'extorted', amount: 0, seenOffBy: 'rhino' }]);
    world = rob(world, second).world;
    story = noteThreats(world, story);
    expect(threatenedOwners(story).sort()).toEqual([first, second].sort());
  });

  it("ignores threats outside Chapter 2, by other people, against people who own nothing in Crestview, and from before the chapter began", () => {
    let { world } = inChapter2();
    const owner = world.markets[crestviewShops(world)[0]].ownerId;
    const threat = (byId: string, ownerId: string, day: number) =>
      ({ type: 'threat', day, marketId: null, ownerId, byId, act: 'robbed', amount: 0 }) as const;
    const nobody = Object.keys(world.people).find((id) => id !== PLAYER_ID && !Object.values(world.markets).some((m) => m.ownerId === id))!;
    world = record(world, [threat(PLAYER_ID, owner, world.day - 1), threat('marta', owner, world.day), threat(PLAYER_ID, nobody, world.day)]);
    expect(threatenedOwners(noteThreats(world, newStory()))).toEqual([]);
    expect(threatenedOwners(noteThreats(world, nextChapter(newStory())))).toEqual([]);
  });

  it('lists owners in the order they were first threatened', () => {
    let { world, story } = inChapter2();
    story = noteThreats(world, story);
    const [a, b] = crestviewShops(world).map((id) => world.markets[id].ownerId).filter((id, i, all) => all.indexOf(id) === i);
    const threat = (ownerId: string, day: number) => ({ type: 'threat', day, marketId: null, ownerId, byId: PLAYER_ID, act: 'robbed', amount: 0 }) as const;
    world = record(world, [threat(b, world.day), threat(a, world.day + 1)]);
    expect(threatenedOwners(noteThreats(world, story))).toEqual([b, a]);
  });
});
