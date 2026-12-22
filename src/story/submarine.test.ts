import { describe, expect, it } from 'vitest';
import { mustSwitch, startBattle, switchCreature, takeTurn } from '../battle/battle';
import { createCreature, movesOf, moveDamage, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { getMove } from '../creatures/moves';
import { findPath } from '../npc/dailyLife';
import { DEFAULT_PLAYER } from '../player/character';
import { parseAsciiMap } from '../world/tiles';
import { gateOf, WORLD_MAP } from '../world/worldMap';
import { AT_THE_LAGOON, CREW, ON_THE_WAY, RESCUED, SOUP, TUPPENCE, VAN_RIDE } from './chapter8Lines';
import { COLOSSEUM } from './colosseum';
import { RESEARCHER_ID, withResearcher } from './firstLegendary';
import { SHOWDOWN_KEY } from './partnership';
import { withRival } from './rockBottom';
import { teamOf } from './roadTrainers';
import { newStory, parseStory, type StoryState } from './storyState';
import { beatCrew, chapter8Objective, crewAboard, heardTuppence, isFollowing, isPartyScene, isSubmarineUp, lagoonLines, nextPartyScene, partied, reachedVan, rescuedLines, rodeVan, VAN_TILES_AWAY, vanWaits } from './submarine';
import { SIDE_KEY } from './townHallChoice';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const near = () => true;
const at = { aboard: false, ledAwayAt: null, van: null };
const start = (outcome: 'won' | 'lost'): StoryState =>
  withResearcher(withRival({ ...newStory(), chapter: 8, choices: { [SIDE_KEY]: 'gang', [SHOWDOWN_KEY]: outcome } }, { ...DEFAULT_PLAYER, name: 'Max' }), { ...DEFAULT_PLAYER, name: 'Wren' });
const reload = (story: StoryState) => parseStory(JSON.parse(JSON.stringify(story)));

describe.each(['won', 'lost'] as const)('Chapter 8, the fight with the rival %s', (outcome) => {
  it('goes from the party to the van, the submarine and the island, one step at a time', () => {
    let story = start(outcome);
    expect(nextPartyScene({ ...story, chapter: 7 }, player, near)).toBeNull();
    expect(nextPartyScene(story, player, () => false)).toBeNull();
    const party = nextPartyScene(story, player, near)!;
    expect(isPartyScene(party)).toBe(true);
    // The researcher is only there if they stayed.
    expect(party.actorIds.includes(RESEARCHER_ID)).toBe(outcome === 'won');
    expect(party.lines.some((l) => l.speakerId === RESEARCHER_ID)).toBe(outcome === 'won');
    for (const { speakerId } of party.lines) expect(['player', ...party.actorIds]).toContain(speakerId);
    expect(chapter8Objective(story, at)?.text).toContain('party');

    story = reload(partied(story));
    expect(nextPartyScene(story, player, near)).toBeNull();
    expect([isFollowing(story), vanWaits(story), isSubmarineUp(story)]).toEqual([true, false, false]);
    expect(chapter8Objective(story, { ...at, ledAwayAt: { x: 1, y: 2 } })?.targets).toEqual([{ tile: { x: 1, y: 2 } }]);

    story = reload(reachedVan(story));
    expect([isFollowing(story), vanWaits(story), isSubmarineUp(story)]).toEqual([false, true, false]);
    expect(crewAboard(story)).toEqual([]);

    story = reload(rodeVan(story));
    expect([isFollowing(story), vanWaits(story), isSubmarineUp(story)]).toEqual([false, false, true]);
    expect(lagoonLines(story, player) !== null).toBe(outcome === 'won');
    CREW.forEach((c, i) => {
      expect(rescuedLines(story)).toBeNull();
      expect(crewAboard(story).map(({ guard }) => guard.id)).toEqual(CREW.slice(i).map(({ id }) => id));
      expect(chapter8Objective(story, { ...at, aboard: true })?.text).toContain(c.name);
      story = reload(beatCrew(story, c.id));
    });
    expect(rescuedLines(story)).toBe(RESCUED);
    expect(chapter8Objective(story, { ...at, aboard: true })?.text).toContain(TUPPENCE.name);
    story = heardTuppence(story);
    expect(rescuedLines(story)).toBeNull();
    expect(chapter8Objective(story, at)).toBeNull();
  });

  it('leaves no gap in any line', () => {
    const story = start(outcome);
    const lines = [
      ...nextPartyScene(story, player, near)!.lines.map((l) => l.text),
      ...(lagoonLines(story, player) ?? [AT_THE_LAGOON.gone]),
      ...ON_THE_WAY.map((l) => l.text),
      ...CREW.flatMap((c) => [...c.challenge, ...c.beaten, c.notReady]),
      ...RESCUED,
      ...Object.values(SOUP),
      VAN_RIDE,
    ];
    for (const line of lines) expect(line).not.toMatch(/[{}]|undefined/);
  });
});

it('has room to follow them down the road to the van', () => {
  const road = findPath(parseAsciiMap(WORLD_MAP), COLOSSEUM!.door, gateOf(COLOSSEUM!.townId!))!;
  expect(road.length).toBeGreaterThan(VAN_TILES_AWAY);
});

it('each of the crew is a real fight a full team should win, without the researcher', () => {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const creature = (id: string, level: number): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health: level });
  for (const c of CREW) {
    let wins = 0;
    for (let i = 0; i < 150; i++) {
      const ids = ['abyssaur', 'titanolith', 'tempestrix', 'volcanoth'];
      const party = [...ids.slice(i % 4), ...ids.slice(0, i % 4)].map((id, n) => creature(id, 80 + n * 5));
      const foes = teamOf(c);
      let s = startBattle(party[0], foes[0], party, undefined, foes);
      while (s.outcome === 'ongoing') {
        const hit = (x: Creature) => Math.max(...movesOf(x).map((m) => moveDamage(x, getMove(m), s.wild)));
        if (mustSwitch(s)) s = switchCreature(s, s.party.map((x, n) => ({ x, n })).filter(({ x }) => x.health > 0).sort((a, b) => hit(b.x) - hit(a.x))[0].n, random).state;
        else s = takeTurn(s, [...movesOf(s.player)].sort((a, b) => moveDamage(s.player, getMove(b), s.wild) - moveDamage(s.player, getMove(a), s.wild))[0], random).state;
      }
      if (s.outcome === 'won') wins++;
    }
    expect(wins / 150, c.name).toBeGreaterThan(0.6);
  }
});
