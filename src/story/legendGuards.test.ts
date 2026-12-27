import { describe, expect, it } from 'vitest';
import { CREATURES } from '../creatures/creatures';
import { ELEMENT_TYPES } from '../creatures/elements';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { HOLLOW_LINKS, HOLLOWS, withHollows } from '../world/legendHollows';
import { parseAsciiMap, SOLID_TILES } from '../world/tiles';
import { WORLD_MAP } from '../world/worldMap';
import { caughtFirst, metResearcher, withResearcher } from './firstLegendary';
import { beatLegendGuard, checkedUp, checkUpLines, gangInTheWayLines, gangSightedLine, gangStillThereLine, guardSpots, isCheckedUp, isLegendGuard, legendGangOf, legendGuardObjective, legendGuardsLeft } from './legendGuards';
import { LEGEND_GANGS } from './legendGuardLines';
import { caughtLegend, legendsAsleep, type Legend } from './partnership';
import { withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';
import { SIDE_KEY, type Side } from './townHallChoice';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const met = (side: Side = 'gang'): StoryState =>
  metResearcher(withResearcher(withRival({ ...newStory(), chapter: 6, choices: { [SIDE_KEY]: side } }, { ...DEFAULT_PLAYER, name: 'Max' }), { ...DEFAULT_PLAYER, name: 'Wren' }), 'care');
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));
const firstLevel = (story: StoryState, legend: Legend) => legendGuardsLeft(story, legend)[0].team[0].level;
const grid = withHollows(parseAsciiMap(WORLD_MAP));

describe('the gangs who guard the Legendaries', () => {
  it('are four different gangs of three, each with a full set of lines and real creatures', () => {
    const everyone = Object.values(LEGEND_GANGS).flatMap((g) => g.guards);
    expect(Object.keys(LEGEND_GANGS).sort()).toEqual([...ELEMENT_TYPES].sort());
    expect(new Set(everyone.map((g) => g.id)).size).toBe(12);
    for (const g of everyone) {
      expect(isLegendGuard(g.id)).toBe(true);
      for (const id of g.team) expect(CREATURES.some((c) => c.id === id), id).toBe(true);
      expect(Math.min(g.challenge.length, g.beaten.length, g.notReady.length)).toBeGreaterThan(0);
    }
  });

  it.each(['fire', 'water', 'earth', 'air'] as const)('%s: each stands on open ground the player can reach, beside the Legendary', (element) => {
    const hollow = HOLLOWS[element];
    const from = element === 'earth' ? HOLLOW_LINKS[0].to : hollow.entrance;
    const spots = guardSpots(hollow);
    expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(3);
    for (const spot of spots) {
      expect(SOLID_TILES.includes(grid[spot.y][spot.x])).toBe(false);
      expect(hollow.floor).toContainEqual(spot);
      expect(findPath(grid, from, spot)).not.toBeNull();
    }
  });

  it.each(['gang', 'politicians'] as const)('siding with the %s: beaten one by one, then the check-up, then the battle', (side) => {
    let story = met(side);
    const [legend] = legendsAsleep(story);
    const ids = legendGangOf(legend).guards.map((g) => g.id);
    ids.forEach((id, i) => {
      expect(legendGuardsLeft(story, legend).map((g) => g.id)).toEqual(ids.slice(i));
      expect(legendGuardObjective(story, legend, player)?.text).toContain(`(${i}/3)`);
      story = reload(beatLegendGuard(story, id));
    });
    expect(legendGuardsLeft(story, legend)).toEqual([]);
    expect(isCheckedUp(story, legend)).toBe(false);
    expect(legendGuardObjective(story, legend, player)?.text).toContain('Wren');
    story = reload(checkedUp(story, legend));
    expect(isCheckedUp(story, legend)).toBe(true);
    expect(legendGuardObjective(story, legend, player)).toBeNull();
  });

  it('get tougher with each Legendary caught, in whatever order', () => {
    let story = met();
    let last = firstLevel(story, legendsAsleep(story)[0]);
    story = { ...caughtFirst(story), chapter: 7 };
    for (const id of ['tempestrix', 'volcanoth', 'titanolith']) {
      const levels = legendsAsleep(story).map((l) => firstLevel(story, l));
      expect(new Set(levels).size).toBe(1);
      expect(levels[0]).toBeGreaterThan(last);
      last = levels[0];
      story = caughtLegend(story, id);
    }
  });

  it('are talked about with every name filled in, and the player is told how to catch it before the first battle', () => {
    const first = met();
    const later = { ...caughtFirst(first), chapter: 7 };
    for (const [story, legends] of [[first, legendsAsleep(first)], [later, legendsAsleep(later)]] as const) {
      for (const legend of legends) {
        const said = [...checkUpLines(story, legend, player), ...gangInTheWayLines(story, legend, player), gangStillThereLine(story, legend, player), gangSightedLine(story, legend, player)];
        for (const line of said) expect(line).not.toMatch(/[{}]|undefined|[.!?] the /);
        expect(checkUpLines(story, legend, player).join(' ')).toMatch(/quarter/);
        expect(said.join(' ')).toContain(legend.name);
      }
    }
  });
});
