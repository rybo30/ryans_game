import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { newStory, parseStory, type StoryState } from './storyState';
import { applyEffects, castParts, gangWith, suiting } from './subplots';
import { chosenEndings, endingsOf, grownWorld } from './subplotsForTests';
import { factsFor } from './facts';
import { afterBeat, beatNow, dropStaleTale, TALE_RULES } from './wStory';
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
        for (const id of [x.if, x.unless]) if (id && !id.startsWith('@')) expect(earlier).toContain(id);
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

describe('a story about a strike or boycott', () => {
  const kinds = [['daylight-robbery', 'boycott'], ['all-out', 'strike']] as const;
  it.each(kinds)('%s starts a real one, passes over what is out of date, and ends once it is settled', (id, kind) => {
    const tale = W_STORIES.find((t) => t.id === id)!;
    const shop = Object.values(world.markets).find((m) => m.kind === 'tavern')!;
    const hand = Object.keys(world.people).find((p) => world.people[p].role === 'unemployed')!;
    const staffed = { ...world, markets: { ...world.markets, [shop.id]: { ...shop, workers: [{ personId: hand, wage: 12, hiredDay: 1 }] } } };
    const cast = castParts(staffed, tale.roles, { owner: shop.ownerId }, town, everyone, () => 0)!;
    expect(factsFor(staffed, cast, town)).toContain(tale.beats[1].waitsFor);
    // Every way the second beat can go starts it, even if the player walks off.
    for (const ending of endingsOf(tale.beats[1])) expect(applyEffects(staffed, ending.effects ?? {}, cast).world.markets[shop.id].dispute?.kind).toBe(kind);
    const on = applyEffects(staffed, tale.beats[1].ignored.effects!, cast).world;
    expect(factsFor(on, cast, town)).not.toContain(tale.beats[4].waitsFor);
    expect(beatNow(tale, 2, factsFor(on, cast, town))).toBe(2);
    for (const outcome of ['gave-in', 'held-out'] as const) {
      const facts = factsFor(applyEffects(on, { settles: outcome }, cast).world, cast, town);
      expect(facts).toContain(tale.beats[4].waitsFor);
      expect(facts).toContain(`@${outcome}`);
      expect(beatNow(tale, 2, facts)).toBe(4);
    }
  });
});

describe('the builder who is cheerful about the war', () => {
  it('works for the player if they own a building firm, wherever it is, and says so', () => {
    const tale = W_STORIES.find((t) => t.id === 'business-is-booming')!;
    const firm = Object.values(world.markets).find((m) => m.kind === 'builder')!;
    const hand = Object.keys(world.people).find((p) => world.people[p].role === 'unemployed')!;
    const mine = { ...world, markets: { ...world.markets, [firm.id]: { ...firm, ownerId: PLAYER_ID, workers: [{ personId: hand, wage: 12, hiredDay: 1 }] } } };
    for (const place of world.towns) {
      const cast = castParts(mine, { builder: tale.roles.builder }, {}, place, everyone, () => 0)!;
      expect(cast.builder).toBe(hand);
      expect(factsFor(mine, cast, place)).toContain('@your-firm');
    }
    const theirs = castParts(world, { builder: tale.roles.builder }, {}, town, everyone, () => 0)!;
    expect(factsFor(world, theirs, town)).not.toContain('@your-firm');
  });
});

describe('the assassin the player walks in on', () => {
  const tale = W_STORIES.find((t) => t.id === 'wrong-place-wrong-time')!;
  const cast = castParts(world, tale.roles, {}, town, everyone, () => 0.5)!;
  const ending = (id: string) => chosenEndings(tale.beats[4]).find((e) => e.id === id)!;

  it('really kills the target if the player lets them, and the client gets the lot', () => {
    expect(factsFor(world, cast, town)).toContain('@can-be-killed');
    const { world: after } = applyEffects(world, ending('nodded').effects!, cast);
    expect(after.people[cast.target]).toBeUndefined();
    expect(after.people[cast.killer]).toMatchObject({ hits: 1, notoriety: 100 });
    for (const m of Object.values(world.markets)) if (m.ownerId === cast.target) expect(after.markets[m.id].ownerId).toBe(cast.client);
    expect(totalMoney(after)).toBe(totalMoney(world));
    const known = checkWorld(world);
    expect(checkWorld(after).filter((p) => !known.includes(p))).toEqual([]);
  });

  it('spares them any other way, and never offers it for someone who can’t be killed', () => {
    for (const id of ['spared', 'named-client']) expect(applyEffects(world, ending(id).effects!, cast).world.people[cast.target]).toBeDefined();
    const safe = { ...world, assassins: { contracts: [], safeUntil: { [cast.target]: world.day + 5 } } };
    expect(factsFor(safe, cast, town)).not.toContain('@can-be-killed');
    expect(applyEffects(safe, ending('nodded').effects!, cast).world.people[cast.target]).toBeDefined();
  });
});

describe('two fights back to back', () => {
  it('only comes out as won after both, with a different opponent each time', () => {
    const step = W_STORIES.find((t) => t.id === 'lunch-money')!.beats[0].options.find((o) => o.id === 'fight')!.then(0);
    if (!('fight' in step)) throw new Error('no fight');
    expect(step.fight.next).toBeDefined();
    expect(step.fight.next!.fight.against).not.toBe(step.fight.against);
    expect(step.fight.next!.fight.next).toBeUndefined();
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
