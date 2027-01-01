import { describe, expect, it } from 'vitest';
import { offerFood, startBattle, takeTurn } from '../battle/battle';
import { createCreature, movesOf, type Creature } from '../creatures/creature';
import { CREATURES, getSpecies, isLegendary, LEGENDARIES } from '../creatures/creatures';
import { teachableMoves } from '../creatures/teaching';
import { eatChancePercent, eatsAtHealth } from '../creatures/recruit';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { checkWorld } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { sellToStore } from '../simulation/playerCreatureTrade';
import { keepLegendary } from '../simulation/playerKennel';
import { createWorldState, endDay } from '../simulation/world';
import { HOLLOWS, withHollows } from '../world/legendHollows';
import { SOLID_TILES, parseAsciiMap, TILE } from '../world/tiles';
import { WILD_SPAWNS } from '../world/wildCreatures';
import { ROAMING_AREAS } from '../world/wildRoaming';
import { gateOf, WORLD_MAP } from '../world/worldMap';
import { caughtFirst, chapter6Objective, firstLegendary, hasMetResearcher, LEGENDARY_LEVEL, legendaryCreature, meetingLines, metResearcher, researcherOf, withResearcher } from './firstLegendary';
import { newStory, parseStory, type StoryState } from './storyState';
import { SIDE_KEY, type Side } from './townHallChoice';

const original = parseAsciiMap(WORLD_MAP);
const grid = withHollows(original);
const after = (side: Side): StoryState => ({ ...newStory(), chapter: 6, choices: { [SIDE_KEY]: side } });

describe('the hollows', () => {
  it.each(['fire', 'water'] as const)('%s: cut out of thick forest, where no wild creature can ever go', (element) => {
    const { floor, bed, lookout } = HOLLOWS[element];
    const wild = new Set([...Object.values(ROAMING_AREAS).flatMap((a) => [...a.land, ...a.deep]), ...WILD_SPAWNS.flatMap((s) => s.tiles)].map((c) => `${c.x},${c.y}`));
    for (const c of floor) {
      expect(original[c.y][c.x], `${c.x},${c.y}`).toBe(TILE.TREE);
      expect(grid[c.y][c.x]).toBe(TILE.GRASS);
      expect(wild.has(`${c.x},${c.y}`)).toBe(false);
    }
    // Its only way in is the entrance: no other tile touches open ground.
    const own = new Set(floor.map((c) => `${c.x},${c.y}`));
    const openings = floor.filter((c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !own.has(`${c.x + dx},${c.y + dy}`) && !SOLID_TILES.includes(grid[c.y + dy][c.x + dx])));
    expect(openings).toEqual([HOLLOWS[element].entrance]);
    expect(own.has(`${lookout.x},${lookout.y}`)).toBe(true);
    // The player can walk there from town, to the tile in front of the Legendary.
    const town = gateOf(element === 'fire' ? 'crestview' : 'tin-street');
    const path = findPath(grid, town, { x: bed.x + 1, y: bed.y - 1 })!;
    expect(path).not.toBeNull();
    // The way in always passes the researcher.
    expect(path.some((t) => Math.max(Math.abs(t.x - lookout.x), Math.abs(t.y - lookout.y)) <= 1)).toBe(true);
  });

  it('leaves burnt ground in a saved game alone', () => {
    const { entrance } = HOLLOWS.fire;
    const burnt = original.map((row) => [...row]);
    burnt[entrance.y][entrance.x] = TILE.SCORCHED;
    expect(withHollows(burnt)[entrance.y][entrance.x]).toBe(TILE.SCORCHED);
  });
});

describe('the first Legendary', () => {
  it('is the one the side taken gave up, and only from Chapter 6', () => {
    expect(firstLegendary(after('gang'))).toMatchObject({ name: 'Abyssaur', reserve: 'Blue Lagoon' });
    expect(firstLegendary(after('politicians'))).toMatchObject({ name: 'Volcanoth', reserve: 'Volcano' });
    expect(firstLegendary({ ...after('gang'), chapter: 5 })).toBeNull();
  });

  it('is level 50, stronger than anything in the wild, and never an ordinary creature', () => {
    expect(LEGENDARY_LEVEL).toBe(50);
    expect(LEGENDARY_LEVEL).toBeGreaterThan(Math.max(...WILD_SPAWNS.map((s) => s.level.max)));
    const moves = new Set(LEGENDARIES.flatMap((l) => l.moveIds));
    for (const l of LEGENDARIES) {
      expect(CREATURES.some((c) => c.id === l.id)).toBe(false);
      expect(WILD_SPAWNS.some((s) => s.speciesIds.includes(l.id))).toBe(false);
    }
    expect(teachableMoves().some((m) => moves.has(m.id))).toBe(false);
  });

  it('never eats until it has lost a quarter of its health, then eats three times in four', () => {
    const legend = legendaryCreature('volcanoth');
    expect(eatsAtHealth(legend)).toBe(37);
    for (const health of [50, 45, 38]) expect(eatChancePercent({ ...legend, health }, 'special', 99)).toBe(0);
    for (const health of [37, 20, 3]) expect(eatChancePercent({ ...legend, health }, 'special', 99)).toBe(75);
  });

  it('is usually won over by a team fresh from Chapter 5 that wears it down first', () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let won = 0;
    for (let i = 0; i < 600; i++) {
      const party: Creature[] = ['terragator', 'hydroctopus', 'pterohawk', 'vulcanstag'].map((id) => ({ ...createCreature(getSpecies(id)), level: 20, attack: 20, health: 20 }));
      let s = startBattle(party[0], legendaryCreature(i % 2 ? 'volcanoth' : 'abyssaur'), party);
      while (s.outcome === 'ongoing') {
        if (s.player.health <= 0) {
          const next = s.party.findIndex((c) => c.health > 0);
          s = { ...s, player: s.party[next], active: next };
        }
        const moves = movesOf(s.player);
        s = s.wild.health <= eatsAtHealth(s.wild) ? offerFood(s, 'special', random).state : takeTurn(s, moves[Math.floor(random() * moves.length)], random).state;
      }
      if (s.outcome === 'recruited') won++;
    }
    expect(won / 600).toBeGreaterThan(0.85);
  });

  it("can't be sold, or turned out of a kennel, even by a player with nothing", () => {
    const base = withPlayer(createWorldState(7), 'millwick');
    const small = createCreature(getSpecies('dragon'));
    const full = { ...base, people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], bank: 0, creatures: Array.from({ length: 6 }, () => small) } } };
    const legend = legendaryCreature('abyssaur');
    const kept = keepLegendary(full, legend);
    expect(kept.carried).toBe(false);
    let world = kept.world;
    for (let i = 0; i < 5; i++) world = endDay(world).world;
    expect(world.people[PLAYER_ID].kennel?.creatures.some((c) => isLegendary(c.speciesId))).toBe(true);
    expect(world.people[PLAYER_ID].bank).toBeGreaterThanOrEqual(0);
    expect(checkWorld(world)).toEqual([]);
    const carried = keepLegendary({ ...base, people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], creatures: [small] } } }, legend);
    expect(carried.carried).toBe(true);
    for (const townId of base.towns) expect(sellToStore(carried.world, townId, 1).outcome.done).toBe(false);
  });
});

describe('the researcher', () => {
  it('is made by the player, met once, and remembered in the save', () => {
    let story = withResearcher(after('gang'), { ...DEFAULT_PLAYER, name: 'Wren' });
    expect(researcherOf(story)?.name).toBe('Wren');
    expect(chapter6Objective(story)?.text).toContain('Blue Lagoon');
    for (const line of meetingLines(story, 'Ryan')) expect(line).not.toContain('{');
    expect(hasMetResearcher(metResearcher(story, 'nonsense'))).toBe(false);
    story = metResearcher(story, 'charm');
    expect(hasMetResearcher(parseStory(JSON.parse(JSON.stringify(story))))).toBe(true);
    expect(chapter6Objective(story)?.text).toContain('Wren');
    expect(chapter6Objective(caughtFirst(story))).toBeNull();
  });
});
