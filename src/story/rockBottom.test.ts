import { describe, expect, it } from 'vitest';
import { extort, record, rob, withPlayer } from '../simulation/playerActions';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';
import { CRESTVIEW_PIT } from '../simulation/storySeeds';
import { buildingById, gateOf } from '../world/worldMap';
import { fillLine, KNUCKLES_GREETING } from './chapter2Lines';
import type { StagedScene } from './martaOpening';
import {
  chapter2Objective,
  isRockBottomScene,
  metRival,
  nextKnucklesScene,
  nextRivalScene,
  noteArrival,
  notePitWin,
  noteThreats,
  RIVAL_ASKS_SCENE,
  RIVAL_ID,
  rivalMetDay,
  rivalOf,
  ROCK_BOTTOM_BEATS,
  THREATS_NEEDED,
  threatenedOwners,
  withRival,
} from './rockBottom';
import { DEFAULT_PLAYER, type MadeCharacter } from '../player/character';
import { isDone, markDone, newStory, nextChapter, type StoryState } from './storyState';

/** A game in Chapter 2, the player in Crestview. */
function inChapter2(): { world: WorldState; story: StoryState } {
  const world = withPlayer(tutorialWorld(7), 'crestview');
  return { world, story: noteArrival(world, nextChapter(newStory()), 'crestview') };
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

describe('Chapter 2: the goal on screen and its arrows', () => {
  it('points at two real Crestview owners who can be leaned on, then at the pit once both are threatened', () => {
    let { world, story } = inChapter2();
    story = noteThreats(world, story);
    const first = chapter2Objective(world, story)!;
    expect(first.text).toContain('(0/2)');
    expect(first.targets).toHaveLength(THREATS_NEEDED);
    for (const target of first.targets as { buildingId: string; personId?: string }[]) {
      const market = Object.values(world.markets).find((m) => m.buildingId === target.buildingId)!;
      expect(townOfBuilding(market.buildingId)).toBe('crestview');
      expect(market.ownerId).toBe(target.personId);
      expect(world.people[market.ownerId].role).not.toBe('politician');
      expect(market.kind).not.toBe('pit');
      expect(buildingById(market.buildingId).kind).toBe('storefront');
    }
    // The player threatens both: the goal moves on to Knuckles Barr's pit.
    for (const target of first.targets as { buildingId: string; personId?: string }[]) {
      const marketId = Object.keys(world.markets).find((id) => world.markets[id].buildingId === target.buildingId)!;
      world = extort(world, marketId).world;
      story = noteThreats(world, story);
    }
    expect(threatenedOwners(story)).toHaveLength(2);
    expect(chapter2Objective(world, story)).toEqual({ text: expect.stringContaining('pit'), targets: [{ buildingId: CRESTVIEW_PIT }] });
  });

  it('after one threat, points only at someone not yet threatened', () => {
    let { world, story } = inChapter2();
    story = noteThreats(world, story);
    type AtBuilding = { buildingId: string; personId?: string };
    const [target] = chapter2Objective(world, story)!.targets as AtBuilding[];
    const marketId = Object.keys(world.markets).find((id) => world.markets[id].buildingId === target.buildingId)!;
    world = extort(world, marketId).world;
    story = noteThreats(world, story);
    const next = chapter2Objective(world, story)!;
    expect(next.text).toContain('(1/2)');
    expect(next.targets).toHaveLength(1);
    expect((next.targets[0] as AtBuilding).personId).not.toBe(target.personId);
  });

  it('shows nothing outside Chapter 2, or once the rival is met', () => {
    const { world, story } = inChapter2();
    expect(chapter2Objective(world, newStory())).toBeNull();
    expect(chapter2Objective(world, metRival(notePitWin(story, 'crestview', 'won', 'pit-building'), world.day))).toBeNull();
  });

  it('after the first win, points back to that pit until the rival is met', () => {
    const { world, story } = inChapter2();
    const won = notePitWin(story, 'crestview', 'won', 'pit-building');
    expect(chapter2Objective(world, won)?.targets).toEqual([{ buildingId: 'pit-building' }]);
  });
});

describe("Chapter 2: Knuckles Barr's greeting", () => {
  const words = { name: 'Ryan', playerGender: 'man' as const };

  it('plays at the pit door once, in Chapter 2, in his words', () => {
    const { world, story } = inChapter2();
    expect(nextKnucklesScene(world, story, words, false)).toBeNull();
    expect(nextKnucklesScene(world, newStory(), words, true)).toBeNull();
    const scene = nextKnucklesScene(world, story, words, true) as StagedScene;
    expect(scene).toMatchObject({ beatId: ROCK_BOTTOM_BEATS.knuckles, buildingId: CRESTVIEW_PIT, actorIds: ['knuckles-barr'] });
    expect(scene.lines.map((l) => l.text)).toEqual(KNUCKLES_GREETING.map((l) => l.text));
    expect(isRockBottomScene(scene)).toBe(true);
    expect(nextKnucklesScene(world, markDone(story, scene.beatId), words, true)).toBeNull();
  });

  it("is skipped if Knuckles no longer runs the pit", () => {
    const { world, story } = inChapter2();
    const sold = { ...world, markets: { ...world.markets, 'crestview-pit': { ...world.markets['crestview-pit'], ownerId: 'marta' } } };
    expect(nextKnucklesScene(sold, story, words, true)).toBe('skip');
  });
});

describe("Chapter 2's lines", () => {
  it("fill in the player's and the rival's names and pronouns, and leave anything unknown as written", () => {
    expect(fillLine("Yep, that's {player-them}!", { name: 'Ryan', playerGender: 'woman' })).toBe("Yep, that's her!");
    expect(fillLine("I'll make sure {player-they} can't go anywhere.", { name: 'Ryan', playerGender: 'non-binary' })).toBe("I'll make sure they can't go anywhere.");
    expect(fillLine('{rival} brought {their} crew for {name}.', { name: 'Ryan', playerGender: 'man', rival: 'Jo', rivalGender: 'man' })).toBe('Jo brought his crew for Ryan.');
    expect(fillLine('{rival}?', { name: 'Ryan', playerGender: 'man' })).toBe('{rival}?');
  });
});

describe('Chapter 2: the road north', () => {
  it('begins by pointing up the road to Crestview, until the player is first there', () => {
    const world = withPlayer(tutorialWorld(7), 'tin-street');
    let story = nextChapter(newStory());
    const road = chapter2Objective(world, story)!;
    expect(road.text).toContain('Crestview');
    expect(road.targets).toEqual([{ tile: gateOf('crestview', 'south') }]);
    story = noteArrival(world, story, 'tin-street');
    expect(chapter2Objective(world, story)?.text).toContain('Head north');
    story = noteArrival(world, story, 'crestview');
    expect(chapter2Objective(world, story)?.text).toContain('Threaten');
    // (Once there, leaving again doesn't send the goal back to the road.)
    expect(noteArrival(world, story, null)).toBe(story);
  });
});

describe('Chapter 2: "Do you remember me?"', () => {
  const player: MadeCharacter = { ...DEFAULT_PLAYER, name: 'Sam', gender: 'woman' };
  const rival: MadeCharacter = { name: 'Rex', gender: 'man', look: { skin: 0xf1c27d, hair: 0x111111, shirt: 0x3355aa, legs: 0x222222, hat: 'cap' } };
  const near = () => true;
  const won = () => notePitWin(nextChapter(newStory()), 'crestview', 'won', 'pit-building');

  it('counts only a win, in Crestview, in Chapter 2, once', () => {
    const ch2 = nextChapter(newStory());
    expect(isDone(notePitWin(ch2, 'crestview', 'lost', 'b'), ROCK_BOTTOM_BEATS.firstWin)).toBe(false);
    expect(isDone(notePitWin(ch2, 'tin-street', 'won', 'b'), ROCK_BOTTOM_BEATS.firstWin)).toBe(false);
    expect(isDone(notePitWin(newStory(), 'crestview', 'won', 'b'), ROCK_BOTTOM_BEATS.firstWin)).toBe(false);
    const story = won();
    expect(isDone(story, ROCK_BOTTOM_BEATS.firstWin)).toBe(true);
    expect(notePitWin(story, 'crestview', 'won', 'elsewhere')).toBe(story);
  });

  it('waits for the first win and for the player to be near that pit', () => {
    expect(nextRivalScene(nextChapter(newStory()), player, near)).toBeNull();
    expect(nextRivalScene(won(), player, (id) => id !== 'pit-building')).toBeNull();
  });

  it('asks first, before the rival is made, with no name or pronouns of theirs in it', () => {
    const scene = nextRivalScene(won(), player, near)!;
    expect(scene.beatId).toBe(RIVAL_ASKS_SCENE);
    expect(isRockBottomScene(scene)).toBe(false);
    expect(scene.buildingId).toBe('pit-building');
    expect(scene.actorIds).toEqual([RIVAL_ID]);
    expect(scene.lines).toEqual([{ speakerId: RIVAL_ID, text: 'Do you remember me?' }]);
  });

  it('once the rival is made, plays the rest, with the player answering', () => {
    const story = withRival(won(), rival);
    expect(rivalOf(story)).toEqual(rival);
    const scene = nextRivalScene(story, player, near)!;
    expect(scene.beatId).toBe(ROCK_BOTTOM_BEATS.rival);
    expect(scene.lines.map((l) => l.speakerId)).toEqual([RIVAL_ID, PLAYER_ID, RIVAL_ID]);
  });

  it('keeps the first rival made, remembers the day they met, and plays no more after', () => {
    let story = withRival(withRival(won(), rival), { ...rival, name: 'Other' });
    expect(rivalOf(story)?.name).toBe('Rex');
    expect(rivalMetDay(story)).toBeNull();
    story = metRival(story, 12);
    expect(rivalMetDay(story)).toBe(12);
    expect(nextRivalScene(story, player, near)).toBeNull();
  });

  it("reads an unreadable rival record as no rival, so the menu opens again", () => {
    const story = { ...won(), choices: { ...won().choices, rival: '{broken' } };
    expect(rivalOf(story)).toBeNull();
    expect(nextRivalScene(story, player, near)?.beatId).toBe(RIVAL_ASKS_SCENE);
  });
});
