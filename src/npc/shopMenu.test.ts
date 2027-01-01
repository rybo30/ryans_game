import { describe, expect, it } from 'vitest';
import { ITEM_IDS, ITEMS } from '../creatures/items';
import { withPlayer } from '../simulation/playerActions';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { readShopChoice, shopMenu } from './shopMenu';

describe('the counter', () => {
  const world = withPlayer(tutorialWorld(1));
  const sold = (counter: 'store' | 'pit') => shopMenu(world, counter).choices.map((c) => readShopChoice(c.id)).filter((i) => i !== null);

  it('every item is sold at one of the two, and only there', () => {
    expect([...sold('store'), ...sold('pit')].sort()).toEqual([...ITEM_IDS].sort());
    expect(sold('pit').every((i) => ITEMS[i!].soldAt === 'pit')).toBe(true);
  });

  it('ends with leaving, and lists what was just bought first', () => {
    const menu = shopMenu(world, 'store', 'Thanks.', 'patch');
    expect(menu.choices[0].label).toContain('Patch · 12 coins · heals 15');
    expect(readShopChoice(menu.choices.at(-1)!.id)).toBeNull();
    expect(menu.choices).toHaveLength(sold('store').length + 1);
  });
});
