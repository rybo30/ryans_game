import { scoreOwnerResponse, type GangState, type RacketState } from './gangSimulation';

/**
 * The police simulation: an officer who sells protection to market owners
 * being squeezed by a gang, and who can be bribed to look the other way.
 *
 * The officer offers protection once a gang has started on a market. From
 * then on, whenever the gang comes to collect, the owner can pay the gang,
 * pay the officer instead, or refuse both. An officer who is paid turns the
 * gang away, unless the gang has bribed them, in which case they keep the
 * owner's money and let the gang in anyway. Each betrayal costs the
 * officer some of the owner's trust.
 *
 * A bribe is an arrangement between a payer (the gang) and the officer.
 * It is kept general so that, later, someone higher up (a politician) can
 * be the one paying the officer to look away.
 */

export const POLICE_RULES = {
  /** What the officer charges an owner each time the gang comes to collect. */
  protectionFee: 40,
  /** A gang offers the officer this much more than the owner pays. */
  bribeMarkupPercent: 25,
  /** How much trust an owner loses when the officer they paid lets the gang in. */
  trustLostPerBetrayal: 0.4,
  /** How much trust returns each visit the owner isn't paying the officer. */
  trustRegainedPerVisit: 0.1,
  /** Owners prefer paying the law to paying criminals, by this factor, when they trust the officer. */
  preferenceForPolice: 1.5,
} as const;

/**
 * A police officer's work. The officer is a person (same id in the world's
 * `people`), whose name and money are kept there.
 */
export interface OfficerState {
  id: string;
  /** The markets the officer has offered protection to, by market id. */
  beats: Record<string, BeatState>;
  /** The officer's rank: 0 when they join, higher after promotion (see policeStaffing.ts). Missing: 0. */
  rank?: number;
  /** Bribes the officer has taken in total (they count toward promotion). Missing: 0. */
  bribesTaken?: number;
}

/** The officer's arrangement with one market and its owner. */
export interface BeatState {
  /** What the officer charges the owner per visit. */
  fee: number;
  /** How much the owner trusts the officer, from 0 (not at all) to 1. */
  trust: number;
  /** Someone paying the officer to look the other way at this market, if anyone. */
  bribe: Bribe | null;
}

/** An arrangement where someone pays the officer each visit to leave a market unprotected. */
export interface Bribe {
  /** Who pays: for now, always a gang. */
  payerId: string;
  /** Paid to the officer each time the gang comes to collect. */
  amount: number;
}

export function createOfficerPike(): OfficerState {
  return { id: 'officer-pike', beats: {} };
}

/** Officer Hale, who polices Crestview. */
export function createOfficerHale(): OfficerState {
  return { id: 'officer-hale', beats: {} };
}

/** The officer offers protection to a market's owner, starting a beat there. */
export function offerProtection(officer: OfficerState, marketId: string): OfficerState {
  if (officer.beats[marketId]) return officer;
  const beat: BeatState = { fee: POLICE_RULES.protectionFee, trust: 1, bribe: null };
  return { ...officer, beats: { ...officer.beats, [marketId]: beat } };
}

// --- the owner's decision ---

export type OwnerChoice = 'pay-gang' | 'pay-police' | 'refuse';

/**
 * How appealing each choice is to an owner the gang has come to collect
 * from, when an officer has offered protection. Paying the gang or
 * refusing are judged as they always are; paying the officer is judged the
 * same way as paying the gang (by its price against recent profit, and
 * fear), but owners prefer it, as far as they still trust the officer.
 */
export function scoreOwnerChoice(
  racket: RacketState,
  beat: BeatState,
  ownerMoney: number,
  recentIncome: number,
): Record<OwnerChoice, number> {
  const withGang = scoreOwnerResponse(racket, ownerMoney, recentIncome);
  // The officer's fee, scored as if the gang had asked for it.
  const asIfFee = scoreOwnerResponse({ ...racket, demand: beat.fee }, ownerMoney, recentIncome);
  return {
    'pay-gang': withGang.pay,
    'pay-police': asIfFee.pay * beat.trust * POLICE_RULES.preferenceForPolice,
    refuse: withGang.refuse,
  };
}

/** The owner's trust after a visit where they didn't pay the officer: it slowly comes back. */
export function regainTrust(beat: BeatState): BeatState {
  return { ...beat, trust: Math.min(1, beat.trust + POLICE_RULES.trustRegainedPerVisit) };
}

/** The owner's trust after paying the officer and being betrayed anyway. */
export function loseTrust(beat: BeatState): BeatState {
  return { ...beat, trust: Math.max(0, beat.trust - POLICE_RULES.trustLostPerBetrayal) };
}

// --- the gang's decision when turned away ---

export type TurnedAwayResponse = 'bribe' | 'back-off';

/** What the gang offers the officer: a bit more than the owner pays them. */
export function bribeOffer(beat: BeatState): number {
  return Math.round(beat.fee * (1 + POLICE_RULES.bribeMarkupPercent / 100));
}

/**
 * How appealing bribing the officer is to a gang that has just been turned
 * away. Only worth it if the gang can afford it and expects to squeeze the
 * owner for more than the bribe costs.
 */
export function scoreTurnedAway(gang: GangState, racket: RacketState, beat: BeatState): Record<TurnedAwayResponse, number> {
  const offer = bribeOffer(beat);
  const worthIt = gang.bank >= offer && racket.demand > offer;
  return { bribe: worthIt ? 3 : 0, 'back-off': 1 };
}

// --- the officer's decision about a bribe ---

export type BribeResponse = 'accept' | 'refuse';

/**
 * How tempting a bribe is to the officer: the more it beats the owner's
 * fee, the more tempting, and far more so to a ruthless officer. An honest
 * one rarely takes it.
 */
export function scoreBribe(beat: BeatState, offer: number, ruthlessness: number): Record<BribeResponse, number> {
  return { accept: 3 * (offer / beat.fee) * 8 * ruthlessness ** 3, refuse: 3 };
}

export function updateBeat(officer: OfficerState, marketId: string, beat: BeatState): OfficerState {
  return { ...officer, beats: { ...officer.beats, [marketId]: beat } };
}

/**
 * A market has changed hands. The officer keeps the beat (and any bribe,
 * which is a deal with the gang, not the owner), but the new owner has
 * never been betrayed, so they trust the officer fully.
 */
export function newOwnerOnBeat(officer: OfficerState, marketId: string): OfficerState {
  const beat = officer.beats[marketId];
  if (!beat) return officer;
  return updateBeat(officer, marketId, { ...beat, trust: 1 });
}
