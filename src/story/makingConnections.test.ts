import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { DEFAULT_PLAYER } from '../player/character';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldState } from '../simulation/world';
import { buildingById, gateOf } from '../world/worldMap';
import { GANG_LEADER_ID, WEIR_WOLVES } from './chapter3Lines';
import {
  beatGangMember,
  CHAPTER_3_BEATS,
  chapter3Hideout,
  chapter3Objective,
  chapter3Politician,
  gangBeaten,
  HIDEOUT_AGAIN_SCENE,
  nextChapter3Scene,
  nextGangFighter,
  noteChapter3Cast,
  playedChapter3Scene,
  type Chapter3Context,
} from './makingConnections';
import { MILLWICK_ROAD_TRAINERS } from './roadTrainers';
import { noteMillwick, RIVAL_ID } from './rockBottom';
import { newStory, nextChapter, type StoryState } from './storyState';

const player = DEFAULT_PLAYER;

/** A real world, the player in Millwick, the story in Chapter 3 with Millwick reached. */
function inMillwick(): { world: WorldState; story: StoryState } {
  const world = withPlayer(createWorldState(7), 'millwick');
  const story = noteChapter3Cast(world, noteMillwick(world, nextChapter(nextChapter(newStory())), 'millwick'));
  return { world, story };
}

function context(world: WorldState, story: StoryState, nearHideout: boolean, townHere = 'millwick', after: Partial<Chapter3Context> = {}): Chapter3Context {
  const hideout = chapter3Hideout(world, story);
  return { townHere, isNear: (id) => nearHideout && id === hideout, nearestBuilding: () => 'millwick/building-10-10', party: 'healed', justLost: null, ...after };
}

/** The story with every one of the gang beaten. */
function allBeaten(story: StoryState): StoryState {
  return WEIR_WOLVES.reduce((s, f) => beatGangMember(s, f.id), story);
}

describe('Chapter 3: the cast', () => {
  it("the councillor is one of Millwick's real politicians, and the hideout a real Millwick shop at street level", () => {
    const { world, story } = inMillwick();
    const politician = chapter3Politician(world, story)!;
    expect(world.politicians[politician]).toBeDefined();
    expect(world.people[politician].townId).toBe('millwick');
    const hideout = chapter3Hideout(world, story)!;
    expect(townOfBuilding(hideout)).toBe('millwick');
    expect(buildingById(hideout).kind).toBe('storefront');
    const market = Object.values(world.markets).find((m) => m.buildingId === hideout)!;
    expect(market.ownerId).not.toBe(PLAYER_ID);
    expect(market.ownerId).not.toBe(politician);
  });

  it('is remembered, so it stays the same all chapter, and a councillor who is gone is stood in for', () => {
    const { world, story } = inMillwick();
    const politician = chapter3Politician(world, story)!;
    expect(story.choices['ch3-politician']).toBe(politician);
    expect(story.choices['ch3-hideout']).toBe(chapter3Hideout(world, story));
    const { [politician]: _gone, ...politicians } = world.politicians;
    const stand = chapter3Politician({ ...world, politicians }, story);
    expect(stand).not.toBe(politician);
    expect(stand).not.toBeNull();
  });

  it("isn't picked before Chapter 3 reaches Millwick", () => {
    const world = withPlayer(createWorldState(7), 'crestview');
    expect(noteChapter3Cast(world, nextChapter(nextChapter(newStory()))).choices['ch3-politician']).toBeUndefined();
  });
});

describe('Chapter 3: the Weir Wolves', () => {
  it('are a story-only gang of real creature teams, the leader last and strongest, tougher than the road before them', () => {
    expect(WEIR_WOLVES[WEIR_WOLVES.length - 1].id).toBe(GANG_LEADER_ID);
    const strength = (t: (typeof WEIR_WOLVES)[number]) => t.team.reduce((sum, c) => sum + c.level, 0);
    const toughestRoad = Math.max(...MILLWICK_ROAD_TRAINERS.map(strength));
    for (const f of WEIR_WOLVES) {
      for (const c of f.team) expect(() => getSpecies(c.speciesId)).not.toThrow();
      expect(strength(f)).toBeGreaterThan(toughestRoad);
      expect(f.prize).toBe(0);
    }
    for (let i = 1; i < WEIR_WOLVES.length; i++) expect(strength(WEIR_WOLVES[i])).toBeGreaterThan(strength(WEIR_WOLVES[i - 1]));
  });

  it('are fought one at a time, and stay beaten', () => {
    let story = newStory();
    expect(nextGangFighter(story)?.id).toBe(WEIR_WOLVES[0].id);
    story = beatGangMember(story, WEIR_WOLVES[0].id);
    expect(nextGangFighter(story)?.id).toBe(WEIR_WOLVES[1].id);
    expect(gangBeaten(story)).toBe(1);
    expect(nextGangFighter(allBeaten(story))).toBeNull();
  });
});

describe('Chapter 3: the scenes, in order', () => {
  it('the councillor meets the player as soon as they are in Millwick, and not before', () => {
    const { world, story } = inMillwick();
    expect(nextChapter3Scene(world, story, player, context(world, story, false, 'crestview'))).toBeNull();
    const scene = nextChapter3Scene(world, story, player, context(world, story, false))!;
    expect(scene.beatId).toBe(CHAPTER_3_BEATS.welcome);
    expect(scene.actorIds).toEqual([chapter3Politician(world, story)]);
    expect(scene.lines.some((l) => l.speakerId === PLAYER_ID)).toBe(true);
    for (const line of scene.lines) expect(line.text).not.toMatch(/[{}]/);
    expect(scene.lines.some((l) => l.text.includes(world.people[scene.actorIds[0]].name.split(' ').pop()!))).toBe(true);
  });

  it('then the hideout scene, at its door, with the gang still standing; the second time, a shorter one', () => {
    const { world } = inMillwick();
    let { story } = inMillwick();
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    expect(nextChapter3Scene(world, story, player, context(world, story, false))).toBeNull();
    const first = nextChapter3Scene(world, story, player, context(world, story, true))!;
    expect(first.beatId).toBe(CHAPTER_3_BEATS.hideout);
    expect(first.buildingId).toBe(chapter3Hideout(world, story));
    expect(first.actorIds).toEqual([chapter3Politician(world, story), ...WEIR_WOLVES.map((f) => f.id)]);
    story = beatGangMember(playedChapter3Scene(story, first), WEIR_WOLVES[0].id);
    const again = nextChapter3Scene(world, story, player, context(world, story, true))!;
    expect(again.beatId).toBe(HIDEOUT_AGAIN_SCENE);
    expect(again.actorIds).not.toContain(WEIR_WOLVES[0].id);
    expect(playedChapter3Scene(story, again)).toBe(story);
  });

  it('after a lost fight, leaves the player alone to heal, then starts again without them having to walk off', () => {
    const { world } = inMillwick();
    let { story } = inMillwick();
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, true))!);
    const scene = (after: Partial<Chapter3Context>) => nextChapter3Scene(world, story, player, context(world, story, true, 'millwick', after))?.beatId;
    expect(scene({ party: 'down', justLost: 'hurt' })).toBeUndefined();
    expect(scene({ party: 'hurt', justLost: 'hurt' })).toBeUndefined();
    expect(scene({ party: 'healed', justLost: 'hurt' })).toBe(HIDEOUT_AGAIN_SCENE);
    // Given up with nobody hurt: not dragged straight back in.
    expect(scene({ party: 'healed', justLost: 'unhurt' })).toBeUndefined();
    // Walked away and back (or loaded the game): anyone who can fight will do, but nobody is dragged in with none.
    expect(scene({ party: 'hurt', justLost: null })).toBe(HIDEOUT_AGAIN_SCENE);
    expect(scene({ party: 'down', justLost: null })).toBeUndefined();
  });

  it('once all are beaten, the gang runs off; then the councillor and the rival, and Chapter 3 ends', () => {
    const { world } = inMillwick();
    let { story } = inMillwick();
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, true))!);
    story = allBeaten(story);
    const flees = nextChapter3Scene(world, story, player, context(world, story, true))!;
    expect(flees.beatId).toBe(CHAPTER_3_BEATS.gangFlees);
    expect(flees.lines.some((l) => l.speakerId === GANG_LEADER_ID && l.text.includes('good guys'))).toBe(true);
    story = playedChapter3Scene(story, flees);
    const doubleCross = nextChapter3Scene(world, story, player, context(world, story, true))!;
    expect(doubleCross.beatId).toBe(CHAPTER_3_BEATS.doubleCross);
    expect(doubleCross.actorIds).toEqual([chapter3Politician(world, story), RIVAL_ID]);
    expect(doubleCross.lines.some((l) => l.speakerId === RIVAL_ID && l.text.includes('dirty work'))).toBe(true);
    story = playedChapter3Scene(story, doubleCross);
    expect(story.chapter).toBe(4);
    expect(nextChapter3Scene(world, story, player, context(world, story, true))).toBeNull();
  });
});

describe("Chapter 3's goal on screen", () => {
  it('the road east, then Millwick, then the hideout with a count, then back to the hideout', () => {
    const { world, story } = inMillwick();
    const onRoad = nextChapter(nextChapter(newStory()));
    expect(chapter3Objective(world, onRoad)?.targets).toEqual([{ tile: gateOf('millwick', 'west') }]);
    expect(chapter3Objective(world, story)?.targets).toEqual([]);
    const welcomed = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    const fighting = chapter3Objective(world, welcomed)!;
    expect(fighting.text).toContain(`0/${WEIR_WOLVES.length}`);
    expect(fighting.targets).toEqual([{ buildingId: chapter3Hideout(world, story), personId: chapter3Politician(world, story) }]);
    expect(chapter3Objective(world, allBeaten(welcomed))?.targets).toEqual([{ buildingId: chapter3Hideout(world, story) }]);
    expect(chapter3Objective(world, nextChapter(welcomed))).toBeNull();
  });
});
