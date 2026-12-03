import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { buyBusiness, withPlayer } from '../simulation/playerActions';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { WORK_RULES, hiringLine } from '../simulation/workSimulation';
import { offerId, type WorldState } from '../simulation/world';
import { bidMenu, readSellChoice, sellMenu, sellReplyLine } from './sellMenu';

/** The player owning a going shop, with one rich neighbour. */
function owner(): { world: WorldState; id: string; buyer: string } {
  let world = withPlayer(tutorialWorld(1));
  const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
  world = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], wrecked: false, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3) } } };
  world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100_000 } } };
  world = buyBusiness(world, id).world;
  const buyer = Object.keys(world.people).sort().find((p) => p !== PLAYER_ID && world.people[p].role !== 'officer')!;
  world = { ...world, people: { ...world.people, [buyer]: { ...world.people[buyer], bank: 50_000 } } };
  return { world, id, buyer };
}

describe('the sell menus', () => {
  it('offers nothing to someone who owns nothing', () => {
    expect(sellMenu(withPlayer(tutorialWorld(1)))).toBeNull();
  });

  it('lists offers first, then what the player holds, then never mind; every choice reads back', () => {
    const { world, id, buyer } = owner();
    const offered: WorldState = { ...world, offers: { [offerId(buyer, id)]: { buyerId: buyer, marketId: id, price: 700, day: world.day, untilDay: world.day + 2 } } };
    const menu = sellMenu(offered)!;
    expect(menu.choices.map((c) => readSellChoice(c.id)?.kind)).toEqual(['offer', 'holding', 'keep']);
    expect(menu.choices[0].label).toContain('700 coins');
    expect(readSellChoice(menu.choices[1].id)).toEqual({ kind: 'holding', marketId: id });
    expect(readSellChoice('talk|whatever')).toBeNull();
  });

  it('shows the bids, and words a sale', () => {
    const { world, id } = owner();
    const menu = bidMenu(world, id)!;
    const bid = readSellChoice(menu.choices[0].id);
    expect(bid?.kind).toBe('bid');
    expect(menu.choices.at(-1)!.label).toBe('Keep it');
    expect(sellReplyLine(world, world, id, { done: true, buyerId: (bid as { buyerId: string }).buyerId, price: 900, loanPaid: 50 })).toMatch(/^Sold the shop in .+ for 900 coins\. The bank took 50 coins/);
    expect(sellReplyLine(world, world, id, { done: false, reason: 'offer-lapsed' })).toContain('lapsed');
  });
});
