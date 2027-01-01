import { beforeAll, describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { DEFAULT_PLAYER, type MadeCharacter } from '../player/character';
import { townStatsPanel } from '../npc/townStatsPanel';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { scoreBetween } from '../simulation/relationships';
import { allTownStats } from '../simulation/townStats';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { seededRandom } from '../world/wildRoaming';
import { TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import {
  answerCoins, answerDebate, answerTown, CAMPAIGN_RULES, campaignObjective, campaignTowns, campaignVotes, CAPITAL, castFor, debated, debateMenu, debateQuestions, decide, decisionMenu, endDebate, endTownDebate, gangTeam,
  isDebateDue, isTownDebateScene, nextCampaignScene, outcomeOf, playedCampaignScene, rideMenu, rideTo, settle, skipEmptyTowns, solvedOf, townCast, townDebateMenu, townDebateScene, townQuestions, townsLeft, townToDebate, townToDecide, townVerdict, type CampaignContext,
} from './campaign';
import { DEBATE_OPENS, PROBLEMS, type AnswerKind, type ProblemId } from './campaignLines';
import { creatureAt, playHybrids } from './hybridBattle.testkit';
import { startRace } from './presidentRace';
import { withRival } from './rockBottom';
import { newStory, parseStory, type StoryState } from './storyState';

const me: MadeCharacter = { ...DEFAULT_PLAYER, name: 'Robin' };
const rival: MadeCharacter = { ...DEFAULT_PLAYER, name: 'Sid Vicious', gender: 'man' };
const PROBLEM_IDS = Object.keys(PROBLEMS) as ProblemId[];
let base: WorldState;
let known: string[];
beforeAll(() => {
  base = withPlayer(createWorldState(3));
  for (let i = 0; i < 12; i++) base = endDay(base).world;
  base = { ...base, people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], bank: base.people[PLAYER_ID].bank + 5000 } } };
  known = checkWorld(base);
});
const begin = (world = base) => startRace(world, withRival({ ...newStory(), chapter: 10 }, rival));
const at = (townId: string | null, near = true): CampaignContext => ({ townHere: townId, isNear: () => near });
const nerve = (world: WorldState, id: string, n: number): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], traits: { ...world.people[id].traits, nerve: n } } } });
/** Hears both sides in a town. */
function hear(world: WorldState, story: StoryState, townId: string) {
  let s = story;
  let w = world;
  for (let i = 0; i < 2; i++) {
    const scene = nextCampaignScene(w, s, me, at(townId))!;
    for (const l of scene.lines) expect(l.text).not.toMatch(/[{}]/);
    for (const id of scene.actorIds) expect(w.people[id]).toBeDefined();
    ({ world: w, story: s } = playedCampaignScene(w, s, scene));
  }
  return { world: w, story: parseStory(JSON.parse(JSON.stringify(s))) };
}
/** A story where this town has this problem, and the first town in the world that can. */
function withProblem(problem: ProblemId): { world: WorldState; story: StoryState; townId: string } {
  let world = base;
  let story = begin();
  let townId = campaignTowns(story).find((t) => castFor(world, t, problem));
  if (!townId && problem === 'homeless') {
    townId = campaignTowns(story)[0];
    const id = Object.keys(world.people).find((p) => p !== PLAYER_ID && world.people[p].townId === townId && world.people[p].role === 'worker')!;
    world = { ...world, people: { ...world.people, [id]: { ...world.people[id], homeless: true, homeId: null } } };
  }
  story = { ...story, choices: { ...story.choices, [`ch10-problem:${townId}`]: problem } };
  return { world, story, townId: townId! };
}

describe('the campaign trail', () => {
  it('goes to six towns, Crestview and Millwick among them, each with a problem biggest first', () => {
    const story = begin();
    const towns = campaignTowns(story);
    expect(towns).toHaveLength(CAMPAIGN_RULES.towns);
    expect(towns).toEqual(expect.arrayContaining(['crestview', 'millwick']));
    expect(towns).not.toContain(CAPITAL);
    const problems = towns.map((t) => townCast(base, story, t)!.problem);
    expect(new Set(problems).size).toBeGreaterThanOrEqual(4);
    for (const t of towns) {
      const { cast } = townCast(base, story, t)!;
      expect(cast.a).not.toBe(cast.b);
      expect(cast.first).not.toBe(cast.second);
      for (const id of [cast.first, cast.second]) expect(WORLD_BUILDINGS.find((b) => b.id === id)?.townId).toBe(t);
    }
    // The same again if it's asked twice, and an old save with the desk already done catches up.
    expect(startRace(base, story)).toBe(story);
    const menu = rideMenu(base, story, me)!;
    expect(menu.choices).toHaveLength(7);
    for (const text of [menu.line, menu.before!]) expect(text).not.toMatch(/[{}]/);
    expect(campaignObjective(base, story)!.targets).toHaveLength(6);
  });

  it('has nobody to fight on the way in, and takes nothing from the player while they’re busy elsewhere', () => {
    const story = begin();
    for (const town of campaignTowns(story)) {
      const { cast } = townCast(base, story, town)!;
      expect(nextCampaignScene(base, story, me, at(town))!.actorIds).toEqual([cast.a]);
      const after = settle(story, town, 'won');
      expect(townsLeft(after)).toHaveLength(5);
      expect(campaignTowns(after).filter((t) => outcomeOf(after, t))).toEqual([town]);
    }
    expect(nextCampaignScene(base, story, me, at(campaignTowns(story)[0], false))).toBeNull();
    expect(nextCampaignScene(base, story, me, at('redbury'))).toBeNull();
  });

  it('has local toughs for a gang: level 45, and beatable by a good team', () => {
    for (const id of CAMPAIGN_RULES.gangTeam) expect(getSpecies(id).id).toBe(id);
    const party = [creatureAt('abyssaur', 54), creatureAt('titanolith', 57), creatureAt('tempestrix', 62), creatureAt('volcanoth', 67), creatureAt('terragator', 35), creatureAt('hydroctopus', 35)];
    const random = seededRandom('heavies');
    for (const c of gangTeam()) expect(c.level).toBe(45);
    expect(Array.from({ length: 120 }, () => playHybrids(party, gangTeam(), random).won).filter(Boolean).length / 120).toBeGreaterThan(0.9);
  });
});

describe('a town’s problem', () => {
  it.each(PROBLEM_IDS)('%s: hears both sides, and every answer leads to the town’s debate with no money made or lost', (problem) => {
    const { world, story, townId } = withProblem(problem);
    const heard = hear(world, story, townId);
    expect(townCast(heard.world, heard.story, townId)!.problem).toBe(problem);
    expect(campaignObjective(heard.world, heard.story)!.text).toContain('decide');
    expect(townToDecide(heard.world, heard.story, at(townId))).toBe(townId);
    expect(townToDecide(heard.world, heard.story, at(townId, false))).toBeNull();
    const menu = decisionMenu(heard.world, heard.story, me, townId, true)!;
    expect(menu.choices).toHaveLength(PROBLEMS[problem].answers.length + 1);
    for (const text of [menu.line, ...menu.choices.map((c) => c.label)]) expect(text).not.toMatch(/[{}]/);
    if (problem === 'squeeze') expect(decisionMenu(heard.world, heard.story, me, townId, false)!.choices).toHaveLength(menu.choices.length - 1);
    const before = totalMoney(heard.world);
    for (const { kind } of PROBLEMS[problem].answers) {
      const done = decide(heard.world, heard.story, me, townId, kind, true)!;
      for (const text of [done.line, ...done.notices]) expect(text).not.toMatch(/[{}]/);
      expect(solvedOf(done.story, townId)).toBeDefined();
      expect(outcomeOf(done.story, townId)).toBeUndefined();
      expect(townToDecide(done.world, done.story, at(townId))).toBeNull();
      expect(townToDebate(done.world, done.story, at(townId))).toBe(townId);
      expect(campaignObjective(done.world, done.story)!.text).toContain('debate');
      expect(totalMoney(done.world)).toBe(before);
      expect(checkWorld(done.world).filter((p) => !known.includes(p))).toEqual([]);
      const paid = done.world.people[PLAYER_ID].bank - heard.world.people[PLAYER_ID].bank;
      const coins = answerCoins(heard.world, heard.story, townId, kind);
      if (kind === 'side') expect(paid).toBe(coins);
      else if (coins > 0) expect(paid).toBeLessThanOrEqual(0);
      expect(decide(done.world, done.story, me, townId, kind)).toBeNull();
    }
    const sided = decide(heard.world, heard.story, me, townId, 'side');
    if (sided) expect(solvedOf(sided.story, townId)).toBe('lost');
  });

  it('starts a real strike, and settles it', () => {
    const { world, story, townId } = withProblem('strike');
    const heard = hear(world, story, townId);
    const { cast } = townCast(heard.world, heard.story, townId)!;
    expect(world.markets[cast.marketId!].dispute).toBeUndefined();
    expect(heard.world.markets[cast.marketId!].dispute?.kind).toBe('strike');
    expect(decide(heard.world, heard.story, me, townId, 'pay')!.world.markets[cast.marketId!].terms?.outcome).toBe('gave-in');
    expect(decide(heard.world, heard.story, me, townId, 'side')!.world.markets[cast.marketId!].terms?.outcome).toBe('held-out');
  });

  it('is won by leaning on the timid and not on the bold, and their own words say which', () => {
    const { world, story, townId } = withProblem('strike');
    const { b } = townCast(world, story, townId)!.cast;
    for (const [n, outcome, clue] of [[0.2, 'won', PROBLEMS.strike.timid], [0.9, 'split', PROBLEMS.strike.bold]] as const) {
      const heard = hear(nerve(world, b, n), story, townId);
      const said = nextCampaignScene(nerve(world, b, n), { ...story, done: [...story.done, `ch10-opened:${townId}`] }, me, at(townId))!;
      expect(said.lines.at(-1)!.text).toBe(clue);
      const done = decide(heard.world, heard.story, me, townId, 'press')!;
      expect(solvedOf(done.story, townId)).toBe(outcome);
      expect(scoreBetween(done.world.relationships ?? {}, b, PLAYER_ID)).toBeLessThan(scoreBetween(heard.world.relationships ?? {}, b, PLAYER_ID));
    }
  });

  it('goes by what the player is known for, who the town likes, and who wins the fight', () => {
    const go = (problem: ProblemId, kind: AnswerKind, change: (w: WorldState, a: string, b: string) => WorldState = (w) => w, won = false) => {
      const { world, story, townId } = withProblem(problem);
      const heard = hear(world, story, townId);
      const { a, b } = townCast(heard.world, heard.story, townId)!.cast;
      return solvedOf(decide(change(heard.world, a, b), heard.story, me, townId, kind, won)!.story, townId);
    };
    const known = (n: number) => (w: WorldState) => ({ ...w, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], notoriety: n } } });
    expect(go('smear', 'honest', known(5))).toBe('won');
    expect(go('smear', 'honest', known(80))).toBe('lost');
    const loved = (w: WorldState, _a: string, b: string) => ({ ...w, relationships: Object.fromEntries(Object.keys(w.people).filter((p) => p !== b).slice(0, 40).map((p) => [[p, b].sort().join('|'), 20])) });
    expect(go('feud', 'judge-b', loved)).toBe('won');
    expect(go('feud', 'judge-a', loved)).toBe('lost');
    expect(go('squeeze', 'fight', undefined, true)).toBe('won');
    expect(go('squeeze', 'fight', undefined, false)).toBe('lost');
    expect(go('squeeze', 'buy-off')).toBe('split');
  });

  it('never gets stuck: somebody else steps in for the dead, and a town with nobody is passed over', () => {
    const story = begin();
    const town = campaignTowns(story)[1];
    const { cast } = townCast(base, story, town)!;
    const opened = playedCampaignScene(base, story, nextCampaignScene(base, story, me, at(town))!);
    const { [cast.b]: _gone, ...left } = opened.world.people;
    const found = townCast({ ...opened.world, people: left }, opened.story, town);
    expect(found).not.toBeNull();
    expect(found!.cast.b).not.toBe(cast.b);
    const people = Object.fromEntries(Object.entries(base.people).filter(([, p]) => p.townId !== town));
    const skipped = skipEmptyTowns({ ...base, people }, story);
    expect(outcomeOf(skipped, town)).toBe('split');
    expect(skipEmptyTowns(base, story)).toBe(story);
  });
});

describe('a town’s debate', () => {
  /** A town whose problem is dealt with. */
  const readyIn = (townId: string, solved: 'won' | 'split' | 'lost' = 'won') => {
    const heard = hear(base, begin(), townId);
    return { world: heard.world, story: { ...heard.story, choices: { ...heard.story.choices, [`ch10-solved:${townId}`]: solved } } as StoryState };
  };
  const play = (world: WorldState, story: StoryState, townId: string, wanted: number) => {
    let right = 0;
    for (let i = 0; i < 3; i++) {
      const menu = townDebateMenu(world, story, townId, i, right, 'Hm.');
      expect(menu.choices).toHaveLength(3);
      expect(menu.speaker).not.toBe('');
      const { right: r } = townQuestions(world, story, townId)[i];
      const heard = answerTown(world, story, me, townId, i, right, i < wanted ? r : (r + 1) % 3);
      for (const text of [menu.line, heard.said]) expect(text).not.toMatch(/[{}]/);
      right = heard.right;
    }
    return right;
  };

  it('has the rival turn up in every town, once its problem is dealt with', () => {
    const openings = campaignTowns(begin()).map((townId) => {
      const { world, story } = readyIn(townId);
      expect(townDebateScene(base, begin(), me, townId)).toBeNull();
      const scene = townDebateScene(world, parseStory(JSON.parse(JSON.stringify(story))), me, townId)!;
      expect(isTownDebateScene(scene)).toBe(true);
      expect(scene.actorIds).toContain('rival');
      for (const l of scene.lines) expect(l.text).not.toMatch(/[{}]/);
      expect(townToDebate(world, story, at(townId, false))).toBeNull();
      expect(playedCampaignScene(world, story, scene)).toEqual({ world, story });
      return scene.lines[0].text;
    });
    expect(new Set(openings).size).toBe(6);
  });

  it('asks three local questions, every answer on the town’s own part of the statistics screen', () => {
    const story = begin();
    const asks: string[] = [];
    for (let day = base.day; day < base.day + 20; day++) {
      const world = { ...base, day };
      for (const townId of campaignTowns(story)) {
        const questions = townQuestions(world, story, townId);
        expect(questions).toEqual(townQuestions(world, story, townId));
        expect(questions).toHaveLength(3);
        const shown = townStatsPanel(world, Object.values(allTownStats(world)), { id: townId, name: TOWNS[townId].name }).sections[0];
        expect(shown.title).toContain(TOWNS[townId].name);
        for (const { ask, options, right } of questions) {
          expect(new Set(options).size).toBe(3);
          expect(ask).not.toMatch(/[{}]/);
          if (day === base.day) asks.push(ask.replaceAll(TOWNS[townId].name, ''));
          if (/^\d/.test(options[right])) expect(shown.lines.some((l) => l.includes(`: ${options[right]}`))).toBe(true);
          else if (!/^(Fewer|More) /.test(options[right])) expect(options.filter((o) => shown.lines.some((l) => l.startsWith(`${o}: `)))).toEqual([options[right]]);
        }
      }
    }
    // Eighteen questions, and hardly any the same.
    expect(new Set(asks).size).toBeGreaterThanOrEqual(15);
  });

  it('decides the town together with how its problem went', () => {
    const table = (['won', 'split', 'lost'] as const).map((solved) => [0, 1, 2, 3].map((right) => townVerdict(solved, right)));
    expect(table).toEqual([
      ['split', 'won', 'won', 'won'],
      ['lost', 'split', 'won', 'won'],
      ['lost', 'lost', 'split', 'won'],
    ]);
  });

  it('leaves the crowd liking the player more, or less, and never moves a coin', () => {
    const townId = campaignTowns(begin())[0];
    for (const [solved, wanted] of [['won', 3], ['split', 1], ['lost', 0], ['split', 2]] as const) {
      const { world, story } = readyIn(townId, solved);
      const right = play(world, story, townId, wanted);
      expect(right).toBe(wanted);
      const over = endTownDebate(world, story, me, townId, right)!;
      for (const text of [over.line, ...over.notices]) expect(text).not.toMatch(/[{}]/);
      expect(outcomeOf(over.story, townId)).toBe(townVerdict(solved, wanted));
      const change = Object.keys(world.people).map((id) => scoreBetween(over.world.relationships ?? {}, id, PLAYER_ID) - scoreBetween(world.relationships ?? {}, id, PLAYER_ID)).filter((n) => n !== 0);
      expect(change).toHaveLength(CAMPAIGN_RULES.crowd);
      expect(change.every((n) => (wanted >= 2 ? n > 0 : n < 0))).toBe(true);
      expect(totalMoney(over.world)).toBe(totalMoney(world));
      expect(checkWorld(over.world).filter((p) => !known.includes(p))).toEqual([]);
      expect(endTownDebate(over.world, over.story, me, townId, right)).toBeNull();
    }
  });
});

describe('the Great Debate', () => {
  const ready = () => campaignTowns(begin()).reduce((s, t) => settle(s, t, 'won'), begin());

  it('is held once every town is decided, outside the Presidential building', () => {
    const story = ready();
    expect(isDebateDue(story)).toBe(true);
    const scene = nextCampaignScene(base, story, me, at(CAPITAL))!;
    expect(scene.lines).toHaveLength(DEBATE_OPENS.length);
    expect(rideMenu(base, story, me)!.choices[0].id).toBe(`camp:ride:${CAPITAL}`);
    expect(rideTo(base, story, CAPITAL)).toBe(scene.buildingId);
  });

  it('asks five questions about the whole county, every answer on the statistics screen', () => {
    for (let day = base.day; day < base.day + 40; day++) {
      const world = { ...base, day };
      const questions = debateQuestions(world);
      expect(questions).toEqual(debateQuestions(world));
      expect(questions).toHaveLength(5);
      expect(new Set(questions.map((q) => q.ask)).size).toBe(5);
      const shown = townStatsPanel(world, Object.values(allTownStats(world))).sections.flatMap((s) => s.lines);
      const count = (name: string) => Number(shown.find((l) => l.startsWith(`${name === 'Homeless people' ? 'Homeless' : name}: `))?.split(': ')[1]);
      for (const { ask, options, right } of questions) {
        expect(new Set(options).size).toBe(3);
        for (const town of Object.values(TOWNS)) expect(ask).not.toContain(town.name);
        if (/^\d/.test(options[right])) expect(shown.some((l) => l.includes(`: ${options[right]}`))).toBe(true);
        else for (const o of options) if (o !== options[right]) expect(count(options[right])).toBeGreaterThan(count(o));
      }
    }
  });

  it('gives the capital to the player for three right, and to the rival for two', () => {
    const story = ready();
    for (const wanted of [0, 1, 2, 3, 4, 5]) {
      let right = 0;
      for (let i = 0; i < 5; i++) {
        const { right: r } = debateQuestions(base)[i];
        expect(debateMenu(base, i, right, 'Hm.').choices).toHaveLength(3);
        const heard = answerDebate(base, story, me, i, right, i < wanted ? r : (r + 1) % 3);
        expect(heard.said).not.toMatch(/[{}]/);
        right = heard.right;
      }
      const over = endDebate(base, story, me, right);
      expect(over.line).not.toMatch(/[{}]/);
      expect(debated(over.story)).toBe(wanted);
      expect(isDebateDue(over.story)).toBe(false);
      expect(campaignObjective(base, over.story)).toBeNull();
      const told = campaignVotes(base, over.story, {});
      const capital = Object.keys(told).filter((id) => base.people[id].townId === CAPITAL).map((id) => told[id]);
      expect(capital.length).toBeGreaterThan(0);
      expect(capital.every((id) => (id === PLAYER_ID) === wanted >= 3)).toBe(true);
    }
  });

  it('still counts a debate won or lost in a save from before it had five questions', () => {
    const old = (right: number): StoryState => ({ ...ready(), choices: { ...ready().choices, 'ch10-debate': String(right) } });
    expect([0, 1, 2, 3].map((n) => debated(old(n))! >= CAMPAIGN_RULES.debateToWin)).toEqual([false, false, true, true]);
    expect(isDebateDue(old(2))).toBe(false);
  });
});
