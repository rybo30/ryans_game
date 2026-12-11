import { describe, expect, it } from 'vitest';
import { developChoiceId, firmsMenu, floorsChoice, plotMenu, readDevelopChoice, developReply, type DevelopChoice } from './developMenu';
import { createBuilder } from '../simulation/constructionSimulation';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { canOnlyGrowUp, startDevelopment } from '../simulation/playerDevelop';
import { createWorldState, type WorldState } from '../simulation/world';
import { buildingsInWorld, countyOf, plotIsOpen, plotsIn, TOWNS } from '../world/worldMap';

/** A world with the player (with savings), a builder firm someone else runs, and a free plot in its county. */
function setUp(): { world: WorldState; townId: string; plotIndex: number; firmId: string } {
  const base = withPlayer(createWorldState(3));
  const storefront = base.towns
    .filter((t) => TOWNS[t].type !== 'rural' && plotsIn(t).length > 0)
    .flatMap((t) => buildingsInWorld(t, {}).filter((b) => b.kind === 'storefront' && !Object.values(base.markets).some((m) => m.buildingId === b.id)))[0];
  const firmId = `${storefront.townId}-builder-test`;
  const ownerId = Object.keys(base.people).find((id) => id !== PLAYER_ID)!;
  const world = {
    ...base,
    markets: { ...base.markets, [firmId]: createBuilder(firmId, ownerId, 10, storefront.id) },
    people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], bank: 100_000 } },
  };
  const townId = world.towns.find((t) => countyOf(t) === countyOf(storefront.townId) && plotsIn(t).some((_, i) => plotIsOpen(t, i, world.streets ?? {})))!;
  const plotIndex = plotsIn(townId).findIndex((_, i) => plotIsOpen(townId, i, world.streets ?? {}));
  return { world, townId, plotIndex, firmId };
}

describe('the develop menu', () => {
  it('reads back every choice it writes', () => {
    const choices: DevelopChoice[] = [
      { kind: 'plot', townId: 'ashford', plotIndex: 3 },
      { kind: 'firms', target: { kind: 'plot', townId: 'ashford', plotIndex: 3, use: 'shop' } },
      { kind: 'firms', target: { kind: 'floors', baseId: 'tin-street/shop-2' } },
      { kind: 'start', target: { kind: 'plot', townId: 'ashford', plotIndex: 0, use: 'home' }, firmId: 'ashford-builder-1' },
      { kind: 'start', target: { kind: 'floors', baseId: 'tin-street/shop-2' }, firmId: null },
      { kind: 'door', buildingId: 'tin-street/shop-2' },
      { kind: 'done' },
    ];
    for (const c of choices) expect(readDevelopChoice(developChoiceId(c))).toEqual(c);
    expect(readDevelopChoice('storefront|done')).toBeNull();
  });

  it('on a plot, offers a home and a storefront with their cost and rent, then the firms, soonest first', () => {
    const { world, townId, plotIndex, firmId } = setUp();
    const menu = plotMenu(world, townId, plotIndex);
    expect(menu.choices.map((c) => c.label)).toEqual([expect.stringMatching(/^A home \(\w+\): \d+ coins, \d+ a day in rent/), expect.stringMatching(/^A storefront \(\w+\): /), 'Never mind']);
    const firms = firmsMenu(world, { kind: 'plot', townId, plotIndex, use: 'home' });
    expect(firms.choices[0].id).toBe(developChoiceId({ kind: 'start', target: { kind: 'plot', townId, plotIndex, use: 'home' }, firmId }));
    expect(firms.choices.map((c) => c.label).slice(-2)).toEqual(['Back', 'Never mind']);
    expect(firms.line).toMatch(/paid as each goes in.* Who builds it\?$/);
  });

  it('says what started, and offers no floors where the town can still grow out', () => {
    const { world, townId, plotIndex, firmId } = setUp();
    const result = startDevelopment(world, { kind: 'plot', townId, plotIndex, use: 'home' }, firmId);
    expect(developReply(result.world, result.outcome)).toMatch(/builder firm starts work on a .* It's yours when it's done\./);
    const baseId = buildingsInWorld(townId, {}).find((b) => b.kind === 'storefront')?.id;
    if (baseId && !canOnlyGrowUp(world, townOfBuilding(baseId))) expect(floorsChoice(world, baseId)).toBeNull();
  });
});
