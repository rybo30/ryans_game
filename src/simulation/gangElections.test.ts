/** Elections, threats and coups inside a gang (gangElections.ts), for NPCs and the player. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createCreature } from '../creatures/creature';
import { getSpecies } from '../creatures/creatures';
import { coupMenu, gangMenu, leanMenu, readOrdersChoice } from '../npc/gangPage';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';
import { savingsOf } from './bankSimulation';
import { NO_ORDERS } from './gangBoss';
import { coupSides, coupSucceeds, gangCandidates, GANG_POLITICS_RULES, holdGangVote, nextGangVote, plotterTonight, politicsRoll, type GangScene } from './gangElections';
import { coupFoes, coupTown, endCoup, leanable, leanOn, standInGang } from './playerGang';
import { LEADER_RULES } from './gangLeaders';
import { checkMoney, checkWorld, totalMoney } from './healthChecks';
import { isPlayer, PLAYER_ID, type PersonState } from './people';
import { withPlayer } from './playerActions';
import { changePair, scoreBetween } from './relationships';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from './world';

const CREW = 'tin-street-crew';
const named = (id: string) => (id === PLAYER_ID ? 'you' : id);
const PLAIN = { ambition: 0.4, ruthlessness: 0.4, nerve: 0.4 };
let base: WorldState;
/** The three NPCs of the crew: the first is the boss. */
let boss: string, second: string, third: string;

beforeAll(() => {
  const world = withPlayer(createWorldState(3));
  [boss, second, third] = [...world.gangs[CREW].memberIds].sort();
  const people = { ...world.people };
  for (const id of [boss, second, third]) people[id] = { ...people[id], traits: PLAIN, creatures: [], bank: 100 };
  people[PLAYER_ID] = { ...people[PLAYER_ID], role: 'gang-member', bank: 80 };
  const crew = world.gangs[CREW];
  base = { ...world, people, gangs: { ...world.gangs, [CREW]: { ...crew, leaderId: boss, leaderMood: 0, orders: NO_ORDERS, memberIds: [...crew.memberIds, PLAYER_ID], lastProvided: { ...crew.lastProvided, [PLAYER_ID]: world.day } } } };
});

const withPerson = (world: WorldState, id: string, change: Partial<PersonState>): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], ...change } } });
const withCrew = (world: WorldState, change: object): WorldState => ({ ...world, gangs: { ...world.gangs, [CREW]: { ...world.gangs[CREW], ...change } } });
const scene = (world: WorldState): GangScene => ({ gang: world.gangs[CREW], people: world.people, markets: world.markets, relationships: world.relationships ?? {} });
const loving = (world: WorldState, a: string, b: string, delta: number): WorldState => ({ ...world, relationships: changePair(world.relationships ?? {}, a, b, delta) });
const winsOf = (world: WorldState, id: string, times = 200) => Array.from({ length: times }, (_, i) => holdGangVote(scene(world), politicsRoll(CREW, i)).winner).filter((w) => w === id).length;
/** Ends the day on a day the crew votes, without the crew having gone a day without work. */
const onVoteDay = (world: WorldState): WorldState => {
  const day = nextGangVote(CREW, 100);
  return withCrew({ ...world, day }, { lastProvided: Object.fromEntries(world.gangs[CREW].memberIds.map((id) => [id, day])) });
};

describe("a gang's vote", () => {
  it('comes every 50 days, on a day of its own', () => {
    const first = nextGangVote(CREW, 1);
    expect(first).toBeGreaterThanOrEqual(GANG_POLITICS_RULES.voteEveryDays);
    expect(nextGangVote(CREW, first)).toBe(first);
    expect(nextGangVote(CREW, first + 1)).toBe(first + GANG_POLITICS_RULES.voteEveryDays);
  });

  it('has the boss, ambitious members, and the player only if they stand', () => {
    expect(gangCandidates(scene(base))).toEqual([boss]);
    const ambitious = withPerson(base, second, { traits: { ...PLAIN, ambition: 0.9 } });
    expect(gangCandidates(scene(ambitious))).toEqual([boss, second]);
    expect(gangCandidates(scene(standInGang(ambitious, true)))).toEqual([boss, second, PLAYER_ID]);
    expect(standInGang(withCrew(base, { leaderId: PLAYER_ID }), true).gangs[CREW].campaign).toBeUndefined();
  });

  it('is held at once when there is no boss, and never elects a player who did not stand', () => {
    const rich = withPerson(withCrew(base, { leaderId: null }), PLAYER_ID, { bank: 5000 });
    expect(gangCandidates(scene(rich))).not.toContain(PLAYER_ID);
    expect(gangCandidates(scene(standInGang(rich, true)))).toContain(PLAYER_ID);
    const ended = endDay(withCrew(rich, { lastProvided: Object.fromEntries(rich.gangs[CREW].memberIds.map((id) => [id, rich.day])) }));
    expect([boss, second, third]).toContain(ended.world.gangs[CREW].leaderId);
  });

  it('forgets the campaign of a player thrown out for idling', () => {
    const world = withCrew({ ...standInGang(base, true), day: 120 }, { lastProvided: { [boss]: 120, [second]: 120, [third]: 120, [PLAYER_ID]: 1 } });
    const crew = endDay(world).world.gangs[CREW];
    expect(crew.memberIds).not.toContain(PLAYER_ID);
    expect(crew.campaign).toBeUndefined();
  });

  it('goes by strength, love, and how the boss has done', () => {
    const standing = standInGang(base, true);
    const usual = winsOf(standing, PLAYER_ID);
    const loved = [second, third].reduce((w, id) => loving(w, id, PLAYER_ID, 100), standing);
    expect(winsOf(loved, PLAYER_ID)).toBeGreaterThan(usual);
    expect(winsOf(withCrew(standing, { leaderMood: -LEADER_RULES.moodLimit, orders: { ...NO_ORDERS, skim: 'greedy' } }), PLAYER_ID)).toBeGreaterThan(usual);
    expect(winsOf(withCrew(standing, { leaderMood: LEADER_RULES.moodLimit }), PLAYER_ID)).toBeLessThan(usual);
  });

  it("is bent by a ruthless candidate's threats, which aren't forgotten", () => {
    const feared = withPerson(withPerson(withPerson(base, second, { traits: { ambition: 0.9, ruthlessness: 0.95, nerve: 0.9 } }), third, { traits: { ...PLAIN, nerve: 0.1 } }), boss, { traits: { ...PLAIN, ambition: 0.9 } });
    const vote = holdGangVote(scene(feared), politicsRoll(CREW, 1));
    expect(vote.leaned).toEqual([{ byId: second, id: third }]);
    expect(vote.winner).toBe(second);
    const world = onVoteDay(feared);
    const ended = endDay(world);
    const event = ended.events.find((e) => e.type === 'gang-vote' && e.gangId === CREW)!;
    expect(event).toMatchObject({ ownerId: second, previousId: boss });
    expect(ended.world.gangs[CREW].leaderId).toBe(second);
    expect(scoreBetween(ended.world.relationships ?? {}, second, third)).toBeLessThan(0);
    expect(describeWorldEvent(event, named)).toContain('stared at');
    expect(checkWorld(ended.world)).toEqual([]);
  });

  it('is won by a player with the votes, who then runs the gang', () => {
    let world = standInGang(base, true);
    world = withCrew(world, { campaign: { stands: true, leaned: { [second]: true, [third]: true } } });
    const ended = endDay(onVoteDay(world));
    expect(ended.world.gangs[CREW].leaderId).toBe(PLAYER_ID);
    expect(ended.world.gangs[CREW].campaign).toBeUndefined();
  });
});

describe("the members' mood", () => {
  it('follows how the gang did over the week, and only on the day they judge', () => {
    const week = LEADER_RULES.judgeEveryDays * 2;
    const moodAfter = (day: number, bank: number) => {
      const world = withCrew({ ...base, day }, { recentShare: 10, lastJudged: { bank, members: 4 }, lastProvided: Object.fromEntries(base.gangs[CREW].memberIds.map((id) => [id, day])) });
      return endDay(world).world.gangs[CREW].leaderMood;
    };
    expect(moodAfter(week, 80)).toBe(-1);
    expect(moodAfter(week, 20)).toBe(1);
    expect(moodAfter(week, 41)).toBe(0);
    expect(moodAfter(week + 1, 80)).toBe(0);
  });
});

describe('leaning on a member', () => {
  it('works on the timid, not the fearless, and costs goodwill and a clean name either way', () => {
    const timid = withPerson(base, second, { traits: { ...PLAIN, nerve: 0 } });
    const leaned = leanOn(timid, second);
    expect(leaned.gaveIn).toBe(true);
    expect(scoreBetween(leaned.world.relationships ?? {}, PLAYER_ID, second)).toBe(GANG_POLITICS_RULES.leanedOn);
    expect(leaned.world.people[PLAYER_ID].notoriety).toBeGreaterThan(base.people[PLAYER_ID].notoriety);
    expect(leanable(leaned.world)).toEqual([third]);
    expect(() => leanOn(leaned.world, second)).toThrow();
    expect(leanable(base)).not.toContain(boss);
    // One who laughed never votes for the player.
    const laughed = withCrew(base, { campaign: { stands: true, leaned: { [second]: false, [third]: false } } });
    for (let i = 0; i < 50; i++) expect(holdGangVote(scene(laughed), politicsRoll(CREW, i)).tally.find((t) => t.id === PLAYER_ID)!.votes).toBe(1);
  });
});

describe('a coup', () => {
  const liked = () => [second, third].reduce((w, id) => loving(w, id, PLAYER_ID, 60), base);
  const fighter = () => createCreature(getSpecies('rhino'));

  it('splits the gang by who they like and how the boss has done', () => {
    expect(coupSides(scene(base), PLAYER_ID).backers).toEqual([]);
    expect(coupSides(scene(liked()), PLAYER_ID).backers).toEqual([second, third]);
    expect(coupSides(scene(withCrew(base, { leaderMood: -9 })), PLAYER_ID).backers.length).toBeGreaterThan(0);
  });

  it("pits the player against the boss's creature, and the loyal members' unless backers keep them busy", () => {
    const armed = [boss, second, third].reduce((w, id) => withPerson(w, id, { creatures: [fighter()] }), base);
    expect(coupFoes(armed)).toHaveLength(3);
    expect(coupFoes(loving(armed, second, PLAYER_ID, 100))).toHaveLength(1);
    expect(coupFoes(base)).toEqual([]);
  });

  it('won: the player leads, and the boss is robbed and thrown out', () => {
    const armed = withPerson(liked(), boss, { creatures: [fighter()] });
    const foes = coupFoes(armed);
    const { world, event } = endCoup(armed, true, foes, foes.map((f) => ({ ...f.creature, health: 0 })));
    expect(world.gangs[CREW].leaderId).toBe(PLAYER_ID);
    expect(world.gangs[CREW].memberIds).not.toContain(boss);
    expect(world.people[boss]).toMatchObject({ bank: 0 });
    expect(world.people[boss].role).not.toBe('gang-member');
    expect(world.people[boss].creatures![0].health).toBe(0);
    expect(event.robbed).toBe(100);
    expect(totalMoney(world)).toBe(totalMoney(armed));
    expect(checkWorld(world)).toEqual([]);
    expect(describeWorldEvent(event, named)).toMatch(/^You took over/);
  });

  it('lost: the player is robbed of what is on them and thrown out, alive', () => {
    const { world, event } = endCoup(base, false);
    expect(world.gangs[CREW].memberIds).not.toContain(PLAYER_ID);
    expect(world.gangs[CREW].leaderId).toBe(boss);
    expect(world.people[PLAYER_ID]).toMatchObject({ bank: 0, role: 'unemployed' });
    expect(event).toMatchObject({ won: false, robbed: 80 });
    expect(totalMoney(world)).toBe(totalMoney(base));
    expect(checkWorld(world)).toEqual([]);
  });

  it('is tried by a bold NPC once the members have cooled on the boss, and goes to the bigger side', () => {
    const bold = withPerson(base, second, { traits: { ambition: 0.9, ruthlessness: 0.5, nerve: 0.9 } });
    expect(plotterTonight(scene(bold), () => 0)).toBeNull();
    const sour = withCrew(bold, { leaderMood: -8 });
    expect(plotterTonight(scene(sour), () => 0)).toBe(second);
    expect(coupSucceeds(scene(sour), second)).toBe(true);
    expect(coupSucceeds(scene(loving(sour, third, boss, 100)), second)).toBe(false);
  });

  it('leaves everything a murdered boss owned to the next one', () => {
    const shop = Object.values(base.markets).find((m) => m.kind === 'shop' && !isPlayer(m.ownerId))!;
    const other = Object.values(base.markets).find((m) => m.id !== shop.id && m.kind === 'shop')!;
    const bankId = Object.keys(base.banks)[0];
    let rich = withPerson(base, boss, { homeId: base.people[boss].homeId });
    rich = { ...rich, markets: { ...rich.markets, [shop.id]: { ...shop, ownerId: boss }, [other.id]: { ...other, partners: { [boss]: 25 } } }, people: { ...rich.people, [shop.ownerId]: { ...rich.people[shop.ownerId], role: 'unemployed' } } };
    if (bankId) rich = { ...rich, banks: { ...rich.banks, [bankId]: { ...rich.banks[bankId], vault: rich.banks[bankId].vault + 500, accounts: { ...rich.banks[bankId].accounts, [boss]: 500 } } } };
    rich = withCrew(rich, { leaderMood: -LEADER_RULES.moodLimit, lastProvided: Object.fromEntries(rich.gangs[CREW].memberIds.map((id) => [id, rich.day])) });
    const ended = endDay(rich);
    const heir = ended.world.gangs[CREW].leaderId!;
    expect(ended.events.some((e) => e.type === 'killed' && e.ownerId === boss)).toBe(true);
    expect(ended.world.people[boss]).toBeUndefined();
    expect(ended.world.departed[boss]).toBeDefined();
    expect(ended.world.markets[shop.id].ownerId).toBe(heir);
    expect(ended.world.markets[other.id].partners?.[boss]).toBeUndefined();
    expect(checkMoney(rich, ended.world, ended.money)).toBeNull();
    let world = ended.world;
    for (let i = 0; i < 10; i++) {
      expect(checkWorld(world)).toEqual([]);
      world = endDay(world).world;
    }
  });

  it('ends an unpopular player boss: robbed and thrown out, never killed, with every coin accounted for', () => {
    const hated = withCrew(base, { leaderId: PLAYER_ID, leaderMood: -LEADER_RULES.moodLimit, bank: 0, lastProvided: Object.fromEntries(base.gangs[CREW].memberIds.map((id) => [id, base.day])) });
    const ended = endDay(hated);
    const event = ended.events.find((e) => e.type === 'gang-coup')!;
    expect(event).toMatchObject({ bossId: PLAYER_ID, won: true });
    expect(ended.world.people[PLAYER_ID]).toBeDefined();
    expect(ended.world.gangs[CREW].memberIds).not.toContain(PLAYER_ID);
    expect(ended.world.gangs[CREW].leaderId).toBe((event as { ownerId: string }).ownerId);
    expect(savingsOf(ended.world, PLAYER_ID)).toBeLessThan(80);
    expect(checkMoney(hated, ended.world, ended.money)).toBeNull();
    expect(checkWorld(ended.world)).toEqual([]);
  });
});

describe('the menus and the save', () => {
  it('offer a member politics, only where the gang is and with a creature to fight', () => {
    const labels = gangMenu(base)!.choices.map((c) => c.label);
    expect(labels).toEqual(['Stand for boss', 'Lean on a member for their vote', 'Stage a coup', 'Carry on']);
    const lean = readOrdersChoice(leanMenu(base).choices[0].id);
    expect(lean?.kind === 'lean' && leanable(base).includes(lean.memberId)).toBe(true);
    const town = coupTown(base, base.gangs[CREW])!;
    expect(coupMenu(base, 'nowhere', true)!.choices).toHaveLength(1);
    expect(readOrdersChoice(coupMenu(base, town, true)!.choices[0].id)).toEqual({ kind: 'coup' });
    const armed = withPerson(base, boss, { creatures: [createCreature(getSpecies('rhino'))] });
    expect(coupMenu(armed, town, false)!.choices).toHaveLength(1);
    expect(gangMenu(withCrew(base, { memberIds: [boss, second, third] }))).toBeNull();
  });

  it('keep a campaign and the news of votes and coups', () => {
    const world = endCoup(base, false).world;
    const vote = { type: 'gang-vote' as const, day: 1, marketId: null, ownerId: second, gangId: CREW, gangName: 'the Crew', previousId: boss, tally: [{ id: second, votes: 2 }, { id: boss, votes: 1 }], leaned: [{ byId: second, id: third }] };
    const full = withCrew({ ...world, events: [...world.events, vote] }, { lastJudged: { bank: 12.5, members: 4 }, campaign: { stands: true, leaned: { [second]: true } } });
    const result = parseSave(JSON.parse(JSON.stringify({ version: SAVE_VERSION, savedAt: '2026-12-24', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 8, y: 8, facing: 'down' }, npcs: {}, world: full })));
    if (!result.ok) throw new Error(result.error);
    expect(result.save.world.gangs[CREW].lastJudged).toEqual({ bank: 12.5, members: 4 });
    expect(result.save.world.gangs[CREW].campaign).toEqual(full.gangs[CREW].campaign);
    expect(result.save.world.events.slice(-2)).toEqual(full.events.slice(-2));
  });
});
