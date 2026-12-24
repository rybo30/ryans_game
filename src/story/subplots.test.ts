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
import { applyEffects, foesFor, pickSubplot, rememberSubplot, SUBPLOT_RULES, tavernsIn, type Ending, type Fight } from './subplots';

// (A new county has no taverns until people open some, so one of its shops becomes one here.)
const fresh = withPlayer(createWorldState(5));
const shop = Object.values(fresh.markets).find((m) => m.kind === 'shop' && m.ownerId !== PLAYER_ID)!;
const world = { ...fresh, markets: { ...fresh.markets, [shop.id]: { ...shop, kind: 'tavern' as const } } };
const tavern = tavernsIn(world, townOfBuilding(shop.buildingId))[0];

/** Every ending a subplot can come to. */
function endingsOf(subplot: (typeof SUBPLOTS)[number]): Ending[] {
  const fromFight = (f: Fight) => [f.won, f.lost, ...(f.caught ? [f.caught] : [])];
  return [subplot.ignored, ...subplot.options.flatMap((o) => [0, 0.99].flatMap((luck) => { const step = o.then(luck); return 'ending' in step ? [step.ending] : fromFight(step.fight); }))];
}

describe('the deck', () => {
  it.each(SUBPLOTS.map((s) => [s.id, s] as const))('%s is complete: everyone who speaks is in it, and every name and creature is real', (_id, subplot) => {
    const cast = new Set(subplot.cast.map((c) => c.key));
    expect(cast.size).toBe(subplot.cast.length);
    const endings = endingsOf(subplot);
    for (const line of [...subplot.lines, ...endings.flatMap((e) => e.lines)]) {
      expect(cast).toContain(line.who);
      if (line.punches) expect(cast).toContain(line.punches);
      if (line.text.includes('{owner}')) expect(cast).toContain('owner');
      if (line.text.includes('{creature}')) expect(cast).toContain('wild');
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
    expect(subplot.options.some((o) => !o.needsFighter)).toBe(true);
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
    const market = world.markets[tavern.marketId];
    const ids = (w: typeof world) => tavernsIn(w, town).map((t) => t.marketId);
    expect(ids(world)).toContain(tavern.marketId);
    expect(ids({ ...world, markets: { ...world.markets, [market.id]: { ...market, wrecked: true } } })).not.toContain(market.id);
    expect(ids({ ...world, markets: { ...world.markets, [market.id]: { ...market, ownerId: PLAYER_ID } } })).not.toContain(market.id);
  });

  it('uses the corner shops where nobody has opened a tavern', () => {
    const town = townOfBuilding(shop.buildingId);
    expect(tavernsIn(fresh, town).map((t) => t.marketId)).toContain(shop.id);
    expect(tavernsIn(world, town).map((t) => t.marketId)).toEqual([shop.id]);
  });

  it('never makes or loses a coin, whatever the ending, and leaves the world sound', () => {
    for (const ending of SUBPLOTS.flatMap(endingsOf)) {
      const after = applyEffects(world, ending.effects ?? {}, tavern.ownerId).world;
      expect(totalMoney(after)).toBe(totalMoney(world));
      expect(checkWorld(after)).toEqual(checkWorld(world));
    }
  });

  it('takes only what the owner has, and they remember who helped', () => {
    const had = Math.floor(savingsOf(world, tavern.ownerId));
    const { world: after, paid } = applyEffects(world, { ownerPays: had + 1000, ownerLikes: 20, notoriety: 8, items: { medicine: 2 } }, tavern.ownerId);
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
