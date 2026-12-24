import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { COUNCIL_CHAMBER, COUNCIL_ENTRANCE, COUNCIL_EXIT, COUNCIL_GAPS, COUNCIL_PATCH, COUNCIL_RIVAL, COUNCIL_SEATS, isInChamber, isInCouncil, withCouncilRoom } from '../world/councilRoom';
import { withIsland } from '../world/islandMap';
import { withHollows } from '../world/legendHollows';
import { withSubmarine } from '../world/submarineRoom';
import { parseAsciiMap, SOLID_TILES, TILE, toAsciiMap } from '../world/tiles';
import { withTownHall } from '../world/townHallRoom';
import { gateOf, RESERVE_LAYOUT, WORLD_LAYOUT, WORLD_MAP } from '../world/worldMap';
import { COUNCIL, OFFICERS, PRESIDENTIAL_GUARDS } from './chapter9Lines';
import { COUNCIL_BUILDING, FATE_KEY } from './island';
import { beatPursuer, BEATS_WALKED, CHAPTER_9_BEATS, chapter9Objective, guardsInCouncil, HIDEOUT, isCouncilOpen, isManhunt, nextChapter9Scene, officersOut, playedChapter9Scene } from './manhunt';
import { RIVAL_ID, withRival } from './rockBottom';
import { SECONDS_A_STEP, stepsUnseen, walked, watchedTiles } from './sneaking.testkit';
import { newStory, parseStory, type StoryState } from './storyState';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const start = (fate: string): StoryState => withRival({ ...newStory(), chapter: 9, choices: { [FATE_KEY]: fate } }, { ...DEFAULT_PLAYER, name: 'Max' });
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));
const others = withIsland(withSubmarine(withHollows(withTownHall(parseAsciiMap(WORLD_MAP)))), false);
const grid = withCouncilRoom(others);
const key = ({ x, y }: { x: number; y: number }) => `${x},${y}`;

describe('Chapter 9 so far', () => {
  it.each(['nuked', 'reported'])('the island was %s: the police come, the player gets in, and the Council already knew', (fate) => {
    let story = start(fate);
    expect(nextChapter9Scene({ ...story, chapter: 8 }, player, { inChamber: false })).toBeNull();
    expect(isManhunt(story) || isCouncilOpen(story)).toBe(false);
    const wanted = nextChapter9Scene(story, player, { inChamber: false })!;
    expect(wanted.beatId).toBe(CHAPTER_9_BEATS.wanted);
    expect(wanted.lines.some((l) => l.text.includes('COUNCIL'))).toBe(fate === 'reported');
    story = reload(playedChapter9Scene(story, wanted));
    expect(isManhunt(story)).toBe(true);
    expect(officersOut(story)).toHaveLength(OFFICERS.length);
    expect(chapter9Objective(story, { inside: false })?.targets).toEqual([{ buildingId: COUNCIL_BUILDING!.id }]);
    // Officers can be left alone; the guards inside can't.
    for (const [i, g] of PRESIDENTIAL_GUARDS.entries()) {
      expect(nextChapter9Scene(story, player, { inChamber: true })).toBeNull();
      expect(guardsInCouncil(story)[0]).toMatchObject({ guard: { id: g.id }, tile: COUNCIL_GAPS[i] });
      story = reload(beatPursuer(story, g.id));
    }
    expect(nextChapter9Scene(story, player, { inChamber: false })).toBeNull();
    const council = nextChapter9Scene(story, player, { inChamber: true })!;
    expect(council.actorIds).toEqual([...COUNCIL.map((c) => c.id), RIVAL_ID]);
    for (const scene of [wanted, council]) {
      for (const { speakerId, text } of scene.lines) {
        expect(['player', ...scene.actorIds]).toContain(speakerId);
        expect(text).not.toMatch(/[{}]|undefined/);
      }
    }
    story = reload(playedChapter9Scene(story, council));
    expect(isManhunt(story)).toBe(false);
    expect(officersOut(story)).toEqual([]);
    expect(nextChapter9Scene(story, player, { inChamber: true })).toBeNull();
    expect(chapter9Objective(story, { inside: true })).toBeNull();
  });

  it('has real creatures, ready words and an id of its own for everyone', () => {
    const everyone = [...OFFICERS, ...PRESIDENTIAL_GUARDS];
    expect(new Set([...everyone, ...COUNCIL].map((c) => c.id)).size).toBe(everyone.length + COUNCIL.length);
    expect(COUNCIL).toHaveLength(5);
    for (const { team, challenge, beaten, notReady } of everyone) {
      for (const c of team) expect(getSpecies(c.speciesId).id).toBe(c.speciesId);
      for (const line of [...challenge, ...beaten, notReady]) expect(line).toMatch(/\S/);
    }
  });
});

describe('the hunt through the capital', () => {
  const rounds = OFFICERS.map((o) => BEATS_WALKED[o.id]);
  const door = COUNCIL_BUILDING!.door;
  const inCity = ({ x, y }: { x: number; y: number }) => Math.abs(x - door.x) <= 57 && y >= door.y - 20 && y <= door.y + 36;
  const atDoor = (t: { x: number; y: number }) => Math.max(Math.abs(t.x - door.x), Math.abs(t.y - door.y)) <= 1;

  it('sends the officers along streets that are there, out of sight of the drop-off', () => {
    for (const round of rounds) {
      for (const { x, y } of round) expect(SOLID_TILES).not.toContain(grid[y][x]);
      const walk = walked(grid, round);
      expect(walk.length).toBeGreaterThan(10);
      const eyes = watchedTiles(grid, [round]);
      for (let i = 0; i < walk.length; i++) expect(eyes(i * 3)[0].has(key(HIDEOUT))).toBe(false);
    }
  });

  it('can be sneaked through without a fight, and not by just walking the shortest way', () => {
    const straight = findPath(grid, HIDEOUT, door)!;
    let caught = 0;
    for (let landed = 0; landed < 400; landed += 40) {
      const steps = stepsUnseen(grid, rounds, HIDEOUT, atDoor, inCity, landed);
      expect(steps, `starting at ${landed}`).toBeGreaterThan(0);
      expect(steps * SECONDS_A_STEP).toBeLessThan(45);
      const eyes = watchedTiles(grid, rounds);
      if (straight.some((tile, i) => eyes(landed + i + 1).some((e) => e.has(key(tile))))) caught++;
    }
    expect(caught).toBeGreaterThanOrEqual(7);
  });
});

describe('the Presidential building, inside', () => {
  it('lies where there was only forest, and laying it again changes nothing', () => {
    const { at, rows } = COUNCIL_PATCH;
    rows.forEach((row, y) => [...row].forEach((_, x) => expect(others[at.y + y][at.x + x]).toBe(TILE.TREE)));
    for (const p of [...WORLD_LAYOUT, ...RESERVE_LAYOUT]) {
      const apart = p.at.x >= at.x + rows[0].length || p.at.x + p.rows[0].length <= at.x || p.at.y >= at.y + rows.length || p.at.y + p.rows.length <= at.y;
      expect(apart, p.id).toBe(true);
    }
    expect(withCouncilRoom(grid)).toEqual(grid);
    expect(parseAsciiMap(toAsciiMap(grid))).toEqual(grid);
  });

  it('has one way through, past every guard, to the Council', () => {
    const path = findPath(grid, COUNCIL_ENTRANCE, COUNCIL_CHAMBER)!.map(key);
    for (const gap of COUNCIL_GAPS) {
      expect(path).toContain(key(gap));
      const shut = grid.map((row, y) => (y === gap.y ? row.map((t, x) => (x === gap.x ? TILE.HALL_WALL : t)) : row));
      expect(findPath(shut, COUNCIL_ENTRANCE, COUNCIL_CHAMBER)).toBeNull();
    }
    expect(findPath(grid, COUNCIL_ENTRANCE, COUNCIL_EXIT)).toBeTruthy();
    expect(findPath(grid, COUNCIL_EXIT, gateOf('harwick'))).toBeNull();
    for (const spot of [...COUNCIL_SEATS, COUNCIL_RIVAL]) {
      expect(isInChamber(spot)).toBe(true);
      expect(SOLID_TILES).not.toContain(grid[spot.y][spot.x]);
    }
    expect(COUNCIL_SEATS).toHaveLength(COUNCIL.length);
    expect(isInCouncil(COUNCIL_EXIT) && !isInChamber(COUNCIL_ENTRANCE)).toBe(true);
  });
});
