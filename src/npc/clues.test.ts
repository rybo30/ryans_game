/** Clues: what towns remember, and the paper, gossip and traces made from it. */
import { beforeAll, describe, expect, it } from 'vitest';
import { STORY_RULES } from '../config/economy';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { startDispute, canDispute } from '../simulation/disputes';
import { declareWar } from '../simulation/gangWars';
import { totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { STORY_KINDS, storiesOf, whereabouts, type TownStory } from '../simulation/townStories';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { gossipFrom, hintsIn } from './gossip';
import { paperFor, paperOwner } from './newspaper';
import { crowdSpots, tracesIn } from './traces';

let world: WorldState;
let days: WorldState[];
beforeAll(() => {
  world = withPlayer(createWorldState(1));
  days = [];
  for (let i = 0; i < 25; i++) days.push((world = endDay(world).world));
}, 120_000);

const blanks = /[{}]|undefined|null|NaN|\bthe the\b/i;
const someShop = (w: WorldState) => Object.values(w.markets).find((m) => m.kind === 'shop')!;
const storyAt = (w: WorldState, kind: TownStory['kind'], extra: Partial<TownStory> = {}): TownStory => {
  const m = someShop(w);
  return { day: w.day - 1, townId: townOfBuilding(m.buildingId), kind, buildingId: m.buildingId, place: 'shop', who: m.ownerId, name: 'Ada Bell', by: 'the Ash Lane Mob', speciesId: 'rhino', ...extra };
};

describe('what towns remember', () => {
  it('is a few different stories a day, for a few days, in the save, and changes nothing else', () => {
    const stories = storiesOf(world);
    expect(stories.length).toBeGreaterThan(10);
    for (const s of stories) expect(world.day - s.day).toBeLessThanOrEqual(STORY_RULES.keptDays);
    for (const town of world.towns) {
      for (let d = world.day - 3; d < world.day; d++) {
        const kinds = storiesOf(world, town).filter((s) => s.day === d).map((s) => s.kind);
        expect(kinds.length).toBeLessThanOrEqual(STORY_RULES.perTownADay);
        expect(new Set(kinds).size).toBe(kinds.length);
      }
    }
    const saved = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-25', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world })));
    if (!saved.ok) throw new Error('refused');
    expect(saved.save.world.stories).toEqual(world.stories);
    const { stories: _s, ...forgetful } = world;
    const { stories: _a, ...a } = endDay(world).world;
    const { stories: _b, ...b } = endDay(forgetful).world;
    expect(a).toEqual(b);
    expect(totalMoney(a)).toBe(totalMoney(world));
  }, 60_000);

  it('includes what the player did that day', () => {
    const shop = someShop(world);
    const threatened: WorldState = { ...world, events: [...world.events, { type: 'threat', day: world.day, marketId: shop.id, ownerId: shop.ownerId, byId: PLAYER_ID, act: 'robbed', amount: 5 }] };
    expect(storiesOf(endDay(threatened).world, townOfBuilding(shop.buildingId)).some((s) => s.kind === 'player-threat')).toBe(true);
  }, 60_000);
});

describe('the local paper', () => {
  it('fills its page in every town every day, with no blanks left in it', () => {
    for (const w of days) {
      for (const town of w.towns) {
        const paper = paperFor(w, town, 0.3);
        expect(paper.stories).toHaveLength(4);
        expect(paper.ads).toHaveLength(3);
        expect(paper.heard.length).toBeGreaterThan(0);
        const words = [paper.name, paper.motto, ...[paper.lead, ...paper.stories].flatMap((s) => [s.headline, s.text]), ...paper.heard, ...paper.ads];
        for (const line of words) expect(line).not.toMatch(blanks);
      }
    }
  });

  it('can print every kind of story, and gossip about or leave traces of it, on every day of a week', () => {
    for (const kind of STORY_KINDS) {
      for (let i = 0; i < 7; i++) {
        const story = storyAt({ ...world, day: world.day + i }, kind);
        const w: WorldState = { ...world, day: world.day + i, stories: [story] };
        const paper = paperFor(w, story.townId, 0);
        for (const line of [paper.lead.headline, paper.lead.text, ...hintsIn(w, story.townId, 0).map((h) => h.text), ...tracesIn(w, story.townId).map((t) => t.look)]) expect(line).not.toMatch(blanks);
        expect(paper.lead.headline).toBe(paper.lead.headline.toUpperCase());
      }
    }
  });

  it('never has bad news about whoever owns the press', () => {
    const press = Object.values(world.markets).find((m) => m.kind === 'press')!;
    const town = townOfBuilding(press.buildingId);
    expect(paperOwner(world, town)).not.toBeNull();
    const story = storyAt(world, 'wrecked', { townId: town, buildingId: press.buildingId, who: paperOwner(world, town)! });
    const paper = paperFor({ ...world, stories: [story] }, town, 0);
    expect(paper.lead.headline).toBe('NOTHING HAPPENED AT SHOP');
    expect(paper.motto).toMatch(/^Proudly owned by/);
    const others = { ...story, who: 'somebody-else' };
    expect(paperFor({ ...world, stories: [others] }, town, 0).lead.headline).not.toMatch(/NOTHING/);
  });
});

describe('gossip and traces', () => {
  it('a strike gives itself away: gossip, a placard, an ad and a crowd', () => {
    const market = Object.values(world.markets).find((m) => canDispute(m, 'strike'))!;
    const town = townOfBuilding(market.buildingId);
    const struck = startDispute(world, market.id, 'strike');
    const hint = hintsIn(struck, town, 0).find((h) => h.id === `strike-${market.id}`)!;
    expect(hint.text).toContain(whereabouts(market.buildingId));
    expect(tracesIn(struck, town).find((t) => t.buildingId === market.buildingId)?.kind).toBe('placard');
    expect(paperFor(struck, town, 0).ads.join()).toMatch(/placard/);
    expect(crowdSpots(struck, town)).toContain(market.buildingId);
    // The owner doesn't bring it up, and nobody tells the player twice.
    expect(gossipFrom(market.ownerId, [hint], new Set())).toBeNull();
    expect(gossipFrom('anyone', [hint], new Set())).toBe(hint);
    expect(gossipFrom('anyone', [hint], new Set([hint.id]))).toBeNull();
  });

  it('a war shows before it starts: planks, paint and nervous shoppers', () => {
    const [a, b] = Object.keys(world.gangs).sort();
    const declared = declareWar({ ...world, day: 100 }, a, b).world;
    const war = Object.values(declared.wars!)[0];
    expect(hintsIn(declared, war.townId, 0)[0].id).toBe(`war-soon-${war.id}`);
    const kinds = tracesIn(declared, war.townId).map((t) => t.kind);
    expect(kinds).toContain('planks');
    expect(tracesIn(declared, war.townId).find((t) => t.kind === 'scrawl')?.paint).toMatch(/SMELL|SWIM/);
    expect(paperFor(declared, war.townId, 0).ads[0]).toMatch(/boards/);
  });

  it('a gang’s visit is whispered about before it comes, and not after', () => {
    const shop = someShop(world);
    const town = townOfBuilding(shop.buildingId);
    const visit = { marketId: shop.id, buildingId: shop.buildingId, startsAt: 0.5, ownerId: shop.ownerId, gangIds: ['thug'] };
    const id = `visit-${world.day}-${shop.id}`;
    expect(hintsIn(world, town, 0.2, [visit]).some((h) => h.id === id)).toBe(true);
    expect(hintsIn(world, town, 0.6, [visit]).some((h) => h.id === id)).toBe(false);
  });
});
