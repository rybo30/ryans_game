import { describe, expect, it } from 'vitest';
import { mustSwitch, startBattle, switchCreature, takeTurn } from '../battle/battle';
import { createCreature, movesOf, moveDamage, type Creature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { getMove } from '../creatures/moves';
import { DEFAULT_PLAYER } from '../player/character';
import { caughtFirst, metResearcher, RESEARCHER_ID, withResearcher } from './firstLegendary';
import { answeredTalk, caughtLegend, companionAlly, hasCompanion, legendsAsleep } from './partnership';
import { RIVAL_ID, withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';
import {
  foughtRival,
  isTournamentScene,
  lastCrateLines,
  nextFighter,
  nextTournamentScene,
  playedTournamentScene,
  roundLine,
  showdownTeam,
  startsRound,
  startsShowdown,
  TOURNAMENT_AGAIN_SCENE,
  TOURNAMENT_BEATS,
  RIVAL_WAITING_SCENE,
  tournamentObjective,
  wonRound,
} from './tournament';
import { ANNOUNCER, TOURNAMENT_FIGHTERS } from './tournamentLines';
import { SIDE_KEY, type Side } from './townHallChoice';

const player = { ...DEFAULT_PLAYER, name: 'Ryan' };
const here = { isNear: () => true, hasCreature: true, justLost: false };
const creature = (id: string, level: number): Creature => ({ ...createCreature(getSpecies(id)), level, attack: level, health: level });

function allCaught(side: Side = 'gang', answer = 'warm'): StoryState {
  let story = withRival({ ...newStory(), chapter: 6, choices: { [SIDE_KEY]: side } }, { ...DEFAULT_PLAYER, name: 'Max' });
  story = { ...caughtFirst(metResearcher(withResearcher(story, { ...DEFAULT_PLAYER, name: 'Wren' }), 'care')), chapter: 7 };
  while (legendsAsleep(story).length > 0) story = caughtLegend(story, legendsAsleep(story)[0].speciesId);
  return [0, 1, 2].reduce((s, i) => answeredTalk(s, i, answer), story);
}
const allRounds = (story: StoryState) => TOURNAMENT_FIGHTERS.reduce((s, f) => wonRound(s, f.id), story);
const scene = (story: StoryState, at: Partial<typeof here> = {}) => nextTournamentScene(story, player, { ...here, ...at });

describe('the Colosseum tournament', () => {
  it('waits for all four Legendaries and the talks after them', () => {
    const ready = allCaught();
    const uncaught = { ...ready, done: ready.done.filter((d) => d !== 'ch7-caught-titanolith') };
    const { 'ch7-talk-3': _untold, ...choices } = ready.choices;
    for (const story of [uncaught, { ...ready, choices }, { ...ready, chapter: 6 }, { ...ready, chapter: 8 }]) {
      expect(scene(story)).toBeNull();
      expect(tournamentObjective(story, player)).toBeNull();
    }
    expect(scene(ready, { isNear: () => false } as never)).toBeNull();
    expect(scene(ready, { hasCreature: false })).toBeNull();
    expect(tournamentObjective(ready, player)?.text).toContain('(0/3)');
  });

  it('has three rounds, each harder; a lost one can be tried again and beaten fighters stay beaten', () => {
    let story = allCaught();
    const first = scene(story)!;
    expect(first.beatId).toBe(TOURNAMENT_BEATS.entered);
    expect(startsRound(first)).toBe(true);
    story = playedTournamentScene(story, first);
    let last = 0;
    for (const [i, fighter] of TOURNAMENT_FIGHTERS.entries()) {
      expect(scene(story, { justLost: true })).toBeNull();
      const again = scene(story)!;
      expect(again).toMatchObject({ beatId: TOURNAMENT_AGAIN_SCENE, actorIds: [RESEARCHER_ID, ANNOUNCER.id, fighter.id] });
      expect(playedTournamentScene(story, again)).toBe(story);
      expect(nextFighter(story)).toBe(fighter);
      const hardest = Math.max(...fighter.team.map((c) => c.level));
      expect(hardest).toBeGreaterThan(last);
      last = hardest;
      story = parseStory(JSON.parse(JSON.stringify(wonRound(story, fighter.id))));
      if (i < 2) expect(tournamentObjective(story, player)?.text).toContain(`(${i + 1}/3)`);
    }
    expect(scene(story)).toMatchObject({ beatId: TOURNAMENT_BEATS.won, actorIds: [ANNOUNCER.id, RIVAL_ID] });
  });
});

describe("the rival's attack", () => {
  const won = (answer = 'warm', side: Side = 'gang') => {
    const story = allRounds(allCaught(side, answer));
    return playedTournamentScene(story, scene(story)!);
  };

  it('follows the win, and is still waiting if the game was closed', () => {
    const story = allRounds(allCaught());
    expect(startsShowdown(scene(story)!)).toBe(true);
    const waiting = scene(won())!;
    expect(waiting.beatId).toBe(RIVAL_WAITING_SCENE);
    expect(startsShowdown(waiting)).toBe(true);
  });

  // Decided with the user: it depends only on the fight, whatever the player answered.
  it.each(['warm', 'tease', 'cool'])('alone decides whether the researcher stays (answers: %s)', (answer) => {
    for (const side of ['gang', 'politicians'] as const) {
      for (const beat of [true, false]) {
        const story = foughtRival(won(answer, side), beat);
        // The result stands.
        expect(foughtRival(story, !beat)).toBe(story);
        // Told wherever the player is.
        const ending = scene(story, { isNear: () => false } as never)!;
        expect(ending).toMatchObject({ beatId: TOURNAMENT_BEATS.ending, actorIds: [RIVAL_ID, RESEARCHER_ID] });
        expect(isTournamentScene(ending)).toBe(true);
        const over = parseStory(JSON.parse(JSON.stringify(playedTournamentScene(story, ending))));
        expect(over.chapter).toBe(8);
        expect(hasCompanion(over)).toBe(beat);
        expect(companionAlly(over, true) !== undefined).toBe(beat);
        expect(scene(over)).toBeNull();
        expect(tournamentObjective(over, player)).toBeNull();
      }
    }
  });

  it('is a hard fight that a full team usually wins, but can lose', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ids = ['abyssaur', 'titanolith', 'tempestrix', 'volcanoth'];
    let wins = 0;
    const tries = 400;
    for (let i = 0; i < tries; i++) {
      const order = [...ids.slice(i % 4), ...ids.slice(0, i % 4)];
      const party = [...order.map((id, n) => creature(id, 80 + n * 5)), creature('hydroctopus', 22)];
      const foes = showdownTeam(party);
      let s = startBattle(party[0], foes[0], party, undefined, foes);
      while (s.outcome === 'ongoing') {
        const hit = (c: Creature) => Math.max(...movesOf(c).map((m) => moveDamage(c, getMove(m), s.wild)));
        if (mustSwitch(s)) {
          const up = s.party.map((c, n) => ({ c, n })).filter(({ c }) => c.health > 0).sort((a, b) => hit(b.c) - hit(a.c));
          s = switchCreature(s, up[0].n, random).state;
        } else {
          const best = [...movesOf(s.player)].sort((a, b) => moveDamage(s.player, getMove(b), s.wild) - moveDamage(s.player, getMove(a), s.wild));
          s = takeTurn(s, best[0], random).state;
        }
      }
      if (s.outcome === 'won') wins++;
    }
    expect(wins / tries, 'share of fights won').toBeGreaterThan(0.75);
    expect(wins / tries).toBeLessThan(0.99);
  });
});

it('leaves no gap in any line', () => {
  const story = allCaught('politicians');
  const beaten = allRounds(story);
  const done = playedTournamentScene(beaten, scene(beaten)!);
  const scenes = [story, playedTournamentScene(story, scene(story)!), beaten, done, foughtRival(done, true), foughtRival(done, false)].map((s) => scene(s)!);
  const lines = [
    ...scenes.flatMap((s) => s.lines.map((l) => l.text)),
    ...lastCrateLines(story, player),
    ...[0, 1, 2].flatMap((n) => [true, false].map((w) => roundLine(TOURNAMENT_FIGHTERS.slice(0, n).reduce((s, f) => wonRound(s, f.id), story), player, w))),
    ...TOURNAMENT_FIGHTERS.flatMap((f) => [...f.challenge, ...f.beaten, f.notReady]),
  ];
  for (const line of lines) expect(line).not.toMatch(/[{}]|undefined/);
});
