import { describe, expect, it } from 'vitest';
import { presidentMenu, presidentTaxesMenu, presidentTaxMenu, readPresidentChoice, setPlayerTax } from '../npc/presidentMenu';
import type { BusinessKind, FoodMarketState } from './foodMarketSimulation';
import { totalMoney } from './healthChecks';
import { PLAYER_ID, type PersonState } from './people';
import { withPlayer } from './playerActions';
import { boomingKinds, presidentsTaxes, PRESIDENT_TAX_RULES, shareOut, spendWelfare, taxesDue, taxesInForce, withTax } from './presidentTaxes';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from './world';

const market = (kind: BusinessKind, profits: number[], extra: Partial<FoodMarketState> = {}) => ({ kind, ownerId: `${kind}-owner`, wrecked: false, profitHistory: profits, ...extra }) as FoodMarketState;
const markets = { s1: market('shop', [10, 10]), s2: market('shop', [10, 10]), s3: market('shop', [10, 10]), bank: market('bank', [60, 100]), pit: market('pit', [-20]) };

describe('special taxes', () => {
  it('can only be put on kinds doing extra well, and lapse when they no longer are', () => {
    expect(boomingKinds(markets).map((k) => k.kind)).toEqual(['bank']);
    expect(withTax({}, 'bank', 20, markets)).toEqual({ bank: 20 });
    expect(withTax({}, 'shop', 20, markets)).toBeNull();
    expect(withTax({}, 'bank', 95, markets)).toBeNull();
    expect(withTax({ bank: 20 }, 'bank', 0, markets)).toEqual({});
    expect(taxesInForce({ bank: 20 }, markets)).toEqual({ bank: 20 });
    expect(taxesInForce({ bank: 20 }, { ...markets, bank: market('bank', [1]) })).toEqual({});
  });

  it('are a share of the day’s profit; a loss or a wreck pays nothing', () => {
    expect(taxesDue({ bank: 20, pit: 20 }, markets)).toEqual([{ ownerId: 'bank-owner', due: 20 }]);
    expect(taxesDue({ bank: 20 }, { bank: { ...markets.bank, wrecked: true } })).toEqual([]);
  });

  it('give the President a quarter and the people the rest', () => {
    expect(shareOut(100)).toEqual({ kept: 25, welfare: 75 });
    expect(shareOut(3)).toEqual({ kept: 0, welfare: 3 });
  });

  it('are set harder by the ruthless, who leave their own business out', () => {
    const boss = (ruthlessness: number) => ({ traits: { ambition: 1, ruthlessness, nerve: 0 } }) as PersonState;
    expect(presidentsTaxes('x', boss(0), markets)).toEqual({ bank: 10 });
    expect(presidentsTaxes('x', boss(1), markets)).toEqual({ bank: 30 });
    expect(presidentsTaxes('bank-owner', boss(1), markets)).toEqual({});
    expect(presidentsTaxes('bank-owner', boss(0), markets)).toEqual({ bank: 10 });
  });
});

describe('welfare', () => {
  const savings = Object.fromEntries([['hungry', 0], ...Array.from({ length: 19 }, (_, i) => [`p${String(i).padStart(2, '0')}`, 100 + i])]) as Record<string, number>;
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);

  it('feeds the hungry, then goes to jobs if work is short, in the towns that need it', () => {
    const spent = spendWelfare(100, savings, 5, { a: { jobless: 3, openings: 5 }, b: { jobless: 1, openings: 5 }, c: { jobless: 4, openings: 0 } });
    expect(spent.payments).toEqual({ hungry: 5 + PRESIDENT_TAX_RULES.overAMeal });
    expect(spent.need).toBe('jobs');
    expect(spent.grants.a).toBeGreaterThan(spent.grants.b);
    expect(spent.grants.c).toBeUndefined();
    expect(sum(spent.payments) + sum(spent.grants) + spent.left).toBe(100);
  });

  it('is a daily allowance for the poorer half when work is not short, and keeps what does not share out', () => {
    const spent = spendWelfare(47, savings, 5, { a: { jobless: 0, openings: 5 } });
    expect(spent.need).toBe('allowance');
    expect(Object.keys(spent.payments)).toHaveLength(10);
    expect(spent.payments.p18).toBeUndefined();
    expect(sum(spent.payments) + spent.left).toBe(47);
    expect(spendWelfare(3, { a: 50, b: 50, c: 50, d: 50, e: 50, f: 50, g: 50, h: 50 }, 5, {})).toMatchObject({ payments: {}, left: 3, need: null });
  });
});

describe('a President in office', () => {
  /** A world some way in, with the player as President. */
  const start = (): WorldState => {
    let world = withPlayer(createWorldState(2));
    for (let i = 0; i < 12; i++) world = endDay(world).world;
    return { ...world, president: { id: PLAYER_ID, since: 1 } };
  };

  it('taxes from the menu; the owners pay, the President gets their cut, and no money is made or lost', () => {
    const world = start();
    const kind = boomingKinds(world.markets)[0].kind;
    expect(presidentMenu(world, { id: 'b', label: 'Back' }).choices[0].label).toBe('Set special taxes');
    expect(presidentTaxMenu(world, kind).choices.map((c) => readPresidentChoice(c.id)?.kind)).toEqual(['tax', 'tax', 'tax', 'taxes']);
    const set = setPlayerTax(world, kind, 30);
    expect(set.world.president?.taxes).toEqual({ [kind]: 30 });
    expect(presidentTaxesMenu(set.world).choices[0].label).toContain('(taxed 30%)');
    expect(setPlayerTax({ ...world, president: { id: 'someone', since: 1 } }, kind, 30).note).toBe("You can't tax that.");
    let taxed = set.world;
    let plain = world;
    for (let i = 0; i < 3; i++) [taxed, plain] = [endDay(taxed).world, endDay(plain).world];
    expect(taxed.president!.raised).toBeGreaterThan(0);
    expect(Math.abs(taxed.president!.kept! - taxed.president!.raised! / 4)).toBeLessThanOrEqual(3);
    expect(totalMoney(taxed) - totalMoney(world)).toBe(totalMoney(plain) - totalMoney(world));
  });

  it('sets them alone every few days when it is an NPC, and it makes the news', () => {
    const world = start();
    const mayor = Object.keys(world.politicians)[0];
    let now: WorldState = { ...world, president: { id: mayor, since: 1 } };
    const events = [];
    while (now.day <= 20) {
      const ended = endDay(now);
      now = ended.world;
      events.push(...ended.events);
    }
    const news = events.find((e) => e.type === 'special-taxes')!;
    expect(news).toBeDefined();
    expect(describeWorldEvent(news, () => 'Ada')).toMatch(/President Ada is taxing the profits of: .*%/);
    expect(describeWorldEvent(news, () => 'you')).toMatch(/^You are taxing/);
    expect(Object.keys(now.president!.taxes!).length).toBeGreaterThan(0);
  });
});
