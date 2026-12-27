import { describe, expect, it } from 'vitest';
import type { Ally } from '../battle/battle';
import { DEFAULT_PLAYER } from '../player/character';
import { withResearcher } from './firstLegendary';
import { seededRandom } from '../world/wildRoaming';
import { PRESIDENTIAL_GUARDS } from './chapter9Lines';
import { CREW } from './chapter8Lines';
import { creatureAt, playHybrids } from './hybridBattle.testkit';
import { ISLAND_HOSTS } from './islandLines';
import { GUARD_LEVELS, legendGuardsLeft } from './legendGuards';
import { LEGEND_GANGS } from './legendGuardLines';
import { companionAlly, legendsAsleep } from './partnership';
import type { RoadTrainer } from './roadTrainers';
import { newStory } from './storyState';
import { SIDE_KEY } from './townHallChoice';
import { TOURNAMENT_FIGHTERS } from './tournamentLines';

/**
 * How hard the fights around the Legendaries are, now those start at level
 * 50 (the user, 2026-12-27: the later story should be harder to win, and
 * ordinary creatures should matter). Every fight stays winnable by a team
 * that's kept up, and the big ones can't be won by one Legendary alone.
 */
const TRIES = 100;
const teamOf = (t: RoadTrainer) => t.team.map((c) => creatureAt(c.speciesId, c.level));
const wins = (party: Parameters<typeof playHybrids>[0], foes: Parameters<typeof playHybrids>[1], ally?: Ally) => {
  const random = seededRandom('later-fights');
  return Array.from({ length: TRIES }, () => playHybrids(party, foes, random, ally).won).filter(Boolean).length / TRIES;
};
const ordinary = (level: number) => ['terragator', 'hydroctopus', 'pterohawk', 'vulcanstag'].map((id) => creatureAt(id, level));
const legends = [creatureAt('abyssaur', 54), creatureAt('titanolith', 57), creatureAt('tempestrix', 62), creatureAt('volcanoth', 67)];
const wren = companionAlly(withResearcher({ ...newStory(), chapter: 7 }, { ...DEFAULT_PLAYER, name: 'Wren' }), false);
const FULL = [...legends, ...ordinary(35).slice(0, 2)];

describe('fights around the Legendaries', () => {
  it.each(['gang', 'politicians'] as const)('siding with the %s: the first gang can be beaten by ordinary creatures alone', (side) => {
    const story = { ...newStory(), chapter: 6, choices: { [SIDE_KEY]: side } };
    for (const guard of legendGuardsLeft(story, legendsAsleep(story)[0])) expect(wins(ordinary(19), teamOf(guard)), guard.name).toBeGreaterThan(0.75);
  });

  it("Chapter 7's gangs can be beaten by the first Legendary and ordinary creatures, with the researcher beside them", () => {
    for (const { guards } of Object.values(LEGEND_GANGS)) {
      const boss = guards[2].team.map((id, i) => creatureAt(id, GUARD_LEVELS[1] + 4 + i));
      expect(wins([creatureAt('abyssaur', 52), ...ordinary(23)], boss, wren), guards[2].name).toBeGreaterThan(0.8);
    }
  });

  it('the later fights are winnable by a full team, and never by a single Legendary', () => {
    for (const foe of [...TOURNAMENT_FIGHTERS, ...CREW, ...Object.values(ISLAND_HOSTS), ...PRESIDENTIAL_GUARDS]) expect(wins(FULL, teamOf(foe)), foe.name).toBeGreaterThan(0.7);
    for (const boss of [TOURNAMENT_FIGHTERS[2], CREW[2], PRESIDENTIAL_GUARDS[2]]) expect(wins([legends[2]], teamOf(boss)), boss.name).toBeLessThan(0.2);
  });
});
