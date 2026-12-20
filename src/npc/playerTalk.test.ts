import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { askForJob, joinTheirGang, withPlayer, type JobRefusal } from '../simulation/playerActions';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { hiringLine, WORK_RULES } from '../simulation/workSimulation';
import type { WorldState } from '../simulation/world';
import {
  approachChoices,
  buyReplyLines,
  demandCutReplyLines,
  demandReplyLines,
  forceSaleReplyLines,
  offerChoices,
  panicLines,
  payChoices,
  termChoices,
  extortReplyLines,
  jobReplyLines,
  leaveReplyLines,
  mobUpReplyLines,
  NEVER_MIND,
  readPlayerTalkChoice,
  robReplyLines,
  threatChoices,
} from './playerTalk';

const world = withPlayer(tutorialWorld(1));
const shopId = Object.keys(world.markets)
  .sort()
  .find((id) => world.markets[id].kind === 'shop')!;
const ownerId = world.markets[shopId].ownerId;
const nobody = Object.keys(world.people).find((id) => id !== PLAYER_ID && !Object.values(world.markets).some((m) => m.ownerId === id))!;
const kinds = (choices: { id: string }[]) => choices.map((c) => readPlayerTalkChoice(c.id));

/** The world with that shop hiring, and the player working there. */
function workingThere(): WorldState {
  // (2026-12-10: a shop hires while the meals it sells need more workers; see chainEngine.ts. This one needs three.)
  const shop = { ...world.markets[shopId], wrecked: false, workers: [], profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3), handled: 45 };
  const people = { ...world.people };
  for (const w of world.markets[shopId].workers) people[w.personId] = { ...people[w.personId], role: 'unemployed' };
  return askForJob({ ...world, people, markets: { ...world.markets, [shopId]: shop } }, shopId).world;
}

describe('walking up to someone', () => {
  it('offers Talk, Threaten, Mob up and Never mind to anyone', () => {
    expect(kinds(approachChoices(world, nobody))).toEqual([{ kind: 'talk' }, { kind: 'threaten' }, { kind: 'mob-up' }, { kind: 'never-mind' }]);
  });

  it('a business owner can also be asked for work, or told the player is quitting', () => {
    expect(kinds(approachChoices(world, ownerId))).toContainEqual({ kind: 'ask-job', marketId: shopId });
    const working = kinds(approachChoices(workingThere(), ownerId));
    expect(working).toContainEqual({ kind: 'leave-job', marketId: shopId });
    expect(working).not.toContainEqual({ kind: 'ask-job', marketId: shopId });
  });

  it('a player running with a gang is offered no work', () => {
    const inGang = joinTheirGang(world, Object.values(world.gangs)[0].memberIds[0]).world;
    expect(kinds(approachChoices(inGang, ownerId))).not.toContainEqual({ kind: 'ask-job', marketId: shopId });
    expect(kinds(threatChoices(inGang, ownerId)!)).not.toContainEqual({ kind: 'demand-job', marketId: shopId });
  });
});

describe('threatening someone', () => {
  it('a business owner is asked what for: a job or cash', () => {
    expect(kinds(threatChoices(world, ownerId)!)).toEqual([
      { kind: 'demand-job', marketId: shopId },
      { kind: 'extort', marketId: shopId },
      { kind: 'demand-cut', marketId: shopId },
      { kind: 'force-sale', marketId: shopId },
      { kind: 'never-mind' },
    ]);
  });

  it('anyone else is simply robbed', () => {
    expect(threatChoices(world, nobody)).toBeNull();
  });
});

describe('reading choices', () => {
  it("other choices (a starter creature, a menu) aren't read as the player's", () => {
    expect(readPlayerTalkChoice('fire-starter')).toBeNull();
    expect(readPlayerTalkChoice('cancel')).toBeNull();
    expect(readPlayerTalkChoice(NEVER_MIND)).toEqual({ kind: 'never-mind' });
  });
});

describe('what people say', () => {
  it('a hire names the wage', () => {
    expect(jobReplyLines({ hired: true, wage: 9 }, shopId)[0]).toContain('9 coins a day');
    expect(demandReplyLines({ hired: true, wage: 9 }, shopId)[0]).toContain('9 coins a day');
  });

  it('every refusal has an answer', () => {
    const reasons: JobRefusal[] = ['works-here', 'owns-it', 'jailed', 'notorious', 'wrecked', 'no-room', 'no-work', 'too-new', 'just-hired', 'not-earning'];
    for (const reason of reasons) expect(jobReplyLines({ hired: false, reason }, shopId)[0].length).toBeGreaterThan(0);
    for (const reason of ['same-gang', 'own-business', 'too-soon', 'nothing-to-take'] as const) {
      expect(robReplyLines({ done: false, reason })[0].length).toBeGreaterThan(0);
      expect(extortReplyLines({ done: false, reason })[0].length).toBeGreaterThan(0);
    }
    for (const reason of ['same-gang', 'in-a-gang', 'not-free', 'not-the-type', 'unwilling'] as const) {
      expect(mobUpReplyLines({ kind: 'no', reason }, null)[0].length).toBeGreaterThan(0);
    }
    expect(leaveReplyLines().length).toBeGreaterThan(0);
  });

  it("says how much was taken, and the gang's cut", () => {
    expect(robReplyLines({ done: true, amount: 41, gangCut: 20 }).join(' ')).toMatch(/41 coins.*20 coins of it is the gang's/);
  });
});

describe('making an offer', () => {
  it('a business owner can be offered money for the business, or a share of it', () => {
    expect(kinds(approachChoices(world, ownerId))).toContainEqual({ kind: 'offer' });
    expect(kinds(approachChoices(world, nobody))).not.toContainEqual({ kind: 'offer' });
    expect(kinds(offerChoices(world, ownerId))).toEqual([{ kind: 'buy', marketId: shopId }, { kind: 'buy-share', marketId: shopId }, { kind: 'never-mind' }]);
    expect(offerChoices(world, ownerId)[0].label).toMatch(/^Buy the shop \(\d+ coins\)$/);
  });

  it('every answer has words', () => {
    for (const reason of ['own-business', 'not-for-sale', 'too-new', 'wrecked', 'not-earning', 'already-partner', 'shares-full', 'cannot-afford'] as const) {
      expect(buyReplyLines({ done: false, reason }, shopId, true)[0].length).toBeGreaterThan(0);
      expect(demandCutReplyLines({ refused: true, reason }, shopId)[0].length).toBeGreaterThan(0);
    }
    expect(buyReplyLines({ done: true, price: 300 }, shopId, false)[0]).toContain('300 coins');
    expect(forceSaleReplyLines({ gaveIn: false, chance: 0.2 }, shopId).length).toBeGreaterThan(0);
    expect(forceSaleReplyLines({ gaveIn: true, price: 150 }, shopId)[0]).toContain('150 coins');
  });
});

describe('paying for a business', () => {
  it('offers cash or a loan with each down payment, then how long to take', () => {
    expect(kinds(payChoices(world, shopId, false))).toEqual([
      { kind: 'pay-cash', marketId: shopId, share: false },
      { kind: 'loan-down', marketId: shopId, share: false, downPercent: 10 },
      { kind: 'loan-down', marketId: shopId, share: false, downPercent: 25 },
      { kind: 'loan-down', marketId: shopId, share: false, downPercent: 50 },
      { kind: 'never-mind' },
    ]);
    expect(kinds(termChoices(world, shopId, true, 25))).toEqual([
      { kind: 'loan', marketId: shopId, share: true, downPercent: 25, termDays: 30 },
      { kind: 'loan', marketId: shopId, share: true, downPercent: 25, termDays: 60 },
      { kind: 'loan', marketId: shopId, share: true, downPercent: 25, termDays: 90 },
      { kind: 'never-mind' },
    ]);
    expect(termChoices(world, shopId, false, 10)[0].label).toMatch(/^Over 30 days: \d+ coins? a day/);
  });
});

describe('a creature power near a shop', () => {
  it('the owner hands it all over', () => {
    expect(panicLines({ done: true, amount: 60, gangCut: 0 })[0]).toBe('FINE! FINE! Take everything!');
    expect(panicLines({ done: true, amount: 60, gangCut: 0 }).join(' ')).toContain('60 coins');
  });
});

describe('talking to the owner of a creature business', () => {
  it("offers its service: Knuckles puts you in his pit", async () => {
    const { tutorialWorld } = await import('../simulation/tutorialWorld');
    const { withPlayer } = await import('../simulation/playerActions');
    const { approachChoices, readPlayerTalkChoice } = await import('./playerTalk');
    const world = withPlayer(tutorialWorld(7), 'crestview');
    const pit = Object.values(world.markets).find((m) => m.kind === 'pit')!;
    const choice = approachChoices(world, pit.ownerId).find((c) => c.id.startsWith('service:'))!;
    expect(readPlayerTalkChoice(choice.id)).toEqual({ kind: 'service', service: 'fights' });
    expect(readPlayerTalkChoice('service:nonsense')).toBeNull();
  });
});
