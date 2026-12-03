import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { buyBusiness, withPlayer } from '../simulation/playerActions';
import { setPrice } from '../simulation/management';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { hiringLine, WORK_RULES } from '../simulation/workSimulation';
import type { WorldState } from '../simulation/world';
import { businessLine, businessMenu, manageReply, priceMenu, readManageChoice, runMenu, wageMenu } from './manageMenu';

function ownShop(): { world: WorldState; id: string } {
  let world = withPlayer(tutorialWorld(1));
  const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
  world = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], wrecked: false, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3) } } };
  world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100_000 } } };
  return { world: buyBusiness(world, id).world, id };
}

describe('the running menus', () => {
  it('list only businesses the player owns outright', () => {
    expect(runMenu(withPlayer(tutorialWorld(1)))).toBeNull();
    const { world, id } = ownShop();
    const menu = runMenu(world)!;
    expect(menu.choices.map((c) => readManageChoice(c.id))).toEqual([{ kind: 'pick', marketId: id }, { kind: 'done' }]);
  });

  it("offer a shop's price, wages and staff, and every choice reads back", () => {
    const { world, id } = ownShop();
    const kinds = businessMenu(world, id).choices.map((c) => readManageChoice(c.id)?.kind);
    expect(kinds).toContain('price-menu');
    expect(kinds).toContain('wage-menu');
    expect(kinds.at(-1)).toBe('done');
    for (const menu of [priceMenu(world, id), wageMenu(world, id)]) {
      for (const c of menu.choices) expect(readManageChoice(c.id)).not.toBeNull();
    }
    expect(readManageChoice(priceMenu(world, id).choices.at(-2)!.id)).toEqual({ kind: 'price', marketId: id, price: null });
    expect(readManageChoice('sell|keep')).toBeNull();
  });

  it('say how it is run, and what changed', () => {
    const { world, id } = ownShop();
    const set = setPrice(world, id, 7).world;
    expect(businessLine(set, id)).toContain('Price 7');
    expect(businessLine(set, id)).toContain('(yours)');
    expect(manageReply(set, { kind: 'price', marketId: id, price: 7 }, { done: true })).toBe('The price is now 7 coins, and it stays there.');
    expect(manageReply(set, { kind: 'hire', marketId: id }, { done: false, reason: 'nobody-looking' })).toContain('Nobody in town');
  });
});
