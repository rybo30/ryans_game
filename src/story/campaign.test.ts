import { beforeAll, describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { DEFAULT_PLAYER, type MadeCharacter } from '../player/character';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { scoreBetween } from '../simulation/relationships';
import { townStats } from '../simulation/townStats';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { seededRandom } from '../world/wildRoaming';
import { TOWNS, WORLD_BUILDINGS } from '../world/worldMap';
import {
  answerCoins, answerDebate, CAMPAIGN_RULES, campaignObjective, campaignTowns, campaignVotes, CAPITAL, castFor, debated, debateMenu, debateQuestions, decide, decisionMenu, endDebate, foughtHeavies, gangTeam, heaviesTeam, heaviesWait,
  isDebateDue, isHeaviesScene, nextCampaignScene, outcomeOf, playedCampaignScene, rideMenu, rideTo, rivalNext, settle, skipEmptyTowns, townCast, townsLeft, townToDecide, type CampaignContext,
} from './campaign';
import { DEBATE_OPENS, HEAVIES, PROBLEMS, type AnswerKind, type ProblemId } from './campaignLines';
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
/** Hears both sides in a town, heavies already seen off. */
function hear(world: WorldState, story: StoryState, townId: string) {
  let s = heaviesWait(story, townId) ? foughtHeavies(world, story, townId, true) : story;
  let w = world;
  for (let i = 0; i < 2; i++) {
    const scene = nextCampaignScene(w, s, me, at(townId), false)!;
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
  it('goes to six towns, Crestview and Millwick among them, each with a problem and the biggest first for the rival', () => {
    const story = begin();
    const towns = campaignTowns(story);
    expect(towns).toHaveLength(CAMPAIGN_RULES.towns);
    expect(towns).toEqual(expect.arrayContaining(['crestview', 'millwick']));
    expect(towns).not.toContain(CAPITAL);
    expect(rivalNext(story)).toBe(towns[0]);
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
    expect(menu.choices.filter((c) => c.label.includes('on the way'))).toHaveLength(1);
    expect(campaignObjective(base, story)!.targets).toHaveLength(6);
  });

  it('gives the rival the next town each time, unless the player goes there first', () => {
    const story = begin();
    const [first, second, third] = campaignTowns(story);
    const elsewhere = settle(base, story, second, 'won');
    expect(elsewhere.taken).toBe(first);
    expect(outcomeOf(elsewhere.story, first)).toBe('taken');
    expect(rivalNext(elsewhere.story)).toBe(third);
    const there = settle(base, story, first, 'won');
    expect(there.taken).toBeNull();
    expect(townsLeft(there.story)).toHaveLength(5);
    // Always one step ahead of them: all six. Never: half.
    let ahead = story;
    while (rivalNext(ahead)) ahead = settle(base, ahead, rivalNext(ahead)!, 'won').story;
    expect(campaignTowns(ahead).every((t) => outcomeOf(ahead, t) === 'won')).toBe(true);
    expect(isDebateDue(ahead)).toBe(true);
    let behind = story;
    while (townsLeft(behind).length > 0) behind = settle(base, behind, townsLeft(behind).find((t) => t !== rivalNext(behind)) ?? townsLeft(behind)[0], 'won').story;
    expect(campaignTowns(behind).filter((t) => outcomeOf(behind, t) === 'won')).toHaveLength(3);
  });

  it('puts heavies in the way where the rival is heading: beat them, or lose the town', () => {
    const story = begin();
    const town = rivalNext(story)!;
    const scene = nextCampaignScene(base, story, me, at(town), false)!;
    expect(isHeaviesScene(scene)).toBe(true);
    expect(scene.actorIds).toEqual(HEAVIES.map((h) => h.id));
    for (const l of scene.lines) expect(l.text).not.toMatch(/[{}]/);
    expect(nextCampaignScene(base, story, me, at(town), true)).toBeNull();
    expect(isHeaviesScene(nextCampaignScene(base, foughtHeavies(base, story, town, true), me, at(town), false)!)).toBe(false);
    const lost = foughtHeavies(base, story, town, false);
    expect(outcomeOf(lost, town)).toBe('lost');
    expect(rivalNext(lost)).not.toBe(town);
    expect(nextCampaignScene(base, story, me, at(town, false), false)).toBeNull();
    expect(nextCampaignScene(base, story, me, at('redbury'), false)).toBeNull();
  });

  it('has heavies a good team usually beats, getting tougher, and that one Legendary never does', () => {
    for (const id of [...CAMPAIGN_RULES.heavyTeam, ...CAMPAIGN_RULES.gangTeam]) expect(getSpecies(id).id).toBe(id);
    const legends = [creatureAt('abyssaur', 54), creatureAt('titanolith', 57), creatureAt('tempestrix', 62), creatureAt('volcanoth', 67)];
    const plain = ['terragator', 'hydroctopus', 'pterohawk', 'pyrowasp', 'ashlynx', 'mastowolf'].map((id) => creatureAt(id, 35));
    const random = seededRandom('heavies');
    const rate = (mine: typeof legends, foes: typeof legends) => Array.from({ length: 120 }, () => playHybrids(mine, foes, random).won).filter(Boolean).length / 120;
    const party = [...legends, creatureAt('terragator', 35), creatureAt('hydroctopus', 35)];
    const early = begin();
    const late: StoryState = { ...early, done: [...early.done, ...['a', 'b', 'c', 'd', 'e'].map((t) => `ch10-cleared:${t}`)] };
    const [first, last, alone, gang, modest] = [rate(party, heaviesTeam(early, party)), rate(party, heaviesTeam(late, party)), rate([legends[3]], heaviesTeam(early, party)), rate(party, gangTeam(party)), rate(plain, heaviesTeam(early, plain))];
    expect(modest).toBeGreaterThan(0.75);
    expect(rate(plain, heaviesTeam(late, plain))).toBeLessThan(0.9);
    expect(first).toBeGreaterThan(0.85);
    expect(last).toBeGreaterThan(0.6);
    expect(last).toBeLessThan(0.97);
    expect(alone).toBeLessThan(0.3);
    expect(gang).toBeGreaterThan(0.85);
  });
});

describe('a town’s problem', () => {
  it.each(PROBLEM_IDS)('%s: hears both sides, and every answer settles the town with no money made or lost', (problem) => {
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
      expect(outcomeOf(done.story, townId)).toBeDefined();
      expect(totalMoney(done.world)).toBe(before);
      expect(checkWorld(done.world).filter((p) => !known.includes(p))).toEqual([]);
      const paid = done.world.people[PLAYER_ID].bank - heard.world.people[PLAYER_ID].bank;
      const coins = answerCoins(heard.world, heard.story, townId, kind);
      if (kind === 'side') expect(paid).toBe(coins);
      else if (coins > 0) expect(paid).toBeLessThanOrEqual(0);
      expect(decide(done.world, done.story, me, townId, kind)).toBeNull();
    }
    expect(outcomeOf(decide(heard.world, heard.story, me, townId, 'side')?.story ?? settle(world, story, townId, 'lost').story, townId)).toBe('lost');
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
      const said = nextCampaignScene(nerve(world, b, n), { ...story, done: [...story.done, `ch10-opened:${townId}`] }, me, at(townId), true)!;
      expect(said.lines.at(-1)!.text).toBe(clue);
      const done = decide(heard.world, heard.story, me, townId, 'press')!;
      expect(outcomeOf(done.story, townId)).toBe(outcome);
      expect(scoreBetween(done.world.relationships ?? {}, b, PLAYER_ID)).toBeLessThan(scoreBetween(heard.world.relationships ?? {}, b, PLAYER_ID));
    }
  });

  it('goes by what the player is known for, who the town likes, and who wins the fight', () => {
    const go = (problem: ProblemId, kind: AnswerKind, change: (w: WorldState, a: string, b: string) => WorldState = (w) => w, won = false) => {
      const { world, story, townId } = withProblem(problem);
      const heard = hear(world, story, townId);
      const { a, b } = townCast(heard.world, heard.story, townId)!.cast;
      return outcomeOf(decide(change(heard.world, a, b), heard.story, me, townId, kind, won)!.story, townId);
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
    const opened = playedCampaignScene(base, story, nextCampaignScene(base, story, me, at(town), false)!);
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

describe('the debate', () => {
  const ready = () => campaignTowns(begin()).reduce((s, t) => (outcomeOf(s, t) ? s : settle(base, s, t, 'won').story), begin());

  it('is held once every town is decided, outside the Presidential building', () => {
    const story = ready();
    expect(isDebateDue(story)).toBe(true);
    const scene = nextCampaignScene(base, story, me, at(CAPITAL), false)!;
    expect(scene.lines).toHaveLength(DEBATE_OPENS.length);
    expect(rideMenu(base, story, me)!.choices[0].id).toBe(`camp:ride:${CAPITAL}`);
    expect(rideTo(base, story, CAPITAL)).toBe(scene.buildingId);
  });

  it('asks three questions with one right answer each, all on the town screen', () => {
    const story = ready();
    for (let day = base.day; day < base.day + 40; day++) {
      const world = { ...base, day };
      const questions = debateQuestions(world, story);
      expect(questions).toEqual(debateQuestions(world, story));
      expect(questions).toHaveLength(3);
      for (const { ask, options, right } of questions) {
        expect(new Set(options).size).toBe(3);
        expect(right).toBeGreaterThanOrEqual(0);
        const town = Object.values(TOWNS).find((t) => ask.includes(` ${t.name}?`));
        if (ask.startsWith('How many people')) expect(options[right]).toBe(String(townStats(world, town!.id).population));
        if (ask.startsWith('How many businesses')) expect(options[right]).toBe(String(townStats(world, town!.id).businesses));
      }
    }
  });

  it('gives the capital to the player for two right, and to the rival for one', () => {
    const story = ready();
    for (const wanted of [0, 1, 2, 3]) {
      let right = 0;
      for (let i = 0; i < 3; i++) {
        const { right: r } = debateQuestions(base, story)[i];
        expect(debateMenu(base, story, i, right, 'Hm.').choices).toHaveLength(3);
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
      expect(capital.every((id) => (id === PLAYER_ID) === wanted >= 2)).toBe(true);
    }
  });
});
