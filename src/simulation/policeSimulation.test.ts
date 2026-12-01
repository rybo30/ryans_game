import { describe, expect, it } from 'vitest';
import { createTinStreetCrew, type RacketState } from './gangSimulation';
import {
  bribeOffer,
  createOfficerPike,
  loseTrust,
  offerProtection,
  POLICE_RULES,
  regainTrust,
  scoreBribe,
  scoreOwnerChoice,
  scoreTurnedAway,
  type BeatState,
} from './policeSimulation';

const MARKET = 'marta-shop';

function racket(overrides: Partial<RacketState> = {}): RacketState {
  return { demand: 60, nextCollectionDay: 3, strikes: 0, timesPunished: 0, incomeSeen: 200, ...overrides };
}

function beat(overrides: Partial<BeatState> = {}): BeatState {
  return { fee: POLICE_RULES.protectionFee, trust: 1, bribe: null, ...overrides };
}

describe('Officer Pike', () => {
  it('starts with no beats and no money', () => {
    expect(createOfficerPike()).toEqual({ id: 'officer-pike', beats: {} });
  });

  it('offers protection at the standard fee, fully trusted, unbribed', () => {
    expect(offerProtection(createOfficerPike(), MARKET).beats[MARKET]).toEqual(beat());
  });

  it('does not start over at a market already on the beat', () => {
    const officer = offerProtection(createOfficerPike(), MARKET);
    const withBribe = { ...officer, beats: { [MARKET]: beat({ trust: 0.2 }) } };
    expect(offerProtection(withBribe, MARKET)).toBe(withBribe);
  });
});

describe("the owner's three-way choice", () => {
  it('prefers a trusted officer to a gang asking for more', () => {
    const scores = scoreOwnerChoice(racket({ demand: 60 }), beat(), 1000, 200);
    expect(scores['pay-police']).toBeGreaterThan(scores['pay-gang']);
  });

  it('prefers the officer even at the same price, out of preference for the law', () => {
    const scores = scoreOwnerChoice(racket({ demand: 40 }), beat({ fee: 40 }), 1000, 200);
    expect(scores['pay-police']).toBeCloseTo(scores['pay-gang'] * POLICE_RULES.preferenceForPolice);
  });

  it('will not pay an officer they no longer trust at all', () => {
    expect(scoreOwnerChoice(racket(), beat({ trust: 0 }), 1000, 200)['pay-police']).toBe(0);
  });

  it("can't pay anyone they can't afford", () => {
    const scores = scoreOwnerChoice(racket({ demand: 60 }), beat({ fee: 40 }), 30, 200);
    expect(scores['pay-police']).toBe(0);
    expect(scores['pay-gang']).toBe(0);
    expect(scores.refuse).toBeGreaterThan(0);
  });
});

describe('trust', () => {
  it('drops sharply when the officer betrays the owner, never below 0', () => {
    expect(loseTrust(beat({ trust: 1 })).trust).toBeCloseTo(1 - POLICE_RULES.trustLostPerBetrayal);
    expect(loseTrust(beat({ trust: 0.1 })).trust).toBe(0);
  });

  it('slowly comes back, never above 1', () => {
    expect(regainTrust(beat({ trust: 0.5 })).trust).toBeCloseTo(0.5 + POLICE_RULES.trustRegainedPerVisit);
    expect(regainTrust(beat({ trust: 0.95 })).trust).toBe(1);
  });
});

describe('bribes', () => {
  it('the gang offers a bit more than the owner pays', () => {
    expect(bribeOffer(beat({ fee: 40 }))).toBe(50);
  });

  it('the gang only bribes when it can afford to and expects to make more back', () => {
    const rich = { ...createTinStreetCrew(MARKET), bank: 500 };
    const broke = { ...rich, bank: 10 };
    expect(scoreTurnedAway(rich, racket({ demand: 60 }), beat()).bribe).toBeGreaterThan(0);
    expect(scoreTurnedAway(broke, racket({ demand: 60 }), beat()).bribe).toBe(0);
    expect(scoreTurnedAway(rich, racket({ demand: 30 }), beat()).bribe).toBe(0);
    expect(scoreTurnedAway(rich, racket(), beat())['back-off']).toBeGreaterThan(0);
  });

  it('the officer is more tempted the more the bribe beats the owner’s fee', () => {
    const small = scoreBribe(beat({ fee: 40 }), 40, 0.8);
    const big = scoreBribe(beat({ fee: 40 }), 120, 0.8);
    expect(big.accept).toBeGreaterThan(small.accept);
    expect(small.refuse).toBe(big.refuse);
  });

  it('a bent officer usually takes the bribe; an honest one rarely does', () => {
    const chance = (s: { accept: number; refuse: number }) => s.accept / (s.accept + s.refuse);
    expect(chance(scoreBribe(beat({ fee: 40 }), 50, 0.8))).toBeGreaterThan(0.8);
    expect(chance(scoreBribe(beat({ fee: 40 }), 50, 0.15))).toBeLessThan(0.05);
  });
});
