import { describe, expect, it } from 'vitest';
import { bankruptMenu, businessMenu } from '../npc/manageMenu';
import { savingsOf } from './bankSimulation';
import { BANKRUPTCY_RULES, bankruptcyRefusal, isBanned, isInsolvent } from './bankruptcy';
import { checkMoney, checkWorld } from './healthChecks';
import { dailyRent } from './foodMarketSimulation';
import { declareBankruptcy } from './management';
import { PLAYER_ID } from './people';
import { buyBusiness, withPlayer } from './playerActions';
import { tutorialWorld } from './tutorialWorld';
import { hiringLine, WORK_RULES } from './workSimulation';
import { endDay, type WorldState } from './world';

/** The player owning a going shop in the tutorial world, with `savings` in their pocket and nothing in the banks. */
function ownShop(savings: number): { world: WorldState; id: string } {
  let world = withPlayer(tutorialWorld(1));
  const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
  world = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], wrecked: false, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3) } } };
  world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100_000 } } };
  world = buyBusiness(world, id).world;
  return { world: emptyAccounts(withBank(world, PLAYER_ID, savings), PLAYER_ID), id };
}

function withBank(world: WorldState, personId: string, bank: number): WorldState {
  return { ...world, people: { ...world.people, [personId]: { ...world.people[personId], bank } } };
}

/** Takes what someone holds in the banks out of their accounts, so only their pocket counts as savings. */
function emptyAccounts(world: WorldState, personId: string): WorldState {
  const banks = Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, accounts: Object.fromEntries(Object.entries(b.accounts).filter(([p]) => p !== personId)) }]));
  return { ...world, banks };
}

/** Puts a shop's till deep in debt. */
function inDebt(world: WorldState, id: string, cash: number): WorldState {
  return { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], cash } } };
}

describe('when a business can be declared bankrupt', () => {
  it("only when it is in debt and the owner's savings can't cover the debt", () => {
    const { world, id } = ownShop(50);
    const savings = savingsOf(world, PLAYER_ID);
    expect(bankruptcyRefusal(world.markets[id], savings)).toBe('not-in-debt');
    const covered = inDebt(world, id, -savings);
    expect(bankruptcyRefusal(covered.markets[id], savings)).toBe('can-cover');
    const insolvent = inDebt(world, id, -(savings + 500));
    expect(isInsolvent(insolvent.markets[id], savings)).toBe(true);
    expect(bankruptcyRefusal(insolvent.markets[id], savings)).toBeNull();
  });

  it("never for a bank: a failing bank is taken on by someone else", () => {
    const { world } = ownShop(0);
    const bank = Object.values(world.markets).find((m) => m.kind === 'bank');
    if (!bank) return; // the tutorial town may have no bank of its own
    expect(bankruptcyRefusal({ ...bank, cash: -100_000 }, 0)).toBe('bank');
  });

  it('the business menu offers it only when it can be declared', () => {
    const { world, id } = ownShop(50);
    expect(businessMenu(world, id).choices.map((c) => c.label)).not.toContain('Declare bankruptcy');
    const insolvent = inDebt(world, id, -5_000);
    expect(businessMenu(insolvent, id).choices.map((c) => c.label)).toContain('Declare bankruptcy');
    const menu = bankruptMenu(insolvent, id);
    expect(menu.line).toContain('owes 5000 coins');
    expect(menu.line).toContain(`${BANKRUPTCY_RULES.banDays} days`);
  });
});

describe('declaring bankruptcy', () => {
  it('marks the business; it closes at the end of the day, and a second declaration is refused', () => {
    const { world, id } = ownShop(50);
    const insolvent = inDebt(world, id, -5_000);
    const declared = declareBankruptcy(insolvent, id);
    expect(declared.outcome).toEqual({ done: true });
    expect(declared.world.markets[id]).toMatchObject({ bankruptcyDeclared: true });
    expect(declareBankruptcy(declared.world, id).outcome).toEqual({ done: false, reason: 'already-declared' });
    expect(businessMenu(declared.world, id).choices.map((c) => c.label)).not.toContain('Declare bankruptcy');
  });

  it("is refused for someone else's business", () => {
    const { world } = ownShop(50);
    const theirs = Object.keys(world.markets).find((m) => world.markets[m].ownerId !== PLAYER_ID && world.markets[m].kind === 'shop')!;
    expect(declareBankruptcy(world, theirs).outcome).toEqual({ done: false, reason: 'not-yours' });
  });

  it('at the end of the day the savings go to the creditors, the rest is written off, and the owner is banned for a while', () => {
    const savings = 50;
    const { world, id } = ownShop(savings);
    const debt = 5_000;
    const indebt = inDebt(world, id, -debt);
    const declared = declareBankruptcy(indebt, id).world;
    const { world: next, money } = endDay(declared);

    expect(next.markets[id]).toBeUndefined();
    const closed = next.events.filter((e) => e.type === 'shop-closed' && e.marketId === id);
    expect(closed).toHaveLength(1);
    // The till had already taken the savings toward its debt earlier in the day, so most or all of it is written off.
    const [event] = closed as Array<{ bankrupt?: boolean; writtenOff?: number; debt: number }>;
    expect(event.bankrupt).toBe(true);
    expect(event.writtenOff ?? 0).toBeGreaterThan(0);
    expect(event.writtenOff ?? 0).toBeLessThanOrEqual(event.debt);
    expect(next.debtsForgiven ?? 0).toBe((world.debtsForgiven ?? 0) + (event.writtenOff ?? 0));
    expect(next.people[PLAYER_ID].bankruptUntil).toBeGreaterThan(world.day);
    expect(isBanned(next.people[PLAYER_ID], next.day)).toBe(true);
    // Money is exact for the day: the written-off part is counted in debtsForgiven, so nothing is created or lost.
    expect(checkMoney(declared, next, money)).toBeNull();
    expect(checkWorld(next)).toEqual([]);
  }, 120_000);

  it('an NPC whose shop fails goes bankrupt too, with no debt passed on to them to work off', () => {
    const { world } = ownShop(0);
    // (An owner with no other business: since 2026-12-10 another shop's profits would keep them afloat.)
    const ownsOne = (ownerId: string) => Object.values(world.markets).filter((m) => m.ownerId === ownerId).length === 1;
    const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop' && world.markets[m].ownerId !== PLAYER_ID && ownsOne(world.markets[m].ownerId))!;
    const owner = world.markets[id].ownerId;
    // Deep enough in debt to fail on its own (see hasFailed), with the owner's savings at nothing.
    const sinking = inDebt(emptyAccounts(withBank(world, owner, 0), owner), id, -dailyRent(world.markets[id]) * 100);
    // The councillor made an offer for it yesterday, so he isn't offering again today: this is about the shop failing, not a
    // buyout (which a dice roll might otherwise accept).
    const failing = {
      ...sinking,
      politicians: Object.fromEntries(
        Object.entries(sinking.politicians).map(([pid, p]) => [pid, { ...p, offers: { ...p.offers, [id]: { lastOfferDay: sinking.day - 1, refusals: 0 } } }]),
      ),
    };
    const { world: next, money } = endDay(failing);

    expect(next.markets[id]).toBeUndefined();
    expect(checkMoney(failing, next, money)).toBeNull();
    const closed = next.events.find((e) => e.type === 'shop-closed' && e.marketId === id);
    // The owner had nothing to pay with, so the whole debt is written off, not passed to them.
    expect(closed).toMatchObject({ bankrupt: true, writtenOff: closed?.type === 'shop-closed' ? closed.debt : -1 });
    expect(next.people[owner].bankruptUntil).toBeDefined();
    expect(checkWorld(next)).toEqual([]);
  }, 120_000);
});
