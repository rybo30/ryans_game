import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { savingsOf } from '../simulation/bankSimulation';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { scoreBetween } from '../simulation/relationships';
import { createWorldState } from '../simulation/world';
import { newStory, parseStory } from './storyState';
import { SUBPLOTS } from './subplotDeck';
import { applyEffects, castParts, foesFor, pickSubplot, placesIn, rememberSubplot, SUBPLOT_RULES, type Subplot } from './subplots';
import { endingsOf, grownWorld, wordsIn } from './subplotsForTests';
import { W_STORIES } from './wStoryDeck';

// (A new county has no taverns until people open some, so one of its shops becomes one here.)
const fresh = withPlayer(createWorldState(5));
const shop = Object.values(fresh.markets).find((m) => m.kind === 'shop' && m.ownerId !== PLAYER_ID)!;
const world = { ...fresh, markets: { ...fresh.markets, [shop.id]: { ...shop, kind: 'tavern' as const } } };
const tavern = placesIn(world, townOfBuilding(shop.buildingId), 'tavern')[0];

/** Every scene there is, one-scene subplots and the beats of the longer ones alike. */
const SCENES: readonly Subplot[] = [...SUBPLOTS, ...W_STORIES.flatMap((w) => w.beats)];
const grown = grownWorld(fresh);
/** Real people for every part, a story at a time. (There aren't enough gang members in a new county for all of them at once.) */
const castOf = (roles: NonNullable<Subplot['roles']> = {}) =>
  castParts(grown, roles, { owner: placesIn(grown, townOfBuilding(Object.values(grown.markets).find((m) => m.kind === 'tavern')!.buildingId), 'tavern')[0].ownerId }, 'crestview', () => true, () => 0)!;
const STAGED = [...SUBPLOTS.map((x) => ({ scenes: [x], cast: castOf(x.roles) })), ...W_STORIES.map((w) => ({ scenes: w.beats, cast: castOf(w.roles) }))];

describe('the deck', () => {
  it.each(SCENES.map((s) => [s.id, s] as const))('%s is complete: everyone who speaks is in it, and every name and creature is real', (_id, subplot) => {
    const cast = new Set(subplot.cast.map((c) => c.key));
    expect(cast.size).toBe(subplot.cast.length);
    const endings = endingsOf(subplot);
    for (const line of [...subplot.lines, ...endings.flatMap((e) => e.lines)]) {
      expect(cast).toContain(line.who);
      if (line.punches) expect(cast).toContain(line.punches);
    }
    // Every name to fill in is somebody in it, and since anyone may play a part, nobody is "he" or "she".
    const texts = [subplot.ask, ...subplot.options.map((o) => o.label), ...subplot.lines.flatMap(wordsIn), ...Object.values(subplot.blasted), ...endings.flatMap((e) => [...e.lines.flatMap(wordsIn), e.notice ?? ''])];
    for (const text of texts) {
      const known = new Set([...cast, ...(subplot.names ?? [])]);
      for (const [, name] of text.matchAll(/\{(\w+)(?:\.(?:town|gang|Gang))?\}/g)) if (!['place', 'PLACE', 'paid'].includes(name)) expect(known).toContain(name === 'creature' ? 'wild' : name);
      expect(text.replace(/\{\w+(\.(town|gang|Gang))?\}/g, '')).not.toMatch(/[{}]/);
      expect(text).not.toMatch(/\b(he|she|him|his|her|hers)\b/i);
    }
    for (const { effects } of endings) {
      const parts = [...(effects?.feelings ?? []).flatMap(([a, b]) => [a, b]), ...(effects?.pays ?? []).flatMap((x) => [x.from, x.to]), ...(effects?.keeps ? [effects.keeps] : []), ...(effects?.disgraces ?? []).map(([a]) => a)];
      for (const part of parts) if (part !== 'player') expect([...cast, ...(subplot.names ?? [])]).toContain(part);
      if (effects?.keeps) expect(cast).toContain('wild');
    }
    for (const key of [...Object.keys(subplot.blasted), ...endings.flatMap((e) => Object.keys(e.exits ?? {}))]) expect(cast).toContain(key);
    for (const option of subplot.options) {
      const step = option.then(0);
      if (!('fight' in step)) continue;
      expect(option.needsFighter).toBe(true);
      if (step.fight.foes) for (const foe of step.fight.foes) expect(getSpecies(foe.speciesId)).toBeTruthy();
      else expect(cast).toContain('wild');
    }
    // Someone with no creature fit to fight still has something to do.
    expect(subplot.options.some((o) => !o.needsFighter && !o.needsCoins && !o.if && !o.unless)).toBe(true);
  });
});

describe('which subplot comes next', () => {
  it('gives every one a turn before any comes back, and leaves a few days between', () => {
    let story = newStory();
    const seen: string[] = [];
    for (let i = 0; i < SUBPLOTS.length; i++) {
      const next = pickSubplot(SUBPLOTS, story, 10, 0.5)!;
      seen.push(next.id);
      story = rememberSubplot(story, next.id, 10, 'ignored');
    }
    expect(new Set(seen).size).toBe(SUBPLOTS.length);
    expect(pickSubplot(SUBPLOTS, story, 11, 0.5)).toBeNull();
    expect(pickSubplot(SUBPLOTS, story, 10 + SUBPLOT_RULES.repeatAfterDays, 0.5)).not.toBeNull();
    expect(pickSubplot([], newStory(), 1, 0)).toBeNull();
  });

  it('is remembered in the save, and older saves have none', () => {
    const story = rememberSubplot(rememberSubplot(newStory(), 'turf-war', 3, 'calmed'), 'turf-war', 9, 'ignored');
    expect(story.subplots).toEqual({ 'turf-war': { times: 2, day: 9, ending: 'ignored' } });
    expect(parseStory(JSON.parse(JSON.stringify(story)))).toEqual(story);
    expect(parseStory({ chapter: 2, done: [], choices: {} })).not.toHaveProperty('subplots');
    expect(() => parseStory({ ...story, subplots: { 'turf-war': { times: 'two' } } })).toThrow(/turf-war/);
  });
});

describe('what stepping in does', () => {
  it("finds taverns somebody runs, but never the player's own or a wrecked one", () => {
    expect(tavern).toBeDefined();
    const town = townOfBuilding(tavern.buildingId);
    const market = world.markets[shop.id];
    const ids = (w: typeof world) => placesIn(w, town, 'tavern').map((t) => t.buildingId);
    expect(ids(world)).toContain(tavern.buildingId);
    expect(ids({ ...world, markets: { ...world.markets, [market.id]: { ...market, wrecked: true } } })).not.toContain(market.buildingId);
    expect(ids({ ...world, markets: { ...world.markets, [market.id]: { ...market, ownerId: PLAYER_ID } } })).not.toContain(market.buildingId);
  });

  it('uses the corner shops where nobody has opened a tavern', () => {
    const town = townOfBuilding(shop.buildingId);
    expect(placesIn(fresh, town, 'tavern').map((t) => t.buildingId)).toContain(shop.buildingId);
    expect(placesIn(world, town, 'tavern').map((t) => t.buildingId)).toEqual([shop.buildingId]);
  });

  it('never makes or loses a coin, whatever the ending, and leaves the world sound', () => {
    const creature = { speciesId: 'rhino', level: 9, attack: 9, health: 9 };
    const [coins, known] = [totalMoney(grown), checkWorld(grown)];
    for (const { scenes, cast } of STAGED) {
      expect(cast).not.toBeNull();
      for (const ending of scenes.flatMap(endingsOf)) {
        const after = applyEffects(grown, ending.effects ?? {}, cast, creature).world;
        expect(totalMoney(after)).toBe(coins);
        expect(checkWorld(after)).toEqual(known);
      }
    }
  });

  it('takes only what the owner has, and they remember who helped', () => {
    const had = Math.floor(savingsOf(world, tavern.ownerId));
    const { world: after, paid } = applyEffects(world, { pays: [{ from: 'owner', to: 'player', coins: had + 1000 }], feelings: [['owner', 'player', 20]], notoriety: 8, items: { medicine: 2 } }, castOf());
    expect(paid).toBe(had);
    expect(after.people[PLAYER_ID].bank).toBe(world.people[PLAYER_ID].bank + had);
    expect(scoreBetween(after.relationships ?? {}, tavern.ownerId, PLAYER_ID)).toBe(scoreBetween(world.relationships ?? {}, tavern.ownerId, PLAYER_ID) + 20);
    expect(after.people[PLAYER_ID].notoriety).toBe(world.people[PLAYER_ID].notoriety + 8);
    expect(after.people[PLAYER_ID].items?.medicine).toBe((world.people[PLAYER_ID].items?.medicine ?? 0) + 2);
  });

  it("matches foes to the player's best creature", () => {
    const party = [{ speciesId: 'rhino', level: 20, attack: 20, health: 20 }, { speciesId: 'dragon', level: 5, attack: 5, health: 0 }];
    expect(foesFor([{ speciesId: 'aerobat', levelShare: 0.5 }], party)).toEqual([{ speciesId: 'aerobat', level: 10, attack: 10, health: 10 }]);
    expect(foesFor([{ speciesId: 'aerobat', levelShare: 0.5 }], [])[0].level).toBe(2);
  });
});
