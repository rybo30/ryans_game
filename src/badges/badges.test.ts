import { describe, expect, it } from 'vitest';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldEvent, type WorldState } from '../simulation/world';
import { SUBPLOTS } from '../story/subplotDeck';
import { newStory } from '../story/storyState';
import { W_STORIES } from '../story/wStoryDeck';
import { blast } from '../world/destruction';
import { buildingsInWorld, WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { parseAsciiMap } from '../world/tiles';
import { awardBadges, badgePage, badgeProgress, BADGES, flattenedTown, NO_BADGES, streetsOf, SUBPLOTS_TO_SEE, tally, tallyEvents, withPastHits, type BadgeState } from './badges';

const world = withPlayer(createWorldState(4));
const story = newStory();
const mine = (w: WorldState, over: Partial<WorldState['people'][string]>): WorldState => ({ ...w, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], ...over } } });
const wonIn = (w: WorldState, b: BadgeState = NO_BADGES, s = story) => awardBadges(b, w, s).won.map((x) => x.id);
const owning = (w: WorldState, ids: readonly string[]): WorldState => ({ ...w, property: { ...w.property, ...Object.fromEntries(ids.map((id) => [id, { ownerId: PLAYER_ID, owed: 0, payment: 0, missed: 0 }])) } });
/** The player's gang holding every racket on the map, or only its first `n`. */
const boss = (n = Infinity): WorldState => {
  const [first, ...rest] = Object.values(world.gangs);
  const racket = Object.values(first.rackets)[0];
  const byTown = Object.values(world.markets).sort((a, b) => townOfBuilding(a.buildingId).localeCompare(townOfBuilding(b.buildingId)));
  const spread = [...new Map(byTown.map((m) => [townOfBuilding(m.buildingId), m.id])).values()].slice(0, 5);
  const gangs = Object.fromEntries([{ ...first, leaderId: PLAYER_ID, memberIds: [...first.memberIds, PLAYER_ID], rackets: Object.fromEntries(spread.slice(0, n).map((id) => [id, racket])) }, ...rest].map((g) => [g.id, g]));
  return { ...mine(world, { role: 'gang-member' }), gangs };
};

describe('badges', () => {
  it('are all different, and none comes with a new game', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(new Set(BADGES.map((b) => b.name)).size).toBe(BADGES.length);
    expect(wonIn(world)).toEqual([]);
    expect(SUBPLOTS_TO_SEE).toBe(SUBPLOTS.length + W_STORIES.length);
  });

  it('are earned once, and kept when what earned them is gone', () => {
    const rich = mine(world, { bank: 100_000 });
    const { badges, won } = awardBadges(NO_BADGES, rich, story);
    expect(won.map((b) => b.id)).toEqual(['worth-1k', 'worth-10k', 'worth-50k', 'assets-100k']);
    expect(awardBadges(badges, rich, story).won).toEqual([]);
    const ruined = mine(world, { bank: 0, creatures: [] });
    const after = awardBadges(badges, ruined, story);
    expect(after.won.map((b) => b.id)).toEqual(['broke']);
    expect(Object.keys(after.badges.earned)).toContain('assets-100k');
    expect(wonIn(ruined)).toEqual([]);
  });

  it('for pits come at 10, 20, 30, 40 and 50 wins', () => {
    let b = NO_BADGES;
    const at: Record<number, string[]> = {};
    for (let n = 1; n <= 50; n++) {
      const done = awardBadges(tally(b, 'pitWins'), world, story);
      b = done.badges;
      if (done.won.length > 0) at[n] = done.won.map((x) => x.id);
    }
    expect(at).toEqual({ 10: ['pit-10'], 20: ['pit-20'], 30: ['pit-30'], 40: ['pit-40'], 50: ['pit-50'] });
  });

  it('for assassinations come at 5, 10, 25 and 100, counting those from before the badges once', () => {
    let b = NO_BADGES;
    const at: Record<number, string[]> = {};
    for (let n = 1; n <= 100; n++) {
      const done = awardBadges(tally(b, 'assassinations'), world, story);
      b = done.badges;
      if (done.won.length > 0) at[n] = done.won.map((x) => x.id);
    }
    expect(at).toEqual({ 5: ['hit-5'], 10: ['hit-10'], 25: ['hit-25'], 100: ['hit-100'] });
    const killer = mine(world, { hits: 6 });
    const loaded = withPastHits(NO_BADGES, killer);
    expect(wonIn(killer, loaded)).toEqual(['hit-5']);
    expect(withPastHits(loaded, killer)).toBe(loaded);
    expect(withPastHits(NO_BADGES, world)).toBe(NO_BADGES);
  });

  it('for a street needs every building on it, both sides', () => {
    const streets = streetsOf(world, 'crestview');
    expect(streets.map((s) => s.length)).toContain(6);
    const street = streets.find((s) => s.length >= 5)!.map((b) => b.id);
    expect(wonIn(owning(world, street.slice(1)))).not.toContain('street');
    const progress = badgeProgress(NO_BADGES, owning(world, street.slice(1)), story).find((p) => p.badge.id === 'street')!;
    expect([progress.have, progress.need]).toEqual([street.length - 1, street.length]);
    expect(wonIn(owning(world, street))).toContain('street');
    // A two-sided street in the big town has buildings on both sides of the road.
    expect(streetsOf(world, 'thornbury').some((s) => new Set(s.map((b) => b.door.y)).size === 2)).toBe(true);
  });

  it('for gangs: two wars and three towns, and a map with nobody else on it', () => {
    const two = { earned: {}, counts: { warsWon: 2 } };
    expect(wonIn(boss(3), two)).toEqual(expect.arrayContaining(['boss', 'war-1', 'territory']));
    expect(wonIn(boss(3), { earned: {}, counts: { warsWon: 1 } })).not.toContain('territory');
    expect(wonIn(boss(2), two)).not.toContain('territory');
    const all = boss();
    expect(wonIn(all)).not.toContain('whole-map');
    const alone = { ...all, gangs: Object.fromEntries(Object.entries(all.gangs).map(([id, g]) => [id, g.leaderId === PLAYER_ID ? g : { ...g, rackets: {} }])) };
    expect(wonIn(alone)).toContain('whole-map');
    const small = boss(2);
    expect(wonIn({ ...small, gangs: Object.fromEntries(Object.entries(small.gangs).map(([id, g]) => [id, g.leaderId === PLAYER_ID ? g : { ...g, rackets: {} }])) })).not.toContain('whole-map');
  });

  it('count guards’ wins and wars won as the boss, but not other people’s', () => {
    const w = boss();
    const [mineId, otherId] = Object.keys(w.gangs);
    const guard = { type: 'guard-fight', day: 1, marketId: 'm', ownerId: PLAYER_ID, gangId: otherId, gangName: 'x', guard: { speciesId: 'rhino', level: 5, attack: 5, health: 5 }, winner: 'guard' } as WorldEvent;
    const war = { type: 'gang-war', day: 1, marketId: null, act: 'won', ownerId: null, townId: 'millwick', attackerId: mineId, attackerName: 'a', defenderId: otherId, defenderName: 'b', side: 'attack' } as WorldEvent;
    const counts = tallyEvents(NO_BADGES, [guard, { ...guard, ownerId: 'someone' } as WorldEvent, { ...guard, winner: 'gang' } as WorldEvent, war, { ...war, side: 'defend' } as WorldEvent], w).counts;
    expect(counts).toEqual({ guardWins: 1, warsWon: 1 });
    expect(tallyEvents(NO_BADGES, [war], world).counts).toEqual({});
  });

  it('for flattening a town need every building down at once', () => {
    const grid = parseAsciiMap([...WORLD_MAP]);
    const town = 'crestview';
    const all = buildingsInWorld(town, world.built ?? {});
    const middle = { x: Math.round(all.reduce((n, b) => n + b.door.x, 0) / all.length), y: Math.round(all.reduce((n, b) => n + b.door.y, 0) / all.length) };
    const strong = (level: number) => blast(grid, middle, { speciesId: 'dragon', level, attack: level, health: level }).changes;
    expect(flattenedTown(world, strong(50), town)).toBe(true);
    expect(flattenedTown(world, strong(10), town)).toBe(false);
    expect(flattenedTown(world, strong(50), null)).toBe(false);
  });

  it('for subplots count the ones seen through, not the ones walked past', () => {
    const seen = (ending: string) => ({ ...story, subplots: Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((id) => [id, { times: 1, day: 1, ending }])) });
    expect(wonIn(world, NO_BADGES, seen('won'))).toContain('subplots-5');
    expect(wonIn(world, NO_BADGES, seen('ignored'))).not.toContain('subplots-5');
  });

  it('are listed with how far there is to go, secrets kept, and survive a save', () => {
    const { badges } = awardBadges(tally(NO_BADGES, 'pitWins', 12), world, story);
    const lines = badgePage(badges, world, story).sections.flatMap((s) => s.lines);
    expect(lines).toHaveLength(BADGES.length);
    expect(lines.some((l) => l.startsWith('★ Pit Stop (day 1)'))).toBe(true);
    expect(lines.find((l) => l.includes('Pit of Despair'))).toMatch(/12\/20$/);
    expect(lines.filter((l) => l.includes('???'))).toHaveLength(BADGES.filter((b) => b.secret).length);
    expect(lines.join()).not.toMatch(/Urban Planning/);
    const save = { version: SAVE_VERSION, savedAt: '2026-12-25', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world, badges };
    const read = parseSave(JSON.parse(JSON.stringify(save)));
    if (!read.ok) throw new Error('refused');
    expect(read.save.badges).toEqual(badges);
    const old = parseSave(JSON.parse(JSON.stringify({ ...save, badges: undefined })));
    expect(old.ok && old.save.badges).toBeUndefined();
    expect(parseSave(JSON.parse(JSON.stringify({ ...save, badges: { earned: { street: 'yes' } } }))).ok).toBe(false);
  });
});
