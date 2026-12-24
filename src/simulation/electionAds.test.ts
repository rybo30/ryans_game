import { describe, expect, it } from 'vitest';
import { advertsMenu, campaignMenu, electionChoiceId, readElectionChoice } from '../npc/electionMenu';
import { presidentAdvertsMenu, presidentChoiceId, presidentMenu, readPresidentChoice } from '../npc/presidentMenu';
import { runCouncilElection } from './councilElections';
import { createCouncil } from './councilSimulation';
import { adBudget, adCompanyFor, adReach, ELECTION_AD_RULES, feelingsAfterAds, paidForAds } from './electionAds';
import { totalMoney } from './healthChecks';
import { PLAYER_ID, type PersonState } from './people';
import { withPlayer } from './playerActions';
import { setAds, setBribe, setStanding } from './playerElection';
import { runForPresident, runPresidentialElection, setPresidentialAds } from './presidentialElection';
import { createWorldState, endDay, type CouncilElectionEvent, type PresidentialElectionEvent, type WorldState } from './world';

const person = (extra: Partial<PersonState> = {}): PersonState => ({
  name: 'x', role: 'worker', bank: 1000, homeless: false, homeId: null, townId: 'a', traits: { ambition: 0, ruthlessness: 0, nerve: 0.5 }, notoriety: 0, jailedUntil: null, ...extra,
});
const voters = Array.from({ length: 100 }, (_, i) => `v${i}`);
const people: Record<string, PersonState> = { ann: person(), bob: person(), ...Object.fromEntries(voters.map((id) => [id, person()])) };
/** Ann's votes against Bob's over 10 elections, for what each spends. */
const annsVotes = (ann: number, bob: number) =>
  Array.from({ length: 10 }, (_, seed) =>
    runPresidentialElection({
      day: 75, seed: seed + 1, people: { ...people, ann: person({ bank: 9000 }), bob: person({ bank: 9000 }) }, gangs: {}, candidates: ['ann', 'bob'], bids: [], previous: null, relationships: {},
      ads: [{ candidateId: 'ann', companyId: 'm', coins: ann }, { candidateId: 'bob', companyId: 'm', coins: bob }],
    }).result.tally.find((c) => c.id === 'ann')!.votes,
  ).reduce((a, b) => a + b, 0);

describe('election adverts', () => {
  it('reach more voters the more is spent, with less gained each time, and never everyone', () => {
    const reach = [100, 200, 400, 100_000].map((coins) => adReach(coins, 100));
    expect(reach).toEqual([...reach].sort((a, b) => a - b));
    expect(reach[1] - reach[0]).toBeLessThan(reach[0]);
    expect(reach[3]).toBeLessThan(ELECTION_AD_RULES.mostReachPercent / 100);
    expect(adReach(0, 100)).toBe(0);
  });

  it('win votes, more of them for more money, and offset an opponent’s', () => {
    const [none, some, lots, both] = [annsVotes(0, 0), annsVotes(200, 0), annsVotes(2000, 0), annsVotes(2000, 2000)];
    expect(some).toBeGreaterThan(none);
    expect(lots).toBeGreaterThan(some);
    expect(Math.abs(both - none)).toBeLessThan((lots - none) / 2);
  });

  it('change nobody’s real feelings', () => {
    const real = {};
    expect(Object.keys(feelingsAfterAds(real, [{ candidateId: 'ann', companyId: 'm', coins: 5000 }], voters, 1)).length).toBeGreaterThan(0);
    expect(real).toEqual({});
  });

  it('are bought by ambitious NPCs with money to spare', () => {
    expect(adBudget(person({ traits: { ambition: 0.9, ruthlessness: 0, nerve: 0 } }), 1000)).toBeGreaterThan(0);
    expect(adBudget(person(), 1000)).toBe(0);
    expect(adBudget(person({ traits: { ambition: 0.9, ruthlessness: 0, nerve: 0 } }), 10)).toBe(0);
  });
});

/** A world on this morning with a media company (a shop turned into one) and the player with money. */
function worldOn(day: number, media = true): { world: WorldState; mediaId: string } {
  const world = withPlayer(createWorldState(3));
  const shop = Object.values(world.markets).find((m) => m.kind === 'shop' && !m.wrecked)!;
  const markets = media ? { ...world.markets, [shop.id]: { ...shop, kind: 'media' as const } } : world.markets;
  return { world: { ...world, day, markets, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 5000 } } }, mediaId: shop.id };
}

describe('the council vote', () => {
  const run = (mediaFor: (id: string) => string | null) => {
    const { world, mediaId } = worldOn(1);
    return { mediaId, before: world.markets[mediaId].cash, ran: runCouncilElection({
      townId: 'a', day: 51, seed: 2, people: { ...people, [PLAYER_ID]: person({ bank: 1000 }) }, politicians: {}, council: createCouncil(), buildings: 12, ownsBusiness: () => false,
      markets: { [mediaId]: world.markets[mediaId] }, gangs: {}, officers: {}, playerStands: [PLAYER_ID], ads: { [PLAYER_ID]: 400 }, mediaFor,
    }) };
  };
  it('charges the candidate and pays the media company, win or lose', () => {
    const { mediaId, before, ran } = run(() => worldOn(1).mediaId);
    expect(ran.result.ads).toContainEqual({ candidateId: PLAYER_ID, companyId: mediaId, coins: 400 });
    const spent = ran.result.ads!.reduce((sum, a) => sum + a.coins, 0);
    expect(ran.markets[mediaId].cash).toBe(before + spent);
    expect(ran.people[PLAYER_ID].bank).toBe(600);
  });
  it('costs nothing when there is no media company', () => {
    const { ran } = run(() => null);
    expect(ran.result.ads).toBeUndefined();
    expect(ran.people[PLAYER_ID].bank).toBe(1000);
  });
});

describe('the player’s adverts in the world', () => {
  it('run in a council vote and a presidential vote, and no money is made or lost', () => {
    for (const kind of ['council-election', 'presidential-election'] as const) {
      const { world, mediaId } = worldOn(1);
      expect(adCompanyFor('nobody', world.people[PLAYER_ID].townId, world.markets, world.towns)).toBe(mediaId);
      const town = world.people[PLAYER_ID].townId;
      const planned = kind === 'council-election' ? setAds(setStanding(world, true, town).world, 500).world : setPresidentialAds(runForPresident(world, true).world, 500, 5000).world;
      let found = false;
      for (let day = 1; day <= 150 && !found; day++) {
        const before = { ...planned, day };
        const after = endDay(before);
        const vote = after.events.find((e): e is CouncilElectionEvent | PresidentialElectionEvent => e.type === kind && (e.type !== 'council-election' || e.townId === town));
        if (!vote) continue;
        found = true;
        expect(vote.ads).toContainEqual({ candidateId: PLAYER_ID, companyId: mediaId, coins: 500 });
        const plain = endDay({ ...world, day }).world;
        expect(totalMoney(after.world) - totalMoney(before) - (after.world.moneyPrinted ?? 0) + (before.moneyPrinted ?? 0)).toBe(totalMoney(plain) - totalMoney(world) - (plain.moneyPrinted ?? 0) + (world.moneyPrinted ?? 0));
      }
      expect(found).toBe(true);
    }
  }, 120_000);

  it('are planned on top of a bribe, within what the player has, and dropped with 0', () => {
    const { world } = worldOn(1);
    const standing = setStanding(world, true).world;
    expect(setAds(standing, 6000).problem).toBe('too-poor');
    expect(setAds(standing, 1.5).problem).toBe('bad-amount');
    const planned = setAds(standing, 4900).world;
    const gangId = Object.keys(world.gangs)[0];
    expect(setBribe({ ...planned, playerCampaign: { ...planned.playerCampaign!, townId: world.people[world.gangs[gangId].memberIds[0]].townId } }, gangId, 500).problem).toBe('too-poor');
    expect(setAds(planned, 0).world.playerCampaign).not.toHaveProperty('ads');
  });

  it('are offered in both menus, with every choice read back', () => {
    const { world } = worldOn(1, false);
    const council = setAds(setStanding(world, true).world, 100).world;
    expect(campaignMenu(council).choices.some((c) => c.label === 'Change my adverts (100 coins)')).toBe(true);
    expect(advertsMenu(council).line).toContain('No media company is open today');
    for (const c of advertsMenu(council).choices) expect(electionChoiceId(readElectionChoice(c.id)!)).toBe(c.id);
    const running = setPresidentialAds(runForPresident(world, true).world, 250, 5000).world;
    expect(presidentMenu(running, { id: 'b', label: 'Back' }).line).toContain('250 coins of adverts');
    for (const c of presidentAdvertsMenu(running).choices) expect(presidentChoiceId(readPresidentChoice(c.id)!)).toBe(c.id);
  });

  it('count in the media company’s day', () => {
    const { world, mediaId } = worldOn(1);
    const shop = { ...world.markets[mediaId], profitHistory: [3, 4] };
    expect(paidForAds(shop, 50)).toMatchObject({ cash: shop.cash + 50, profitHistory: [3, 54] });
  });
});
