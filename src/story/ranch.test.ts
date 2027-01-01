import { describe, expect, it } from 'vitest';
import { mustSwitch, NO_BOOST, startBattle, takeTurn, useMedicine } from '../battle/battle';
import { movesOf } from '../creatures/creature';
import { CREATURES, getSpecies, HYBRIDS, LEGENDARIES } from '../creatures/creatures';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { withCouncilRoom } from '../world/councilRoom';
import { withIsland } from '../world/islandMap';
import { withHollows } from '../world/legendHollows';
import { HALL_MIDDLE, isInHall, isInRanch, MUSEUM_AT, MUSEUM_DOOR, MUSEUM_PARKING, onRanch, RANCH_AT, RANCH_DESK, RANCH_ENTRANCE, RANCH_EXIT, RANCH_GAPS, RANCH_RINGS, RANCH_SIZE, RANCH_TANKS, withRanch } from '../world/ranchMap';
import { withSubmarine } from '../world/submarineRoom';
import { parseAsciiMap, SOLID_TILES, TILE } from '../world/tiles';
import { withTownHall } from '../world/townHallRoom';
import { seededRandom } from '../world/wildRoaming';
import { gateOf, WORLD_MAP } from '../world/worldMap';
import { CREW } from './chapter8Lines';
import { caughtFirst, RESEARCHER_ID, withResearcher } from './firstLegendary';
import { creatureAt, playHybrids } from './hybridBattle.testkit';
import { JUICE_BEATS } from './juiceGang';
import { hasCompanion, legendsAsleep } from './partnership';
import { backers } from './presidentRace';
import { beatRanchHand, decideGranny, flattenChoices, flattenLook, flattenRanch, grannyWaits, hallStares, hatchAsks, isMasked, isUnmasked, saidPassword, unmask, handsOnRanch, isRanchOpen, lostToSuits, machinesRun, metSuits, nextRanchHand, nextRanchScene, papersLines, papersWait, playedRanchScene, ranchObjective, ranchState, readPapers, startsSuitsFight, suitsFight } from './ranch';
import { BACK_IN_TOWN, CHANT, FOUND_OUT, GERALD, GRANNY_AFTER, HATCH_ANSWERS, HATCH_ASKS, HATCH_CHOICES, HOUSE_CHOICES, LOOKS, MASTER, NO_PASSWORD, ON_THE_WAY_IN, RANCH_CROWD, RANCH_GUESTS, RANCH_HANDS, RING, SILENCE } from './ranchLines';
import { withRival } from './rockBottom';
import { choose, newStory, parseStory, type StoryState } from './storyState';
import { beatCrew, crewAboard, nextPartyScene } from './submarine';
import { SIDE_KEY, type Side } from './townHallChoice';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));
const told = (side: Side = 'gang'): StoryState =>
  caughtFirst(withResearcher(withRival({ ...newStory(), chapter: 6, done: [JUICE_BEATS.reveal], choices: { [SIDE_KEY]: side } }, { ...DEFAULT_PLAYER, name: 'Max' }), { ...DEFAULT_PLAYER, name: 'Wren' }));
const raiding = () => decideGranny(told(), 'spared');
const allBeaten = (story: StoryState) => RANCH_HANDS.reduce((s, h) => beatRanchHand(s, h.id), story);
const inside = { inside: true, hasCreature: true, price: 'creature' as const };
const warned = () => {
  const s = lostToSuits(readPapers(allBeaten(raiding())));
  return playedRanchScene(s, nextRanchScene(s, player, inside)!);
};
const free = (story: StoryState) => beatCrew(beatCrew(story, CREW[0].id), CREW[1].id);

describe('the ranch on the map', () => {
  const before = withIsland(withCouncilRoom(withSubmarine(withHollows(withTownHall(parseAsciiMap(WORLD_MAP))))), false);
  const grid = withRanch(before, false);
  const without = (guards: number) => grid.map((row, y) => row.map((t, x) => (RANCH_GAPS.slice(guards).some((g) => g.x === x && g.y === y) ? TILE.WALL : t)));

  it('covers nothing but forest, and laying it twice changes nothing', () => {
    for (let y = RANCH_AT.y - 6; y < RANCH_AT.y + RANCH_SIZE.height + 6; y++) for (let x = RANCH_AT.x - 14; x < RANCH_AT.x + RANCH_SIZE.width + 14; x++) expect(before[y][x], `${x},${y}`).toBe(TILE.TREE);
    expect(withRanch(grid, false)).toEqual(grid);
  });

  it('leaves nothing behind where it used to be, in an older save', () => {
    const old = before.map((row, y) => row.map((t, x) => (x >= 140 && x < 175 && y >= 54 && y < 116 ? TILE.FENCE : t)));
    expect(withRanch(old, false)).toEqual(grid);
  });

  it('has a garden with rings in it just inside, and nobody can be shut in between them', () => {
    expect(isInRanch(RANCH_RINGS)).toBe(true);
    for (let y = RANCH_AT.y + 61; y < RANCH_EXIT.y; y++) {
      for (let x = RANCH_AT.x; x < RANCH_AT.x + RANCH_SIZE.width; x++) if (!SOLID_TILES.includes(grid[y][x])) expect(findPath(grid, { x, y }, RANCH_EXIT), `${x},${y}`).toBeTruthy();
    }
  });

  it("is reached down a path from Hollowford's gate, behind a museum nobody can walk through", () => {
    expect(findPath(grid, gateOf('hollowford'), MUSEUM_DOOR)).toBeTruthy();
    expect(findPath(grid, MUSEUM_PARKING, MUSEUM_DOOR)).toBeTruthy();
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) expect(SOLID_TILES).toContain(grid[MUSEUM_AT.y + y][MUSEUM_AT.x + x]);
    // The ranch itself has no way out but its door.
    expect(findPath(grid, RANCH_ENTRANCE, RANCH_EXIT)).toBeTruthy();
    expect(findPath(grid, RANCH_ENTRANCE, MUSEUM_DOOR)).toBeNull();
  });

  it('has a gap for every guard, and nobody can be walked round', () => {
    expect(RANCH_GAPS).toHaveLength(RANCH_HANDS.length);
    RANCH_GAPS.forEach((gap, i) => {
      expect(SOLID_TILES).not.toContain(grid[gap.y][gap.x]);
      expect(findPath(without(i), RANCH_ENTRANCE, { x: gap.x, y: gap.y - 1 }), RANCH_HANDS[i].name).toBeNull();
    });
    const beside = { x: RANCH_DESK.x, y: RANCH_DESK.y + 1 };
    expect(findPath(grid, RANCH_ENTRANCE, beside)).toBeTruthy();
    expect(findPath(without(RANCH_GAPS.length - 1), RANCH_ENTRANCE, beside)).toBeNull();
  });

  it('has a tank for every hybrid, and guests and crates that can be got near', () => {
    expect(RANCH_TANKS).toHaveLength(HYBRIDS.length);
    for (const g of [...RANCH_GUESTS, ...RANCH_CROWD, ...RING, MASTER]) expect(SOLID_TILES, g.name).not.toContain(grid[onRanch(...g.at).y][onRanch(...g.at).x]);
    for (const { at } of LOOKS) {
      const { x, y } = onRanch(...at);
      expect([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => !SOLID_TILES.includes(grid[y + dy][x + dx])))).toBe(true);
    }
  });

  it('flattened, is all rubble and can be walked straight over', () => {
    const flat = withRanch(grid, true);
    for (let y = 0; y < RANCH_SIZE.height; y++) for (let x = 0; x < RANCH_SIZE.width; x++) expect(SOLID_TILES).not.toContain(flat[RANCH_AT.y + y][RANCH_AT.x + x]);
    expect(isInRanch(RANCH_EXIT) && !isInRanch(MUSEUM_DOOR)).toBe(true);
  });
});

describe('Granny Poppy', () => {
  it('waits to hear what happens to her, the answer stands, and the Squeeze remember it', () => {
    const story = told();
    expect(grannyWaits(story)).toBe(true);
    expect(ranchState(story)).toBe('hidden');
    const world = withPlayer(createWorldState(7), 'millwick');
    const price = (s: StoryState) => backers(world, s).find((b) => b.id === 'squeeze')!.priceTimes;
    expect(price(story)).toBe(2);
    const spared = reload(decideGranny(story, 'spared'));
    const finished = reload(decideGranny(story, 'finished'));
    expect([price(spared), price(finished)]).toEqual([1, 4]);
    expect(decideGranny(spared, 'finished')).toBe(spared);
    for (const s of [spared, finished]) expect(ranchState(s)).toBe('raid');
  });

  it('sends the researcher along with the player', () => {
    expect(hasCompanion({ ...told(), done: told().done.filter((d) => d !== JUICE_BEATS.reveal) })).toBe(false);
    expect(hasCompanion(told())).toBe(true);
    // The other Legendaries still wait for Chapter 7.
    expect(legendsAsleep(told())).toEqual([]);
  });
});

describe('the masks', () => {
  it('fills the ranch with masked guests, each in a place of their own, and never in a gap', () => {
    const everyone = [...RANCH_GUESTS, ...RANCH_CROWD, ...RING, MASTER];
    expect(everyone.length).toBeGreaterThanOrEqual(75);
    expect(new Set(everyone.map((g) => g.id)).size).toBe(everyone.length);
    expect(new Set(everyone.map((g) => g.at.join())).size).toBe(everyone.length);
    for (const g of everyone) {
      expect(g.appearance.mask, g.name).toBeDefined();
      expect(RANCH_GAPS, g.name).not.toContainEqual(onRanch(...g.at));
    }
    for (const g of RANCH_GUESTS) expect(g.says.length, g.name).toBeGreaterThan(0);
    for (const g of [...RING, MASTER]) expect(isInHall(onRanch(...g.at))).toBe(true);
    expect(onRanch(...MASTER.at)).toEqual(HALL_MIDDLE);
    // The hall is between the Colonel's door and the housekeeper's.
    expect(isInHall(RANCH_GAPS[10]) || isInHall(RANCH_GAPS[11])).toBe(false);
  });

  it('asks for a password at the door, stares in the hall, and has the mask off once', () => {
    let story = raiding();
    expect([hatchAsks(story), isMasked(story), hallStares(story)]).toEqual([true, false, true]);
    story = reload(saidPassword(story));
    expect([hatchAsks(story), isMasked(story)]).toEqual([false, true]);
    story = reload(unmask(story));
    expect([isMasked(story), isUnmasked(story), hallStares(story)]).toEqual([false, true, false]);
    // Someone already part of the way through, or past the hall, isn't asked again.
    expect(hatchAsks(beatRanchHand(raiding(), RANCH_HANDS[0].id))).toBe(false);
    expect(hallStares(allBeaten(raiding()))).toBe(false);
    expect([hatchAsks(warned()), isMasked(warned()), hallStares(warned())]).toEqual([false, false, false]);
  });

  it('has an answer for every password', () => {
    for (const { id } of HATCH_CHOICES) expect(HATCH_ANSWERS[id.slice('mask:'.length)]).toMatch(/\S/);
    for (const { id } of HOUSE_CHOICES) expect(id).toMatch(/^mask:house-/);
    for (const line of [...HATCH_ASKS, ...SILENCE, ...NO_PASSWORD, ...FOUND_OUT, ...CHANT.flat()]) expect(line).not.toMatch(/[{}]|undefined/);
  });
});

describe('fighting through the ranch', () => {
  it.each([['gang', 'the Volcano'], ['politicians', 'the Blue Lagoon']] as const)('siding with the %s: everyone in turn, the machines stop, the papers, the suits, and Chapter 7', (side, third) => {
    let story = decideGranny(told(side), 'spared');
    expect(ranchObjective(story, { inside: false })!.targets).toEqual([{ tile: MUSEUM_DOOR }]);
    RANCH_HANDS.forEach((h, i) => {
      expect(nextRanchHand(story)!.id).toBe(h.id);
      expect(handsOnRanch(story)).toHaveLength(RANCH_HANDS.length - i);
      expect(machinesRun(story)).toBe(true);
      expect(papersWait(story)).toBe(false);
      expect(ranchObjective(story, { inside: true })!.text).toContain(`(${i}/13)`);
      story = reload(beatRanchHand(story, h.id));
    });
    expect(machinesRun(story)).toBe(false);
    expect(nextRanchScene(story, player, inside)).toBeNull();
    const papers = papersLines(story, player).join(' ');
    for (const word of ['island', 'other ranches', 'cave in the Great Forest', 'ring of trees', third]) expect(papers).toContain(word);
    story = reload(readPapers(story));
    expect(nextRanchScene(story, player, { ...inside, inside: false })).toBeNull();
    const arrive = nextRanchScene(story, player, inside)!;
    expect(startsSuitsFight(arrive)).toBe(true);
    // Closed before the fight: they arrive again.
    expect(playedRanchScene(story, arrive)).toBe(story);
    story = reload(lostToSuits(story));
    const warn = nextRanchScene(story, player, inside)!;
    expect(startsSuitsFight(warn)).toBe(false);
    for (const { speakerId, text } of [...arrive.lines, ...warn.lines]) {
      expect(['player', RESEARCHER_ID, CREW[0].id, CREW[1].id]).toContain(speakerId);
      expect(text).not.toMatch(/[{}]|undefined/);
    }
    expect(papers).not.toMatch(/[{}]|undefined/);
    story = reload(playedRanchScene(story, warn));
    expect(story.chapter).toBe(7);
    expect(legendsAsleep(story)).toHaveLength(3);
    expect([ranchState(story), isRanchOpen(story), handsOnRanch(story).length]).toEqual(['sealed', false, 0]);
    expect(ranchObjective(story, { inside: false })).toBeNull();
  });

  it('uses only real creatures and names, once each, with no gaps in the lines', () => {
    expect(new Set(RANCH_HANDS.map((h) => h.id)).size).toBe(RANCH_HANDS.length);
    for (const h of RANCH_HANDS) {
      for (const c of h.team) expect(getSpecies(c.speciesId)).toBeDefined();
      for (const line of [...h.challenge, ...h.beaten, h.notReady]) expect(line).not.toMatch(/[{}]/);
    }
    for (const line of [...ON_THE_WAY_IN, ...BACK_IN_TOWN]) expect(line.replaceAll('{name}', '').replaceAll('{legend}', '')).not.toMatch(/[{}]/);
    for (const line of Object.values(GRANNY_AFTER).flat()) expect(line).not.toMatch(/[{}]/);
  });

  it('can be won by the first Legendary with a full team, but not by the Legendary alone, or by the others without it', () => {
    const random = seededRandom('ranch');
    const ordinary = (level: number) => ['terragator', 'hydroctopus', 'pterohawk', 'vulcanstag', 'mastowolf'].map((id) => creatureAt(id, level));
    const wins = (party: Parameters<typeof playHybrids>[0], i: number) =>
      Array.from({ length: 100 }, () => playHybrids(party, RANCH_HANDS[i].team.map((c) => creatureAt(c.speciesId, c.level)), random).won).filter(Boolean).length / 100;
    const table = RANCH_HANDS.map((h, i) => [h.name, wins([creatureAt('abyssaur', 52), ...ordinary(23)], i), wins([creatureAt('abyssaur', 52)], i), wins(ordinary(23), i)]);
    console.info(`RANCH (full team, Legendary alone, no Legendary): ${JSON.stringify(table)}`);
    for (const [name, full] of table) expect(full, String(name)).toBeGreaterThan(0.7);
    expect(table[12][2]).toBeLessThan(0.5);
    expect(table[12][3]).toBeLessThan(0.2);
  });
});

describe('Gerald', () => {
  it("can't be beaten by anyone, however lucky, and it's over at once", () => {
    const all = [...CREATURES, ...LEGENDARIES, ...HYBRIDS].map((c) => c.id);
    const random = seededRandom('gerald');
    for (let i = 0; i < 1500; i++) {
      const party = Array.from({ length: 1 + Math.floor(random() * 6) }, () => creatureAt(all[Math.floor(random() * all.length)], 1 + Math.floor(random() * 120)));
      const { mine, gerald } = suitsFight(party)!;
      expect(mine.level).toBe(Math.max(...party.map((c) => c.level)));
      expect(gerald.speciesId).toBe(GERALD.speciesId);
      let s = startBattle(mine, gerald, [mine], { ...NO_BOOST, opponentCannotMiss: true }, [gerald]);
      let turns = 0;
      while (s.outcome === 'ongoing') {
        expect(mustSwitch(s)).toBe(false);
        expect(turns++).toBeLessThan(3);
        s = i % 5 === 0 && s.player.health < s.player.level ? useMedicine(s, random).state : takeTurn(s, movesOf(s.player)[Math.floor(random() * 4)], i % 2 ? () => 0 : random).state;
      }
      expect(s.outcome).toBe('lost');
    }
    expect(suitsFight([])).toBeNull();
  });
});

describe('going back', () => {
  it('opens once both Mr Smiths are beaten, and can be flattened once', () => {
    const story = { ...warned(), chapter: 8, done: [...warned().done, 'ch8-party', 'ch8-followed', 'ch8-rode'] };
    expect(ranchState(beatCrew(story, CREW[0].id))).toBe('sealed');
    expect(flattenRanch(story)).toBe(story);
    const open = reload(free(story));
    expect([ranchState(open), isRanchOpen(open)]).toEqual(['open', true]);
    expect(ranchState({ ...open, chapter: 10 })).toBe('open');
    const flat = reload(flattenRanch(open));
    expect(ranchState(flat)).toBe('flat');
    expect(flattenRanch(flat)).toBe(flat);
  });

  it("uses any power but Baby Nuke, or a stamp if there isn't one", () => {
    const labels = (party: Parameters<typeof flattenChoices>[0]) => flattenChoices(party).map((c) => c.label);
    expect(labels([creatureAt('falcon', 20), creatureAt('dragon', 20)])).toEqual(['Falcon: Tornado', 'Not today']);
    expect(labels([creatureAt('dragon', 20)])).toEqual(['Dragon: just stamp on it', 'Not today']);
    expect([flattenLook(creatureAt('falcon', 20)), flattenLook(creatureAt('dragon', 20))]).toEqual(['air', 'earth']);
  });

  it('the Smiths know the player from the ranch, and only then', () => {
    const at8 = (s: StoryState) => ({ ...s, chapter: 8, done: [...s.done, 'ch8-party', 'ch8-followed', 'ch8-rode'] });
    const never = choose({ ...told(), chapter: 8 }, 'x', 'y');
    expect(crewAboard(at8(warned()))[0].guard.challenge.join(' ')).toContain('Gerald');
    expect(crewAboard(at8(never))[0].guard.challenge).toEqual(CREW[0].challenge);
    const says = (s: StoryState) => nextPartyScene({ ...s, chapter: 8 }, player, () => true)!.lines.map((l) => l.text).join(' ');
    expect(says(warned())).toContain('suits from the ranch');
    expect(says(never)).not.toContain('the ranch');
    expect(metSuits(never)).toBe(false);
  });
});
