import { describe, expect, it } from 'vitest';
import { callOff, killed } from '../simulation/assassins';
import { savingsOf } from '../simulation/bankSimulation';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { playersJob, warnTarget } from '../simulation/playerHits';
import { getSpecies } from '../creatures/creatures';
import { DEFAULT_PLAYER } from '../player/character';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldState } from '../simulation/world';
import { buildingById, gateOf } from '../world/worldMap';
import { GANG_LEADER_ID, WEIR_WOLVES } from './chapter3Lines';
import {
  answerWolfJob,
  atTheHideout,
  beatGangMember,
  CHAPTER_3_BEATS,
  checkChapter3End,
  chapter3Hideout,
  chapter3Objective,
  chapter3Politician,
  gangBeaten,
  HIDEOUT_AGAIN_SCENE,
  nextChapter3Scene,
  nextGangFighter,
  noteWolfJob,
  wolfJob,
  wolfJobEnding,
  wolfJobQuestion,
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
  return { townHere, isNear: (id) => nearHideout && id === hideout, isAt: (id) => nearHideout && id === hideout, nearestBuilding: () => 'millwick/building-10-10', party: 'healed', justLost: null, ...after };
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

  it('makes trouble outside a tavern if Millwick has one, and the lines say which it is', () => {
    const { world } = inMillwick();
    const fresh = noteMillwick(world, nextChapter(nextChapter(newStory())), 'millwick');
    const shops = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === 'millwick' && m.kind === 'shop' && m.ownerId !== PLAYER_ID);
    const last = shops.sort((a, b) => b.id.localeCompare(a.id))[0];
    const withTavern: WorldState = { ...world, markets: { ...world.markets, [last.id]: { ...last, kind: 'tavern' } } };
    for (const [w, word] of [[withTavern, 'tavern'], [world, 'shop']] as const) {
      const story = noteChapter3Cast(w, fresh);
      if (word === 'tavern') expect(chapter3Hideout(w, story)).toBe(last.buildingId);
      const welcomed = playedChapter3Scene(story, nextChapter3Scene(w, story, player, context(w, story, false))!);
      expect(nextChapter3Scene(w, welcomed, player, context(w, welcomed, true))!.lines[0].text).toContain(word);
      expect(chapter3Objective(w, welcomed)!.text).toContain(word);
    }
  });

  it('moves somewhere open if the business closes before the player gets there, and stays put once they have', () => {
    const { world, story } = inMillwick();
    const welcomed = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    const hideout = chapter3Hideout(world, welcomed)!;
    const closed: WorldState = { ...world, markets: Object.fromEntries(Object.entries(world.markets).filter(([, m]) => m.buildingId !== hideout)) };
    const moved = noteChapter3Cast(closed, welcomed);
    const next = chapter3Hideout(closed, moved)!;
    expect(next).not.toBe(hideout);
    expect(moved.choices['ch3-hideout']).toBe(next);
    expect(Object.values(closed.markets).some((m) => m.buildingId === next)).toBe(true);
    expect(chapter3Objective(closed, moved)!.targets).toEqual([{ buildingId: next }]);
    const met = playedChapter3Scene(welcomed, nextChapter3Scene(world, welcomed, player, context(world, welcomed, true))!);
    expect(chapter3Hideout(closed, noteChapter3Cast(closed, met))).toBe(hideout);
  });

  it('has the councillor lead the way from the welcome until the player meets the gang, then stay to the end', () => {
    const { world, story } = inMillwick();
    expect(atTheHideout(world, story)).toBeNull();
    const welcomed = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    expect(atTheHideout(world, welcomed)).toEqual({ buildingId: chapter3Hideout(world, story), politicianId: chapter3Politician(world, story), gangIds: WEIR_WOLVES.map((f) => f.id), leading: true });
    const met = playedChapter3Scene(welcomed, nextChapter3Scene(world, welcomed, player, context(world, welcomed, true))!);
    expect(atTheHideout(world, met)!.leading).toBe(false);
    expect(atTheHideout(world, beatGangMember(met, WEIR_WOLVES[0].id))!.gangIds).toEqual([GANG_LEADER_ID]);
    expect(atTheHideout(world, { ...met, done: [...met.done, CHAPTER_3_BEATS.doubleCross] })).toBeNull();
  });

  it("isn't picked before Chapter 3 reaches Millwick", () => {
    const world = withPlayer(createWorldState(7), 'crestview');
    expect(noteChapter3Cast(world, nextChapter(nextChapter(newStory()))).choices['ch3-politician']).toBeUndefined();
  });
});

describe('Chapter 3: the Weir Wolves', () => {
  it('are two story-only fighters with real creature teams, the leader last and strongest, and the hardest fights so far', () => {
    expect(WEIR_WOLVES).toHaveLength(2);
    expect(WEIR_WOLVES[WEIR_WOLVES.length - 1].id).toBe(GANG_LEADER_ID);
    const strength = (t: (typeof WEIR_WOLVES)[number]) => t.team.reduce((sum, c) => sum + c.level, 0);
    const toughestRoad = Math.max(...MILLWICK_ROAD_TRAINERS.map(strength));
    for (const f of WEIR_WOLVES) {
      for (const c of f.team) expect(() => getSpecies(c.speciesId)).not.toThrow();
      expect(strength(f)).toBeGreaterThan(toughestRoad);
      expect(f.team.every((c) => c.level === 13 || c.level === 14)).toBe(true);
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

describe('Chapter 3: the job, after the double-cross', () => {
  /** The gang beaten and the double-cross played. */
  const crossed = () => {
    const { world, story: start } = inMillwick();
    let story = playedChapter3Scene(start, nextChapter3Scene(world, start, player, context(world, start, false))!);
    story = allBeaten(playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, true))!));
    for (let i = 0; i < 2; i++) story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, true))!);
    return { world, story };
  };
  const took = () => {
    const { world, story } = crossed();
    return answerWolfJob(world, story, true, () => 'round the corner');
  };

  it('is offered only then, once the player has walked away, about a real person in Millwick, paid for by the real councillor', () => {
    const { world, story } = crossed();
    expect(story.chapter).toBe(3);
    expect(checkChapter3End(world, story)).toBe(story);
    expect(nextChapter3Scene(world, story, player, context(world, story, true))).toBeNull();
    expect(nextChapter3Scene(world, story, player, context(world, story, false, 'crestview'))).toBeNull();
    expect(nextChapter3Scene(world, story, player, context(world, story, false, 'millwick', { streetClear: false }))).toBeNull();
    const scene = nextChapter3Scene(world, story, player, context(world, story, false))!;
    expect(scene.beatId).toBe(CHAPTER_3_BEATS.wolfJob);
    const job = wolfJob(world, story)!;
    expect(world.people[job.targetId].townId).toBe('millwick');
    expect(job.hirerId).toBe(chapter3Politician(world, story));
    expect(scene.lines.some((l) => l.text.includes(world.people[job.targetId].name))).toBe(true);
    for (const line of scene.lines) expect(line.text).not.toMatch(/[{}]/);
    expect(wolfJobQuestion(world, story)!.line).not.toMatch(/[{}]/);
    // Asked again until it's answered.
    expect(playedChapter3Scene(story, scene)).toBe(story);
  });

  it('ends the chapter if the player says no', () => {
    const { world, story } = crossed();
    const no = answerWolfJob(world, story, false, () => '');
    expect(no.world).toBe(world);
    expect(wolfJobEnding(no.story)).toBe('refused');
    expect(nextChapter3Scene(world, no.story, player, context(world, no.story, false))).toBeNull();
    expect(checkChapter3End(world, no.story).chapter).toBe(4);
  });

  it('pays now, points the way, and can be done for real, which gives the councillor everything', () => {
    const { world: before } = crossed();
    const { world, story, lines } = took();
    for (const line of lines) expect(line).not.toMatch(/[{}]/);
    const job = playersJob(world)!;
    expect(savingsOf(world, PLAYER_ID)).toBeGreaterThan(savingsOf(before, PLAYER_ID));
    expect(totalMoney(world)).toBe(totalMoney(before));
    expect(chapter3Objective(world, story)!.text).toContain(world.people[job.targetId].name);
    const { world: after } = killed(world, job);
    expect(after.people[job.targetId]).toBeUndefined();
    expect(Object.values(world.markets).filter((m) => m.ownerId === job.targetId).every((m) => after.markets[m.id].ownerId === job.hirerId)).toBe(true);
    expect(totalMoney(after)).toBe(totalMoney(before));
    const known = checkWorld(before);
    expect(checkWorld(after).filter((p) => !known.includes(p))).toEqual([]);
  });

  it('holds the chapter open until it is done or the target warned, then the client shows up and Chapter 4 begins', () => {
    const { world, story } = took();
    const job = playersJob(world)!;
    const target = world.people[job.targetId].name;
    expect(checkChapter3End(world, story).chapter).toBe(3);
    expect(nextChapter3Scene(world, story, player, context(world, story, false))).toBeNull();
    for (const [w, how] of [[warnTarget(world, job), 'warned'], [killed(world, job).world, 'done']] as const) {
      const over = noteWolfJob(story, how);
      expect(checkChapter3End(w, over).chapter).toBe(3);
      const client = nextChapter3Scene(w, over, player, context(w, over, false))!;
      expect(client.beatId).toBe(CHAPTER_3_BEATS.client);
      expect(client.lines.some((l) => l.text.includes(target))).toBe(true);
      for (const line of client.lines) expect(line.text).not.toMatch(/[{}]/);
      expect(playedChapter3Scene(over, client).chapter).toBe(4);
    }
  });

  it('is offered again, with somebody else to do it to, if it comes to nothing', () => {
    const { world, story } = took();
    const first = playersJob(world)!;
    const missed = callOff(world, first).world;
    expect(checkChapter3End(missed, story).chapter).toBe(3);
    expect(nextChapter3Scene(missed, story, player, context(missed, story, false))!.beatId).toBe(CHAPTER_3_BEATS.wolfJob);
    const again = answerWolfJob(missed, story, true, () => 'over there');
    const second = playersJob(again.world)!;
    expect(second.targetId).not.toBe(first.targetId);
    const client = nextChapter3Scene(killed(again.world, second).world, noteWolfJob(again.story, 'done'), player, context(world, story, false))!;
    expect(client.lines.some((l) => l.text.includes(world.people[second.targetId].name))).toBe(true);
    // Or the player can say no the second time.
    expect(checkChapter3End(missed, answerWolfJob(missed, story, false, () => '').story).chapter).toBe(4);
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

  it('once all are beaten, the gang runs off; then the councillor and the rival, with Chapter 3 still going', () => {
    const { world } = inMillwick();
    let { story } = inMillwick();
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, false))!);
    story = playedChapter3Scene(story, nextChapter3Scene(world, story, player, context(world, story, true))!);
    story = allBeaten(story);
    const flees = nextChapter3Scene(world, story, player, context(world, story, true))!;
    expect(flees.beatId).toBe(CHAPTER_3_BEATS.gangFlees);
    expect(flees.lines.some((l) => l.speakerId === GANG_LEADER_ID && l.text.includes('good guys'))).toBe(true);
    expect(flees.lines.some((l) => l.text.includes('trafficking'))).toBe(true);
    story = playedChapter3Scene(story, flees);
    const doubleCross = nextChapter3Scene(world, story, player, context(world, story, true))!;
    expect(doubleCross.beatId).toBe(CHAPTER_3_BEATS.doubleCross);
    expect(doubleCross.actorIds).toEqual([chapter3Politician(world, story), RIVAL_ID]);
    expect(doubleCross.lines.some((l) => l.speakerId === RIVAL_ID && l.text.includes('dirty work'))).toBe(true);
    story = playedChapter3Scene(story, doubleCross);
    expect(story.chapter).toBe(3);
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
    expect(fighting.targets).toEqual([{ buildingId: chapter3Hideout(world, story) }]);
    expect(chapter3Objective(world, allBeaten(welcomed))?.targets).toEqual([{ buildingId: chapter3Hideout(world, story) }]);
    expect(chapter3Objective(world, nextChapter(welcomed))).toBeNull();
  });
});
