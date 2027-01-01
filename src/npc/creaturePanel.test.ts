import { describe, expect, it } from 'vitest';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { createVet } from '../simulation/vetSimulation';
import { buyCreatureReply, buyReply, creaturePanel, sellReply, useReply, vetReply } from './creaturePanel';

describe('the creatures panel', () => {
  const base = withPlayer(createWorldState(3));
  const world = {
    ...base,
    people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], creatures: [{ speciesId: 'dragon', level: 6, attack: 6, health: 0, exp: 2 }] } },
  };

  it('lists the party on one line each, with health and experience as bars', () => {
    const panel = creaturePanel(world, null);
    expect(panel.summary[0]).toBe('Party 1/6');
    const line = panel.sections[0].lines[0];
    expect(line).toBe(`!! 1  Dragon         Lv  6  knocked out   XP ${'█'.repeat(3)}${'░'.repeat(5)} 2/6`);
    expect(panel.summary[1]).toContain('no vet anywhere near here');
  });

  it('draws a healthy creature with a full health bar', () => {
    const healthy = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], creatures: [{ speciesId: 'dragon', level: 4, attack: 5, health: 4, exp: 0 }] } } };
    expect(creaturePanel(healthy, null).sections[0].lines[0]).toBe(`1  Dragon         Lv  4  HP ${'█'.repeat(8)} 4/4   XP ${'░'.repeat(8)} 0/4`);
  });

  it('points a player with no creatures to Marta', () => {
    expect(creaturePanel(base, null).sections[0].lines[0]).toContain('Marta');
  });

  it('offers the nearest vet from anywhere, saying how far it is and what that costs', () => {
    // (A vet in the first shop of the first town, run by its owner.)
    const shop = Object.values(world.markets).find((m) => m.kind !== 'vet')!;
    const own = townOfBuilding(shop.buildingId);
    const withVet = { ...world, markets: { ...Object.fromEntries(Object.entries(world.markets).filter(([, m]) => m.kind !== 'vet')), 'test-vet': createVet('test-vet', shop.ownerId, 8, shop.buildingId) } };
    expect(creaturePanel(withVet, own).summary[1]).toMatch(/heals every creature for .*\(V\)/);
    const without = withVet.towns.find((t) => t !== own);
    if (without) {
      const line = creaturePanel(withVet, null, 'main', 0, undefined, without).summary[1];
      expect(line).toContain('Nearest vet');
      expect(line).toMatch(/towns? away/);
    }
    expect(creaturePanel(withVet, null, 'main', 0, undefined, own).footer).toContain('V vet');
  });

  it('offers Marta when no vet is open anywhere', () => {
    const noVets = { ...world, markets: Object.fromEntries(Object.entries(world.markets).filter(([, m]) => m.kind !== 'vet')) };
    const line = creaturePanel(noVets, null, 'main', 0, undefined, 'tin-street').summary[1];
    expect(line).toContain('Marta in Tin Street');
    expect(creaturePanel(noVets, null, 'main', 0, undefined, 'tin-street').footer).toContain('V vet');
  });

  it('says why the vet could not help', () => {
    expect(vetReply(world, { done: false, reason: 'all-well' })).toContain('fine shape');
    expect(vetReply(world, { done: false, reason: 'out-of-town' })).toContain('no vet anywhere near here');
  });

  it('shows what the player carries, and only the keys that work here', () => {
    const carrying = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], items: { 'fire-food': 2, revive: 1 } } } };
    const panel = creaturePanel(carrying, null);
    expect(panel.sections[1].lines[0]).toBe('Fire food ×2 · Revive ×1');
    expect(panel.footer).toBe('L lead the fight (then a number) · K kennel · U items · C close');
    expect(creaturePanel(world, null).sections[1].lines[0]).toContain('Nothing yet');
  });

  it('says what happened at the store, and with medicine and revives', () => {
    expect(buyReply(world, { done: false, item: 'medicine', reason: 'cannot-afford' })).toBe("Medicine costs 20 coins, and you don't have it.");
    expect(useReply({ done: false, item: 'revive', reason: 'none-left' })).toContain('no Revive');
    expect(useReply({ done: true, item: 'revive', index: 0, creature: { speciesId: 'dragon', level: 6, attack: 6, health: 3 } })).toContain('3/6');
  });

  it('says what happened trading creatures at the store', () => {
    expect(sellReply({ done: false, reason: 'last-creature' })).toContain('last creature');
    expect(sellReply({ done: true, storeId: 'x', onDisplay: false, creature: { speciesId: 'rhino', level: 4, attack: 4, health: 4 }, price: 10 })).toContain('Rhino (earth), level 4 for 10 coins');
    expect(sellReply({ done: true, storeId: 'x', onDisplay: true, creature: { speciesId: 'rhino', level: 50, attack: 50, health: 50 }, price: 14250 })).toContain('14250 coins when somebody buys it');
    expect(buyCreatureReply({ done: false, reason: 'cannot-afford', price: 50 })).toBe("That one costs 50 coins, and you don't have it.");
  });

  it('shows the main page when there is no creature store here', () => {
    expect(creaturePanel(world, null, 'sell').sections[0].title).toBe('Your party');
  });
});
