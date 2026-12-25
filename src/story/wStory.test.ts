import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { newStory, parseStory, type StoryState } from './storyState';
import { applyEffects, castParts, gangWith, suiting } from './subplots';
import { chosenEndings, grownWorld } from './subplotsForTests';
import { afterBeat, dropStaleTale, TALE_RULES } from './wStory';
import { W_STORIES } from './wStoryDeck';

const world = grownWorld(withPlayer(createWorldState(5)));
const town = Object.values(world.people).find((p) => p.role === 'worker')!.townId;
const creature = { speciesId: 'rhino', level: 9, attack: 9, health: 9 };
const everyone = () => true;

describe.each(W_STORIES.map((w) => [w.id, w] as const))('%s', (_id, tale) => {
  const cast = castParts(world, tale.roles, {}, town, everyone, () => 0.5)!;
  /** The story once `count` beats are done, each ended the first way that carries on. */
  const played = (count: number): StoryState => {
    let story = newStory();
    for (let i = 0; i < count; i++) story = afterBeat(story, tale, i, chosenEndings(tale.beats[i]).find((e) => !e.over)!, cast, creature, 3);
    return story;
  };

  it('is five beats in at least two kinds of place, and its lead is in all of them', () => {
    expect(tale.beats).toHaveLength(5);
    expect(new Set(tale.beats.map((b) => b.setting[0])).size).toBeGreaterThanOrEqual(2);
    for (const beat of tale.beats) {
      const keys = beat.cast.filter((m) => m.kind !== 'creature').map((m) => m.key);
      expect(keys).toContain(tale.lead);
      for (const key of keys) expect(Object.keys(tale.roles)).toContain(key);
    }
  });

  it('is played by different real people, never the player', () => {
    const ids = Object.values(cast);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(PLAYER_ID);
    for (const id of ids) expect(world.people[id]).toBeDefined();
  });

  it('leads to the next beat whatever the player does, unless it ends there, and remembers how', () => {
    for (let i = 0; i < 4; i++) {
      for (const ending of chosenEndings(tale.beats[i])) {
        const after = afterBeat(played(i), tale, i, ending, cast, creature, 3);
        if (ending.over) expect(after.tale).toBeUndefined();
        else {
          expect(after.tale).toMatchObject({ beat: i + 1, cast, creature: { speciesId: 'rhino' } });
          expect(after.tale!.path).toHaveLength(i + 1);
          expect(after.tale!.path[i]).toBe(ending.id);
        }
      }
    }
    for (const ending of chosenEndings(tale.beats[4])) {
      const after = afterBeat(played(4), tale, 4, ending, cast, creature, 3);
      expect(after.tale).toBeUndefined();
      expect(after.subplots?.[tale.id]).toEqual({ times: 1, day: 3, ending: ending.id });
    }
  });

  it('ends at any beat the player leaves alone, and says what became of them', () => {
    for (let i = 0; i < 5; i++) {
      const after = afterBeat(played(i), tale, i, tale.beats[i].ignored, cast, creature, 3);
      expect(after.tale).toBeUndefined();
      expect(after.subplots?.[tale.id].ending).toBe('ignored');
      if (i > 0) expect(tale.beats[i].ignored.notice).toBeTruthy();
    }
  });

  it('only looks back at endings that could have happened, and always has something to say', () => {
    for (const [i, beat] of tale.beats.entries()) {
      const earlier = tale.beats.slice(0, i).flatMap((b) => chosenEndings(b).map((e) => e.id));
      for (const x of [...beat.lines, ...beat.options, ...chosenEndings(beat).flatMap((e) => e.lines)]) {
        for (const id of [x.if, x.unless]) if (id) expect(earlier).toContain(id);
      }
      expect(suiting(beat.lines, []).length).toBeGreaterThan(3);
    }
  });

  it('is kept in the save, and dropped if its lead dies or it is left too long', () => {
    const story = played(2);
    expect(parseStory(JSON.parse(JSON.stringify(story)))).toEqual(story);
    expect(() => parseStory({ ...story, tale: { ...story.tale, beat: 9 } })).toThrow(/beat/);
    const soon = { ...world, day: 4 };
    expect(dropStaleTale(story, W_STORIES, soon)).toBe(story);
    const { [cast[tale.lead]]: _dead, ...people } = world.people;
    expect(dropStaleTale(story, W_STORIES, { ...soon, people }).tale).toBeUndefined();
    expect(dropStaleTale(story, W_STORIES, { ...world, day: 4 + TALE_RULES.forgottenAfterDays }).tale).toBeUndefined();
    expect(dropStaleTale(story, [], soon).tale).toBeUndefined();
  });
});

describe('casting', () => {
  it('keeps whoever has a part already, prefers the first kind of person listed, and gives up if there is nobody', () => {
    const [someone] = Object.keys(world.people).filter((id) => id !== PLAYER_ID);
    expect(castParts(world, { a: ['worker'] }, { a: someone }, town, everyone, () => 0)).toEqual({ a: someone });
    const { a } = castParts(world, { a: ['gang-member', 'worker'] }, {}, town, everyone, () => 0)!;
    expect(world.people[a].role).toBe('gang-member');
    expect(castParts(world, { a: ['worker'] }, {}, town, () => false, () => 0)).toBeNull();
  });
});

describe('casting by who people are to each other', () => {
  const market = Object.values(world.markets).find((m) => m.kind === 'farm')!;
  const hand = Object.keys(world.people).find((id) => world.people[id].role === 'unemployed')!;
  const staffed = { ...world, markets: { ...world.markets, [market.id]: { ...market, workers: [{ personId: hand, wage: 5, hiredDay: 1 }] } } };

  it("finds a business's owner and someone who works there", () => {
    const cast = castParts(staffed, { boss: ['owner:barber'] }, {}, town, everyone, () => 0)!;
    expect(Object.values(world.markets).find((m) => m.ownerId === cast.boss)!.kind).toBe('barber');
    expect(castParts(staffed, { hand: ['worksFor:boss'] }, { boss: market.ownerId }, town, everyone, () => 0)!.hand).toBe(hand);
    expect(castParts(world, { hand: ['worksFor:boss'] }, { boss: market.ownerId }, town, everyone, () => 0)).toBeNull();
  });

  it('puts two real gangs against each other, never the player’s own', () => {
    const roles = { a: ['gang-member'], a2: ['gangOf:a'], b: ['rivalOf:a'], b2: ['gangOf:b'] } as const;
    const cast = castParts(world, roles, {}, town, everyone, () => 0)!;
    const gang = (key: string) => gangWith(world, cast[key])!.id;
    expect(gang('a')).toBe(gang('a2'));
    expect(gang('b')).toBe(gang('b2'));
    expect(gang('a')).not.toBe(gang('b'));
    const mine = gangWith(world, cast.b)!;
    const joined = { ...world, gangs: { ...world.gangs, [mine.id]: { ...mine, memberIds: [...mine.memberIds, PLAYER_ID] } } };
    for (const luck of [0, 0.5, 0.99]) for (const id of Object.values(castParts(joined, roles, {}, town, everyone, () => luck) ?? {})) expect(gangWith(joined, id)!.id).not.toBe(mine.id);
  });
});

describe('who ends up with the creature', () => {
  it('gives it to them, unless they already carry as many as anyone can', () => {
    const [id] = Object.keys(world.people).filter((p) => p !== PLAYER_ID);
    const owned = (w: typeof world) => w.people[id].creatures?.length ?? 0;
    const once = applyEffects(world, { keeps: 'a' }, { a: id }, creature).world;
    expect(owned(once)).toBe(owned(world) + 1);
    let full = once;
    for (let i = 0; i < 10; i++) full = applyEffects(full, { keeps: 'a' }, { a: id }, creature).world;
    expect(owned(full)).toBe(6);
  });
});
