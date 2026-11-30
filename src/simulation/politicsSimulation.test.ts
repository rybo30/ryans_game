import { describe, expect, it } from 'vitest';
import {
  businessValue,
  createCouncillorVoss,
  desperation,
  offerPrice,
  POLITICS_RULES,
  readyToOffer,
  recordOffer,
  scoreSellOffer,
  type OwnerSituation,
} from './politicsSimulation';

/** An owner with nothing wrong: some savings, no debt, never punished, trusting the police. */
const fine: OwnerSituation = { money: 300, stuckWrecked: false, inDebt: false, timesPunished: 0, trustInPolice: 1 };

describe('Councillor Voss', () => {
  it('starts with no offers made', () => {
    expect(createCouncillorVoss()).toEqual({ id: 'councillor-voss', name: 'Councillor Voss', offers: {} });
  });
});

describe('the offer', () => {
  it("values a business by its rent: Marta's shop (rent 16) is worth 800 coins to him", () => {
    expect(businessValue(16)).toBe(800);
  });

  it('opens with a lowball offer: 40% of the value', () => {
    expect(offerPrice(undefined, 16, 0)).toBe(320);
  });

  it('offers more after each refusal, but never more than the full value', () => {
    expect(offerPrice({ lastOfferDay: 1, refusals: 1 }, 16, 0)).toBe(440);
    expect(offerPrice({ lastOfferDay: 1, refusals: 2 }, 16, 0)).toBe(560);
    expect(offerPrice({ lastOfferDay: 1, refusals: 10 }, 16, 0)).toBe(800);
  });

  it('takes off what the repairs will cost, and never offers less than nothing', () => {
    expect(offerPrice(undefined, 16, 160)).toBe(160);
    expect(offerPrice(undefined, 16, 1000)).toBe(0);
  });

  it(`waits ${POLITICS_RULES.daysBetweenOffers} days between offers to the same business`, () => {
    expect(readyToOffer(undefined, 3)).toBe(true);
    const history = { lastOfferDay: 10, refusals: 1 };
    expect(readyToOffer(history, 10 + POLITICS_RULES.daysBetweenOffers - 1)).toBe(false);
    expect(readyToOffer(history, 10 + POLITICS_RULES.daysBetweenOffers)).toBe(true);
  });

  it('remembers when he last offered and how often he was turned down', () => {
    let voss = createCouncillorVoss();
    voss = recordOffer(voss, 'marta-shop', 5, false);
    voss = recordOffer(voss, 'marta-shop', 12, false);
    expect(voss.offers['marta-shop']).toEqual({ lastOfferDay: 12, refusals: 2 });
    voss = recordOffer(voss, 'marta-shop', 19, true);
    expect(voss.offers['marta-shop']).toEqual({ lastOfferDay: 19, refusals: 2 });
  });
});

describe("the owner's decision", () => {
  it('an owner with nothing wrong never sells, whatever the price', () => {
    expect(desperation(fine)).toBe(0);
    expect(scoreSellOffer(800, fine).sell).toBe(0);
    expect(scoreSellOffer(800, { ...fine, money: 0 }).sell).toBe(0);
  });

  it('gets more desperate with each kind of trouble', () => {
    const worse = [
      { ...fine, timesPunished: 1 },
      { ...fine, timesPunished: 1, trustInPolice: 0.2 },
      { ...fine, timesPunished: 1, trustInPolice: 0.2, inDebt: true },
      { ...fine, timesPunished: 1, trustInPolice: 0.2, inDebt: true, stuckWrecked: true },
    ];
    const scores = worse.map(desperation);
    for (let i = 1; i < scores.length; i++) expect(scores[i]).toBeGreaterThan(scores[i - 1]);
  });

  it('fear of the gang stops growing after a few punishments', () => {
    expect(desperation({ ...fine, timesPunished: 10 })).toBe(desperation({ ...fine, timesPunished: 3 }));
  });

  it('is more tempted by a bigger offer, and less tempted the more money they already have', () => {
    const troubled = { ...fine, timesPunished: 2, trustInPolice: 0.2 };
    expect(scoreSellOffer(800, troubled).sell).toBeGreaterThan(scoreSellOffer(320, troubled).sell);
    expect(scoreSellOffer(320, { ...troubled, money: 5000 }).sell).toBeLessThan(scoreSellOffer(320, troubled).sell);
  });

  it('a ruined, broke owner is more likely to sell than to keep the shop', () => {
    const ruined: OwnerSituation = { money: 0, stuckWrecked: true, inDebt: true, timesPunished: 3, trustInPolice: 0 };
    const scores = scoreSellOffer(160, ruined);
    expect(scores.sell).toBeGreaterThan(scores.keep);
  });

  it('a single robbery is not enough to make a struggling owner likely to sell', () => {
    const scores = scoreSellOffer(320, { ...fine, money: 20, timesPunished: 1 });
    expect(scores.sell / (scores.sell + scores.keep)).toBeLessThan(0.1);
  });
});
