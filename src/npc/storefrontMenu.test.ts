import { describe, expect, it } from 'vitest';
import { businessPayMenu, businessTermMenu, doorMenu, readStorefrontChoice } from './storefrontMenu';
import { readBuildingChoice } from './buildingMenu';
import { createWorldState } from '../simulation/world';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { WORK_RULES } from '../simulation/workSimulation';

describe('walking up to a business door', () => {
  it('talks to the owner when they can be seen outdoors, and knocks when they can\'t', () => {
    const world = withPlayer(createWorldState(3));
    const market = Object.values(world.markets).find((m) => m.ownerId !== PLAYER_ID && m.kind !== 'bank');
    if (!market) throw new Error('no business to test');
    const has = (menu: { choices: { id: string }[] }, prefix: string) => menu.choices.some((c) => c.id.startsWith(prefix));

    expect(has(doorMenu(world, market.buildingId, () => true), 'storefront|talk|')).toBe(true);
    const away = doorMenu(world, market.buildingId, () => false);
    expect(has(away, 'storefront|talk|')).toBe(false);
    expect(has(away, 'storefront|knock|')).toBe(true);
  });

  it('always has something to buy the business for, whether or not the owner is there', () => {
    const world = withPlayer(createWorldState(3));
    // A business with a track record is for sale to the player, owner out or not.
    const market = Object.values(world.markets).find((m) => m.ownerId !== PLAYER_ID && m.kind !== 'bank');
    if (!market) throw new Error('no business to test');
    const proven = { ...world, markets: { ...world.markets, [market.id]: { ...market, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(10) /* a full track record (2026-12-07) */ } } };
    const menu = doorMenu(proven, market.buildingId, () => false);
    expect(menu.choices.some((c) => c.id.startsWith('storefront|paymenu|whole|'))).toBe(true);
  });

  it('says the business is the player\'s, and offers no talk, for their own business', () => {
    const world = withPlayer(createWorldState(3));
    const market = Object.values(world.markets)[0];
    const mine = { ...world, markets: { ...world.markets, [market.id]: { ...market, ownerId: PLAYER_ID } } };
    const menu = doorMenu(mine, market.buildingId, () => true);
    expect(menu.line).toMatch(/your business/);
    expect(menu.choices.some((c) => c.id.startsWith('storefront|talk|'))).toBe(false);
  });

  it('offers a bank loan when buying a business from its door, same as the talk menu', () => {
    const world = withPlayer(createWorldState(3));
    const market = Object.values(world.markets).find((m) => m.ownerId !== PLAYER_ID && m.kind !== 'bank');
    if (!market) throw new Error('no business to test');
    const proven = { ...world, markets: { ...world.markets, [market.id]: { ...market, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(10) /* a full track record (2026-12-07) */ } } };
    const door = doorMenu(proven, market.buildingId, () => false);
    const buy = door.choices.find((c) => c.id.startsWith('storefront|paymenu|whole|'));
    expect(buy).toBeDefined();
    const readId = readStorefrontChoice(buy!.id);
    expect(readId).toEqual({ kind: 'pay-menu', marketId: market.id, share: false });

    const pay = businessPayMenu(proven, market.id, false);
    expect(pay.choices.some((c) => c.id === `storefront|cash|whole|${market.id}`)).toBe(true);
    const loan = pay.choices.find((c) => c.label.startsWith('Bank loan, 10% down'));
    expect(loan).toBeDefined();
    const term = businessTermMenu(proven, market.id, false, 10);
    const over = term.choices.find((c) => c.label.startsWith('Over '));
    expect(over).toBeDefined();
    expect(readStorefrontChoice(over!.id)).toMatchObject({ kind: 'loan', marketId: market.id, share: false, downPercent: 10 });
  });

  it('reads back a talk choice', () => {
    expect(readStorefrontChoice('storefront|talk|marta')).toEqual({ kind: 'talk', personId: 'marta' });
  });
});

describe('the storefront menu choices', () => {
  it('reads back what it wrote, including a building id with slashes and dashes', () => {
    expect(readStorefrontChoice('storefront|open|tin-street/building-26-8|shop')).toEqual({
      kind: 'open',
      buildingId: 'tin-street/building-26-8',
      businessKind: 'shop',
    });
    expect(readStorefrontChoice('storefront|menu|tin-street/building-26-8')).toEqual({ kind: 'menu', buildingId: 'tin-street/building-26-8' });
    expect(readStorefrontChoice('storefront|done')).toEqual({ kind: 'done' });
  });

  it('refuses a kind it does not know, such as a bank', () => {
    expect(readStorefrontChoice('storefront|open|tin-street/building-26-8|bank')).toBeNull();
    expect(readStorefrontChoice('storefront|open|tin-street/building-26-8')).toBeNull();
  });

  it('leaves the building menus\' own choices alone', () => {
    expect(readStorefrontChoice('prop|pick|tin-street/building-26-8')).toBeNull();
    expect(readBuildingChoice('prop|pick|tin-street/building-26-8')).not.toBeNull();
  });
});

describe("a creature business's door", () => {
  it("offers its service first: the pit's fights, the vet's healing; a food shop has none", async () => {
    const { tutorialWorld } = await import('../simulation/tutorialWorld');
    const world = withPlayer(tutorialWorld(7), 'crestview');
    const pit = Object.values(world.markets).find((m) => m.kind === 'pit')!;
    const first = doorMenu(world, pit.buildingId, () => true).choices[0];
    expect(readStorefrontChoice(first.id)).toEqual({ kind: 'service', service: 'fights' });
    expect(first.label).toContain('pit');
    const shop = Object.values(world.markets).find((m) => m.kind === 'shop')!;
    expect(doorMenu(world, shop.buildingId, () => true).choices.some((c) => readStorefrontChoice(c.id)?.kind === 'service')).toBe(false);
  });

  it('reads back every service, and nothing else', async () => {
    const { doorServices } = await import('./storefrontMenu');
    for (const kind of ['vet', 'creatureStore', 'breeder', 'kennel', 'pit']) expect(doorServices(kind).length).toBeGreaterThan(0);
    expect(readStorefrontChoice('storefront|service|heal')).toEqual({ kind: 'service', service: 'heal' });
    expect(readStorefrontChoice('storefront|service|nonsense')).toBeNull();
  });
});
