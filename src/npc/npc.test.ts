import { describe, expect, it } from 'vitest';
import {
  conversationFor,
  createNpcState,
  dialogueFor,
  mostNotableNews,
  newsKindFor,
  recordConversation,
  starterChoices,
  starterChosenLines,
  type NpcDefinition,
} from './npc';
import type { BuyoutOfferEvent, JobEvent, MarketDayEvent, PoliceVisitEvent, ProtectionEvent } from '../simulation/world';
import { addToParty, chooseStarter, createPlayerState, updatePartyCreature } from '../player/playerState';

const noCreatures = createPlayerState();
const withStarter = chooseStarter(createPlayerState(), 'dragon');
const hurt = updatePartyCreature(withStarter, 0, { ...withStarter.party[0], health: 1 });

const npc: NpcDefinition = {
  id: 'test',
  name: 'Test Person',
  occupation: 'Tester',
  home: { x: 0, y: 0 },
  facing: 'down',
  appearance: { skin: 0, hair: 0, shirt: 0, legs: 0 },
  dialogue: {
    firstMeeting: ['Nice to meet you.'],
    returning: [['Hello again.'], ['You again!']],
  },
};

const afterTalks = (n: number) => {
  let state = createNpcState();
  for (let i = 0; i < n; i++) state = recordConversation(state);
  return state;
};

describe('NPC state', () => {
  it('starts having never talked to the player', () => {
    expect(createNpcState().timesTalkedTo).toBe(0);
  });

  it('counts conversations without changing the previous state', () => {
    const before = createNpcState();
    const after = recordConversation(before);
    expect(after.timesTalkedTo).toBe(1);
    expect(before.timesTalkedTo).toBe(0);
  });
});

describe('dialogueFor', () => {
  it('uses the first-meeting lines the first time', () => {
    expect(dialogueFor(npc, afterTalks(0))).toEqual(['Nice to meet you.']);
  });

  it('uses the returning lines in order afterwards', () => {
    expect(dialogueFor(npc, afterTalks(1))).toEqual(['Hello again.']);
    expect(dialogueFor(npc, afterTalks(2))).toEqual(['You again!']);
  });

  it('repeats the last returning lines once they run out', () => {
    expect(dialogueFor(npc, afterTalks(3))).toEqual(['You again!']);
    expect(dialogueFor(npc, afterTalks(50))).toEqual(['You again!']);
  });

  it('falls back to the first-meeting lines if there are no returning lines', () => {
    const quiet = { ...npc, dialogue: { firstMeeting: ['Hm.'], returning: [] } };
    expect(dialogueFor(quiet, afterTalks(5))).toEqual(['Hm.']);
  });
});

describe('starter offer', () => {
  const offering: NpcDefinition = {
    ...npc,
    starterOffer: {
      lines: ['Want a creature?'],
      afterChoice: ['{creature}! Lovely.', 'Look after {creature}.'],
    },
  };

  it('is added after the usual lines while the player has no starter', () => {
    const conversation = conversationFor(offering, afterTalks(0), noCreatures);
    expect(conversation.lines).toEqual(['Nice to meet you.', 'Want a creature?']);
    expect(conversation.choices.map((c) => c.id)).toEqual(['dragon', 'sharky', 'rhino']);
  });

  it('is also made on later visits if the player still has no starter', () => {
    const conversation = conversationFor(offering, afterTalks(1), noCreatures);
    expect(conversation.lines).toEqual(['Hello again.', 'Want a creature?']);
  });

  it('stops once the player has a starter', () => {
    expect(conversationFor(offering, afterTalks(1), withStarter)).toEqual({ lines: ['Hello again.'], choices: [], heals: false });
  });

  it('is never made by NPCs without one', () => {
    expect(conversationFor(npc, afterTalks(0), noCreatures).choices).toEqual([]);
  });

  it('labels each starter with its type', () => {
    expect(starterChoices().map((c) => c.label)).toEqual(['Dragon (Fire)', 'Sharky (Water)', 'Rhino (Earth)']);
  });

  it("names the chosen creature in the NPC's reply", () => {
    expect(starterChosenLines(offering.starterOffer!, 'sharky')).toEqual(['Sharky! Lovely.', 'Look after Sharky.']);
  });
});

describe('healing', () => {
  const healer: NpcDefinition = { ...npc, healLines: ['Let me patch that up.'] };

  it('heals hurt creatures after the usual lines', () => {
    expect(conversationFor(healer, afterTalks(1), hurt)).toEqual({
      lines: ['Hello again.', 'Let me patch that up.'],
      choices: [],
      heals: true,
    });
  });

  it("names the player's creature", () => {
    const named = { ...npc, healLines: ['Poor {creature}.'] };
    expect(conversationFor(named, afterTalks(1), hurt).lines).toContain('Poor Dragon.');
  });

  it('names the first creature that is actually hurt', () => {
    const named = { ...npc, healLines: ['Poor {creature}.'] };
    const hurtRhino = addToParty(withStarter, { speciesId: 'rhino', level: 4, attack: 3, health: 1 });
    expect(conversationFor(named, afterTalks(1), hurtRhino).lines).toContain('Poor Rhino.');
  });

  it("doesn't heal creatures that aren't hurt", () => {
    expect(conversationFor(healer, afterTalks(1), withStarter).heals).toBe(false);
  });

  it('is never done by NPCs who cannot heal', () => {
    expect(conversationFor(npc, afterTalks(1), hurt).heals).toBe(false);
  });
});

describe('news from the world simulation', () => {
  const gossip: NpcDefinition = {
    ...npc,
    newsLines: { 'lower-price': 'Prices are down!', 'in-debt': "I'm broke." },
  };

  it('adds a line about the latest news after the usual lines', () => {
    expect(conversationFor(gossip, afterTalks(1), withStarter, 'lower-price').lines).toEqual([
      'Hello again.',
      'Prices are down!',
    ]);
  });

  it('says nothing about news at the first meeting', () => {
    expect(conversationFor(gossip, afterTalks(0), withStarter, 'lower-price').lines).toEqual(['Nice to meet you.']);
  });

  it('says nothing when there is no line for that kind of news, or no news', () => {
    expect(conversationFor(gossip, afterTalks(1), withStarter, 'restock').lines).toEqual(['Hello again.']);
    expect(conversationFor(gossip, afterTalks(1), withStarter, null).lines).toEqual(['Hello again.']);
    expect(conversationFor(npc, afterTalks(1), withStarter, 'lower-price').lines).toEqual(['Hello again.']);
  });

  const marketDay: MarketDayEvent = {
    type: 'market-day',
    day: 1,
    marketId: 's',
    ownerId: 'test',
    sold: 0,
    turnedAway: 0,
    takings: 0,
    closed: false,
    action: 'lower-price',
    amount: 4,
    wages: 0,
    banked: 0,
    cash: -5,
    ownerBank: 0,
  };

  it('treats debt as bigger news than the latest decision', () => {
    expect(newsKindFor(marketDay)).toBe('in-debt');
    expect(newsKindFor({ ...marketDay, cash: 5 })).toBe('lower-price');
    expect(newsKindFor(null)).toBeNull();
  });

  it('knows when the shop is closed, or has just been repaired', () => {
    expect(newsKindFor({ ...marketDay, cash: 5, closed: true, action: 'carry-on' })).toBe('closed');
    expect(newsKindFor({ ...marketDay, cash: 5, closed: true, action: 'repair' })).toBe('repair');
  });

  it('turns gang visits into news', () => {
    const visit: ProtectionEvent = {
      type: 'protection',
      day: 3,
      gangId: 'g',
      gangName: 'the gang',
      marketId: 's',
      ownerId: 'test',
      demand: 50,
      recentIncome: 100,
      paid: true,
      response: 'keep',
      punishment: null,
      stolen: 0,
      nextDemand: 50,
      collectorIds: [],
    };
    expect(newsKindFor(visit)).toBe('paid-gang');
    expect(newsKindFor({ ...visit, paid: false, response: 'lower' })).toBe('gang-backed-off');
    expect(newsKindFor({ ...visit, paid: false, response: 'punish', punishment: 'stole-all' })).toBe('robbed');
    expect(newsKindFor({ ...visit, paid: false, response: 'punish', punishment: 'wrecked' })).toBe('wrecked');
  });
});

describe('the most notable news of the day', () => {
  const base = { day: 9, marketId: 's', ownerId: 'test' };
  const marketDay: MarketDayEvent = {
    type: 'market-day',
    ...base,
    sold: 8,
    turnedAway: 0,
    takings: 64,
    closed: false,
    action: 'restock',
    amount: 10,
    wages: 0,
    banked: 20,
    cash: 50,
    ownerBank: 300,
  };
  const betrayal: PoliceVisitEvent = {
    type: 'police-visit',
    ...base,
    officerId: 'o',
    officerName: 'Officer',
    gangId: 'g',
    gangName: 'the gang',
    fee: 40,
    lookedAway: true,
    gangReaction: null,
    bribe: 50,
    trust: 0.6,
    collectorIds: [],
  };
  const paidGang: ProtectionEvent = {
    type: 'protection',
    ...base,
    gangId: 'g',
    gangName: 'the gang',
    demand: 60,
    recentIncome: 150,
    paid: true,
    response: 'keep',
    punishment: null,
    stolen: 0,
    nextDemand: 60,
    collectorIds: [],
  };

  it('talks about being betrayed by the officer, not the gang visit that followed', () => {
    expect(mostNotableNews([marketDay, betrayal, paidGang])).toBe('police-betrayed');
  });

  it('talks about protection that worked', () => {
    expect(mostNotableNews([marketDay, { ...betrayal, lookedAway: false, gangReaction: 'backed-off', bribe: 0 }])).toBe(
      'police-protected',
    );
  });

  it('falls back to the shop news on a quiet day, and to nothing with no events', () => {
    expect(mostNotableNews([marketDay])).toBe('restock');
    expect(mostNotableNews([])).toBeNull();
  });

  const offer: BuyoutOfferEvent = {
    type: 'buyout-offer',
    ...base,
    politicianId: 'p',
    politicianName: 'Councillor',
    reason: 'robbed',
    price: 320,
    accepted: false,
  };
  const robbed: ProtectionEvent = { ...paidGang, paid: false, response: 'punish', punishment: 'stole-half', stolen: 6 };

  it('turns buyout offers into news', () => {
    expect(newsKindFor(offer)).toBe('buyout-refused');
    expect(newsKindFor({ ...offer, accepted: true })).toBe('sold-shop');
  });

  it("talks about the politician's offer rather than the robbery that brought him round", () => {
    expect(mostNotableNews([marketDay, robbed, offer])).toBe('buyout-refused');
  });

  it('talks about selling the shop above everything else', () => {
    const wrecked: ProtectionEvent = { ...robbed, punishment: 'wrecked' };
    expect(mostNotableNews([marketDay, wrecked, { ...offer, reason: 'wrecked', accepted: true }])).toBe('sold-shop');
  });

  const hired: JobEvent = { type: 'job', ...base, workerId: 'w', change: 'hired', wage: 9 };

  it('turns changes to jobs into news', () => {
    expect(newsKindFor(hired)).toBe('hired-worker');
    expect(newsKindFor({ ...hired, change: 'fired' })).toBe('let-worker-go');
    expect(newsKindFor({ ...hired, change: 'fired-by-new-owner' })).toBe('let-worker-go');
    expect(newsKindFor({ ...hired, change: 'pay-cut' })).toBe('cut-pay');
  });

  it('talks about taking someone on over an ordinary day, and about letting them go over a gang payment', () => {
    expect(mostNotableNews([marketDay, hired])).toBe('hired-worker');
    expect(mostNotableNews([paidGang, { ...hired, change: 'fired' }])).toBe('let-worker-go');
  });
});

describe('losing their home', () => {
  const displaced: NpcDefinition = {
    ...npc,
    dialogue: { ...npc.dialogue, homeless: ['I live on the street now.'] },
  };

  it('uses the homeless lines once the NPC has lost their home, however often the player talked to them before', () => {
    expect(dialogueFor(displaced, afterTalks(1), { homeless: true })).toEqual(['I live on the street now.']);
    expect(dialogueFor(displaced, afterTalks(25), { homeless: true })).toEqual(['I live on the street now.']);
  });

  it('keeps the usual lines while they still have a home, and the first-meeting lines when meeting them', () => {
    expect(dialogueFor(displaced, afterTalks(1), { homeless: false })).toEqual(['Hello again.']);
    expect(dialogueFor(displaced, afterTalks(0), { homeless: true })).toEqual(['Nice to meet you.']);
  });

  it('falls back to the usual lines for an NPC with nothing special to say', () => {
    expect(dialogueFor(npc, afterTalks(1), { homeless: true })).toEqual(['Hello again.']);
  });

  it('still adds the latest news after the homeless lines', () => {
    const withNews: NpcDefinition = { ...displaced, newsLines: { 'sold-shop': 'I sold up.' } };
    expect(conversationFor(withNews, afterTalks(1), withStarter, 'sold-shop', { homeless: true }).lines).toEqual([
      'I live on the street now.',
      'I sold up.',
    ]);
  });
});
