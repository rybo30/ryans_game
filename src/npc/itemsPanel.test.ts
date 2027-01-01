import { describe, expect, it } from 'vitest';
import { itemChoiceId, itemsPanelMenu, readItemChoice } from './itemsPanel';
import { approachChoices, goodsForSaleMenu, readPlayerTalkChoice } from './playerTalk';
import { withPlayer } from '../simulation/playerActions';
import { PLAYER_ID } from '../simulation/people';
import { tutorialWorld } from '../simulation/tutorialWorld';
import type { WorldState } from '../simulation/world';

const CREW = 'tin-street-crew';

function withItems(world: WorldState, items: Record<string, number>, goods: Record<string, number> = {}): WorldState {
  return { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], items, goods } } } as WorldState;
}

describe('the items panel', () => {
  it('every choice reads back as the choice that made it', () => {
    for (const c of [{ kind: 'use' as const, item: 'medicine' as const }, { kind: 'treat' as const }, { kind: 'treat' as const, index: 2 }, { kind: 'panel' as const }, { kind: 'info' as const, item: 'fire-food' as const }, { kind: 'good' as const, goodId: 'glow-serum' }, { kind: 'back' as const }]) {
      expect(readItemChoice(itemChoiceId(c))).toEqual(c);
    }
    expect(readItemChoice('item:use:fire-food')).toBeNull();
  });

  it('lists what the player carries, regular items and black-market goods, with usable ones marked', () => {
    const world = withItems(withPlayer(tutorialWorld(1)), { medicine: 2, 'fire-food': 1 }, { 'glow-serum': 1 });
    const menu = itemsPanelMenu(world);
    const labels = menu.choices.map((c) => c.label);
    expect(labels).toContain('Medicine ×2 (heals fully)');
    expect(labels).toContain('Fire food ×1 (for a fight)');
    expect(labels).toContain('Glow Serum ×1 (black market)');
    expect(readItemChoice(menu.choices.find((c) => c.label.startsWith('Medicine'))!.id)).toEqual({ kind: 'use', item: 'medicine' });
  });

  it('says so when the player carries nothing', () => {
    expect(itemsPanelMenu(withItems(withPlayer(tutorialWorld(1)), {})).line).toContain('not carrying anything');
  });
});

describe('buying black-market goods from a gang member', () => {
  it('any member of a gang with a stash offers "What have you got?"; nobody else does', () => {
    const base = withPlayer(tutorialWorld(1));
    const seller = base.gangs[CREW].memberIds.find((id) => id !== PLAYER_ID)!;
    const world = { ...base, gangs: { ...base.gangs, [CREW]: { ...base.gangs[CREW], stash: { 'glow-serum': 1 } } } };
    expect(approachChoices(world as WorldState, seller).map((c) => c.id)).toContain('goods');
    expect(approachChoices(base, seller).map((c) => c.id)).not.toContain('goods');
    const other = base.gangs[CREW].memberIds.find((id) => id !== seller && id !== PLAYER_ID);
    if (other) expect(approachChoices(world as WorldState, other).map((c) => c.id)).toContain('goods');
    const outsider = Object.keys(base.people).find((id) => id !== PLAYER_ID && !Object.values(base.gangs).some((g) => g.memberIds.includes(id)))!;
    expect(approachChoices(world as WorldState, outsider).map((c) => c.id)).not.toContain('goods');
  });

  it('the seller menu lists each good with its price, and reads back as a purchase', () => {
    const base = withPlayer(tutorialWorld(1));
    const seller = base.gangs[CREW].memberIds.find((id) => id !== PLAYER_ID)!;
    const world = { ...base, gangs: { ...base.gangs, [CREW]: { ...base.gangs[CREW], stash: { 'glow-serum': 2 } } } } as WorldState;
    const menu = goodsForSaleMenu(world, seller);
    expect(menu.choices[0].label).toBe('Glow Serum: 80 coins (2 left)');
    expect(readPlayerTalkChoice(menu.choices[0].id)).toEqual({ kind: 'buy-good', sellerId: seller, goodId: 'glow-serum' });
    expect(readPlayerTalkChoice('goods')).toEqual({ kind: 'goods' });
  });
});
