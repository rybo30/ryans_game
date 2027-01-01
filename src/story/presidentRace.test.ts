import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAYER, type MadeCharacter } from '../player/character';
import { savingsOf } from '../simulation/bankSimulation';
import { totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { changePair, type Relationships } from '../simulation/relationships';
import { createWorldState, type WorldState } from '../simulation/world';
import { campaignTowns } from './campaign';
import {
  backerMenu, backers, boughtFor, buyRaceAds, playerAds, raceAdvertsMenu, rivalAds, chapter10Objective, deskMenu, holdElection, isRaceOn, isStoryOver, letGo, nextChapter10Scene, offerBacker, offersOver, playedChapter10Scene, raceChoiceId, readRaceChoice,
  rivalBid, rivalLimit, startRace, voteMenu, wonElection,
} from './presidentRace';
import { RIVAL_ID, rivalOf, withRival } from './rockBottom';
import { newStory, type StoryState } from './storyState';
import { SIDE_KEY } from './townHallChoice';

const me: MadeCharacter = { ...DEFAULT_PLAYER, name: 'Robin' };
const rival: MadeCharacter = { ...DEFAULT_PLAYER, name: 'Sid Vicious', gender: 'man' };
const worldWith = (bank: number, seed = 3): WorldState => {
  const world = withPlayer(createWorldState(seed));
  return { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank } } };
};
const storyFor = (side: 'gang' | 'politicians'): StoryState => withRival({ ...newStory(), chapter: 10, choices: { [SIDE_KEY]: side } }, rival);
/** Bids the biggest offer until a backer is won. */
function buy(world: WorldState, story: StoryState, id: string) {
  for (let i = 0; i < 20; i++) {
    const backer = backers(world, story).find((b) => b.id === id)!;
    const done = offerBacker(world, story, me, id, offersOver(story, backer).at(-1)!);
    ({ world, story } = done);
    if (done.result === 'won') return { world, story };
    expect(done.result).toBe('outbid');
  }
  throw new Error(`never won ${id}`);
}

/** The story with the campaign over: this many of the six towns won and the rest the rival's, and this many right in the debate. */
const campaigned = (story: StoryState, towns: number, right: number): StoryState => ({
  ...story,
  choices: { ...story.choices, ...Object.fromEntries(campaignTowns(story).map((t, i) => [`ch10-town:${t}`, i < towns ? 'won' : 'taken'])), 'ch10-great-debate': String(right) },
});

describe('the bidding war', () => {
  it('has the Weir Wolves, the Squeeze, and Claw & Order or the rescued politicians', () => {
    const names = (side: 'gang' | 'politicians') => backers(worldWith(1000), storyFor(side)).filter((b) => !b.gangId).map((b) => b.id);
    expect(names('gang')).toEqual(['wolves', 'claw', 'squeeze']);
    expect(names('politicians')).toEqual(['wolves', 'politicians', 'squeeze']);
    expect(backers(worldWith(1000), storyFor('gang')).some((b) => b.gangId)).toBe(true);
  });

  it('has the Squeeze charge by what became of Granny Poppy, and say so', () => {
    const world = worldWith(100_000);
    const priced = (fate?: 'spared' | 'finished') => {
      const story = storyFor('gang');
      const told = fate ? { ...story, choices: { ...story.choices, 'ch6-granny': fate } } : story;
      return { times: backers(world, told).find((b) => b.id === 'squeeze')!.priceTimes, menu: JSON.stringify(deskMenu(world, told)), pitch: JSON.stringify(backerMenu(world, told, 'squeeze')) };
    };
    expect([priced('spared').times, priced().times, priced('finished').times]).toEqual([1, 2, 4]);
    expect(priced('finished').menu).toContain('you pay 4 times over');
    expect(priced().menu).toContain('you pay double');
    expect(priced('spared').menu).not.toContain('you pay');
    expect(new Set([priced('spared').pitch, priced().pitch, priced('finished').pitch]).size).toBe(3);
  });

  it('has the rival raise until their limit, then give up; the player pays only when they win, the Squeeze double', () => {
    let world = worldWith(2000);
    let story = startRace(world, storyFor('gang'));
    const before = totalMoney(world);
    const wealth = savingsOf(world, PLAYER_ID);
    const wolves = backers(world, story)[0];
    const first = offerBacker(world, story, me, 'wolves', offersOver(story, wolves)[0]);
    expect(first.result).toBe('outbid');
    expect(savingsOf(first.world, PLAYER_ID)).toBe(wealth);
    expect(rivalBid(first.story, wolves)).toBeGreaterThan(rivalBid(story, wolves));
    const beaten = offerBacker(world, story, me, 'squeeze', rivalLimit(story, backers(world, story)[2]) + 1);
    expect(beaten.result).toBe('won');
    expect(wealth - savingsOf(beaten.world, PLAYER_ID)).toBe(2 * (rivalLimit(story, backers(world, story)[2]) + 1));
    for (const { id } of backers(world, story)) ({ world, story } = buy(world, story, id));
    expect(backers(world, story).every((b) => boughtFor(story, b.id)?.byPlayer)).toBe(true);
    expect(totalMoney(world)).toBe(before);
    expect(savingsOf(world, PLAYER_ID)).toBeGreaterThan(0);
  });

  it('refuses what the player can’t cover, and what is already gone', () => {
    const world = worldWith(5);
    const story = startRace(world, storyFor('gang'));
    expect(offerBacker(world, story, me, 'wolves', 500).result).toBe('too-poor');
    const gone = letGo(world, story, me, 'wolves').story;
    expect(offerBacker(worldWith(5000), gone, me, 'wolves', 500).result).toBe('gone');
    expect(deskMenu(world, gone).choices.some((c) => c.label.includes('Weir Wolves'))).toBe(false);
  });

  it('reads back every choice on the desk', () => {
    const world = worldWith(1000);
    const story = startRace(world, storyFor('gang'));
    const all = [...deskMenu(world, story).choices, ...raceAdvertsMenu(world, story, me).choices, ...backers(world, story).flatMap((b) => backerMenu(world, story, b.id).choices), ...voteMenu(world, story, [{ id: 'crestview', name: 'Crestview' }]).choices];
    for (const c of all) expect(raceChoiceId(readRaceChoice(c.id)!)).toBe(c.id);
    expect(chapter10Objective(world, story)?.text).toContain('win over the towns');
    expect(voteMenu(world, story, [{ id: 'crestview', name: 'Crestview' }]).line).toContain('6 towns nobody has won yet');
    expect(chapter10Objective(world, campaigned(story, 6, 5))?.text).toContain('0 of');
  });
});

describe('election night', () => {
  /** Out of 10 elections, how many the player wins. */
  const wins = (bought: readonly string[], friends = 0, enemies = 0, adverts = 0, towns = 3, right = 3) => {
    let won = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let world = worldWith(5000, seed);
      const others = Object.keys(world.people).filter((id) => id !== PLAYER_ID);
      let feelings: Relationships = {};
      others.slice(0, friends).forEach((id) => (feelings = changePair(feelings, id, PLAYER_ID, 30)));
      others.slice(friends, friends + enemies).forEach((id) => (feelings = changePair(feelings, id, PLAYER_ID, -30)));
      world = { ...world, relationships: feelings };
      let story = campaigned(startRace(world, storyFor('gang')), towns, right);
      for (const id of bought) ({ world, story } = buy(world, story, id));
      if (adverts > 0) ({ world, story } = buyRaceAds(world, story, me, adverts));
      if (wonElection(holdElection(world, story).story)) won++;
    }
    return won;
  };

  it('takes a campaign and some backers: money can’t do it alone, and a perfect campaign nearly can', () => {
    const all = ['wolves', 'claw', 'squeeze'];
    // Half the towns and the debate: neck and neck, for the backers to settle.
    expect(wins([])).toBeLessThanOrEqual(4);
    expect(wins(['wolves', 'claw'])).toBeGreaterThanOrEqual(9);
    expect(wins(all)).toBe(10);
    // Every backer and no campaign.
    expect(wins(all, 0, 0, 0, 0, 0)).toBeLessThanOrEqual(1);
    // Every town and the debate, and not a coin in bribes; and all that thrown away on the debate.
    expect(wins([], 0, 0, 0, 6, 5)).toBeGreaterThanOrEqual(9);
    expect(wins([], 0, 0, 0, 6, 0)).toBeLessThanOrEqual(1);
  });

  it('can be swung by adverts, which the rival answers and which are paid for on the spot', () => {
    const world = worldWith(3000);
    const story = startRace(world, storyFor('gang'));
    const ran = buyRaceAds(world, story, me, 1000);
    expect(savingsOf(ran.world, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - 1000);
    expect(totalMoney(ran.world)).toBe(totalMoney(world));
    expect(playerAds(ran.story)).toBe(1000);
    expect(rivalAds(ran.story)).toBe(300);
    expect(ran.line).not.toMatch(/[{}]/);
    expect(buyRaceAds(world, story, me, 9000).story).toBe(story);
    expect(wins([], 0, 0, 2500)).toBeGreaterThan(wins([]));
  });

  it('can be won on friends, and lost on enemies, whatever was bought', () => {
    expect(wins([], 700)).toBe(10);
    expect(wins(['wolves', 'claw', 'squeeze'], 0, 700)).toBeLessThanOrEqual(1);
  });

  it('counts everyone, elects a President, and puts the rival in the world for good, broke and in Tin Street', () => {
    const world = worldWith(2000);
    const story = startRace(world, storyFor('politicians'));
    const night = holdElection(world, story);
    expect(night.result.electors).toBe(Object.keys(world.people).length + 1);
    expect(night.world.president?.id).toBe(night.result.winner);
    expect(night.world.people[RIVAL_ID]).toMatchObject({ name: 'Sid Vicious', bank: 0, homeless: true, townId: 'tin-street', look: rivalOf(night.story)?.look });
    expect(night.world.people[PLAYER_ID]).toEqual(world.people[PLAYER_ID]);
    expect(totalMoney(night.world)).toBe(totalMoney(world));
    expect(isRaceOn(night.story)).toBe(false);
    const scene = nextChapter10Scene(night.story, me)!;
    expect(scene.lines.map((l) => l.text).join(' ')).not.toMatch(/[{}]/);
    const over = playedChapter10Scene(night.story);
    expect(isStoryOver(over)).toBe(true);
    expect(nextChapter10Scene(over, me)).toBeNull();
  });
});
