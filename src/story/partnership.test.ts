import { describe, expect, it } from 'vitest';
import { eatsAtHealth } from '../creatures/recruit';
import { mustSwitch, offerFood, startBattle, switchCreature, takeTurn } from '../battle/battle';
import { createCreature, movesOf, type Creature } from '../creatures/creature';
import { CREATURES, getSpecies, isLegendary, LEGENDARIES } from '../creatures/creatures';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { CAVE_LINKS } from '../world/caves';
import { HOLLOW_LINKS, HOLLOWS, withHollows } from '../world/legendHollows';
import { parseAsciiMap, SOLID_TILES, TILE } from '../world/tiles';
import { WILD_SPAWNS } from '../world/wildCreatures';
import { ROAMING_AREAS } from '../world/wildRoaming';
import { gateOf, WORLD_MAP } from '../world/worldMap';
import { WALK_TALKS } from './chapter7Lines';
import { caughtFirst, LEGENDARY_LEVEL, legendaryCreature, metResearcher, withResearcher } from './firstLegendary';
import { allFourCaught, answeredTalk, caughtLegend, chapter7Objective, chatter, companionAlly, hasCompanion, legendsAsleep, othersCaught, sighted, sightingLines, talkDue } from './partnership';
import { withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';
import { SIDE_KEY, type Side } from './townHallChoice';

const original = parseAsciiMap(WORLD_MAP);
const grid = withHollows(original);
const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const met = (side: Side): StoryState =>
  metResearcher(withResearcher(withRival({ ...newStory(), chapter: 6, choices: { [SIDE_KEY]: side } }, { ...DEFAULT_PLAYER, name: 'Max' }), { ...DEFAULT_PLAYER, name: 'Wren' }), 'care');
const start = (side: Side = 'gang'): StoryState => ({ ...caughtFirst(met(side)), chapter: 7 });
const creature = (id: string, level: number, health = level): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health });

describe('the earth and air hollows', () => {
  it.each(['earth', 'air'] as const)('%s: cut out of thick forest where no wild creature can go', (element) => {
    const wild = new Set([...Object.values(ROAMING_AREAS).flatMap((a) => [...a.land, ...a.deep]), ...WILD_SPAWNS.flatMap((s) => s.tiles)].map((c) => `${c.x},${c.y}`));
    for (const c of HOLLOWS[element].tiles) {
      expect(original[c.y][c.x], `${c.x},${c.y}`).toBe(TILE.TREE);
      expect(grid[c.y][c.x]).toBe(c.tile);
    }
    for (const c of HOLLOWS[element].floor) {
      expect(SOLID_TILES.includes(grid[c.y][c.x])).toBe(false);
      expect(wild.has(`${c.x},${c.y}`)).toBe(false);
    }
    expect(withHollows(grid)).toEqual(grid);
  });

  it('air: a ring of trees with one way in, a walk from town', () => {
    const { floor, bed, entrance } = HOLLOWS.air;
    const own = new Set(floor.map((c) => `${c.x},${c.y}`));
    const openings = floor.filter((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !own.has(`${c.x + dx},${c.y + dy}`) && !SOLID_TILES.includes(grid[c.y + dy][c.x + dx])));
    expect(openings).toEqual([entrance]);
    expect(findPath(grid, gateOf('stonefield'), { x: bed.x + 1, y: bed.y - 1 })).not.toBeNull();
  });

  it('earth: a cave entered only by its mouth, and left the same way', () => {
    const [into, out] = HOLLOW_LINKS;
    const { bed, entrance } = HOLLOWS.earth;
    expect(into.from).toEqual(entrance);
    expect(findPath(grid, gateOf('stonefield'), entrance)).not.toBeNull();
    expect(findPath(grid, gateOf('stonefield'), into.to)).toBeNull();
    expect(findPath(grid, into.to, { x: bed.x + 1, y: bed.y - 1 })).not.toBeNull();
    expect(findPath(grid, into.to, out.from)).not.toBeNull();
    expect(findPath(grid, out.to, gateOf('stonefield'))).not.toBeNull();
    // Coming out doesn't put the player straight back in, or in another cave.
    const mouths = [...CAVE_LINKS, ...HOLLOW_LINKS].map((l) => `${l.from.x},${l.from.y}`);
    expect(new Set(mouths).size).toBe(mouths.length);
    for (const { to } of HOLLOW_LINKS) expect(mouths).not.toContain(`${to.x},${to.y}`);
  });
});

describe('the other three Legendaries', () => {
  it.each([
    ['gang', 'abyssaur', ['titanolith', 'tempestrix', 'volcanoth']],
    ['politicians', 'volcanoth', ['titanolith', 'tempestrix', 'abyssaur']],
  ] as const)('siding with the %s: all but %s, each stronger than the last, in any order', (side, first, rest) => {
    expect(legendsAsleep(met(side)).map((l) => [l.speciesId, l.level])).toEqual([[first, LEGENDARY_LEVEL]]);
    expect(legendsAsleep({ ...start(side), chapter: 6 })).toEqual([]);
    for (const order of [rest, [...rest].reverse()]) {
      let story = start(side);
      expect(legendsAsleep(story).map((l) => l.speciesId)).toEqual(rest);
      let last = LEGENDARY_LEVEL;
      order.forEach((id, i) => {
        const legend = legendsAsleep(story).find((l) => l.speciesId === id)!;
        expect(legend.level).toBeGreaterThan(last);
        last = legend.level;
        expect(chapter7Objective(story, () => false)?.text).toContain(`(${i}/3)`);
        expect(chapter7Objective(story, () => false)?.targets).toHaveLength(3 - i);
        story = parseStory(JSON.parse(JSON.stringify(caughtLegend(story, id))));
      });
      expect(othersCaught(story)).toBe(3);
      expect(allFourCaught(story)).toBe(true);
      expect(chapter7Objective(story, () => false)).toBeNull();
    }
  });

  it('are one of a kind, and there is one for each element', () => {
    expect(LEGENDARIES.map((l) => l.type).sort()).toEqual(['air', 'earth', 'fire', 'water']);
    for (const l of LEGENDARIES) {
      expect(isLegendary(l.id)).toBe(true);
      expect(CREATURES.some((c) => c.id === l.id)).toBe(false);
    }
  });

  it('can still be won over with the special food, at their strongest', () => {
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let won = 0;
    for (let i = 0; i < 400; i++) {
      const party = [creature('abyssaur', 50), creature('hydroctopus', 22), creature('pterohawk', 22)];
      let s = startBattle(party[0], legendaryCreature('titanolith', LEGENDARY_LEVEL + 15), party, undefined, undefined, companionAlly(start(), true));
      while (s.outcome === 'ongoing') s = mustSwitch(s) ? switchCreature(s, s.party.findIndex((c) => c.health > 0), random).state : s.wild.health <= eatsAtHealth(s.wild) ? offerFood(s, 'special', random).state : takeTurn(s, movesOf(s.player)[1], random).state;
      if (s.outcome === 'recruited') won++;
    }
    expect(won / 400).toBeGreaterThan(0.97);
  });
});

describe('the researcher at the player’s side', () => {
  it('travels with them in Chapter 7 only', () => {
    expect(hasCompanion(met('gang'))).toBe(false);
    expect(companionAlly(met('gang'), true)).toBeUndefined();
    expect(hasCompanion(start())).toBe(true);
    expect(companionAlly(start(), false)).toMatchObject({ name: 'Wren', gentle: false });
  });

  it('points out each Legendary once, and talks after each catch, remembering the answers', () => {
    let story = start();
    const legend = legendsAsleep(story)[0];
    const said = [...sightingLines(story, legend, player)!];
    story = sighted(story, legend);
    expect(sightingLines(story, legend, player)).toBeNull();
    expect(talkDue(story, player)).toBeNull();
    // Two caught before they've talked: both talks still come, in order.
    story = caughtLegend(caughtLegend(story, 'tempestrix'), 'titanolith');
    for (const index of [0, 1]) {
      const due = talkDue(story, player)!;
      expect(due.index).toBe(index);
      said.push(...due.talk.lines, ...due.talk.answers.flatMap((a) => [a.label, a.reply]));
      story = answeredTalk(story, index, 'warm');
    }
    expect(talkDue(story, player)).toBeNull();
    story = caughtLegend(story, 'volcanoth');
    const last = talkDue(story, player)!;
    expect(last.index).toBe(WALK_TALKS.length - 1);
    said.push(...last.talk.lines, ...last.talk.answers.flatMap((a) => [a.label, a.reply]), ...[0, 1, 2, 3, 4].map((n) => chatter(story, player, n)));
    for (const line of said) expect(line).not.toMatch(/[{}]|undefined/);
  });
});

describe('fighting side by side', () => {
  const hit = () => 0;
  it('the Aquacrab joins in after the player, but never takes a wild creature below half', () => {
    const lead = creature('dragon', 2);
    const wild = creature('rhino', 30);
    let s = startBattle(lead, wild, [lead], undefined, undefined, { ...companionAlly(start(), true)!, revives: 99 });
    const first = takeTurn(s, movesOf(lead)[0], hit);
    expect(first.events.map((e) => e.kind).slice(0, 2)).toEqual(['attack', 'ally-attack']);
    expect(first.state.wild.health).toBe(15);
    s = first.state;
    const second = takeTurn(s, movesOf(lead)[0], hit);
    expect(second.events.some((e) => e.kind === 'ally-attack')).toBe(false);
  });

  it("can knock out a trainer's creature, and the next comes out", () => {
    const lead = creature('dragon', 2);
    const foes = [creature('rhino', 12), creature('falcon', 20)];
    const s = startBattle(lead, foes[0], [lead], undefined, foes, companionAlly(start(), false));
    const { state, events } = takeTurn(s, movesOf(lead)[0], hit);
    expect(events.map((e) => e.kind)).toEqual(['attack', 'ally-attack', 'knockout', 'send-out']);
    expect(state.wild.speciesId).toBe('falcon');
  });

  it('puts a fallen creature back on its feet twice, and then no more', () => {
    const lead = creature('dragon', 5);
    let s = startBattle(lead, creature('sharky', 60), [lead], undefined, undefined, companionAlly(start(), true));
    for (const left of [1, 0]) {
      const { state, events } = takeTurn(s, movesOf(lead)[0], hit);
      expect(events[events.length - 1]).toEqual({ kind: 'revive', healed: 5 });
      expect(state).toMatchObject({ outcome: 'ongoing', player: { health: 5 }, ally: { revives: left } });
      expect(state.party[0].health).toBe(5);
      s = state;
    }
    expect(takeTurn(s, movesOf(lead)[0], hit).state.outcome).toBe('lost');
  });
});
