import { describe, expect, it } from 'vitest';
import { buildingsInWorld } from '../world/worldMap';
import { createMedia, MEDIA_RULES } from '../simulation/mediaSimulation';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { cleanPlayerName } from '../simulation/playerMedia';
import { createWorldState, type WorldState } from '../simulation/world';
import { mediaMenu, mediaReply, readMediaChoice } from './mediaMenu';

/** A world with one media company, and the player with a bad name and some savings. */
function setUp(): { world: WorldState; townId: string; companyId: string } {
  const start = withPlayer(createWorldState(3));
  const used = new Set(Object.values(start.markets).map((m) => m.buildingId));
  const townId = start.towns.find((t) => buildingsInWorld(t, start.built ?? {}).some((b) => b.kind === 'storefront' && !used.has(b.id)))!;
  const front = buildingsInWorld(townId, start.built ?? {}).find((b) => b.kind === 'storefront' && !used.has(b.id))!;
  const ownerId = Object.keys(start.people).sort().find((id) => id !== PLAYER_ID && start.people[id].townId === townId)!;
  const companyId = `${townId}-media-1`;
  const world: WorldState = {
    ...start,
    markets: { ...start.markets, [companyId]: createMedia(companyId, ownerId, 8, front.id) },
    people: { ...start.people, [PLAYER_ID]: { ...start.people[PLAYER_ID], notoriety: 45, bank: 500 } },
  };
  return { world, townId, companyId };
}

describe('the clean-your-image menu', () => {
  it('says how bad the name is, and lists the media companies with their prices', () => {
    const { world, townId, companyId } = setUp();
    const menu = mediaMenu(world, townId)!;
    expect(menu.line).toContain('notoriety is 45, and nobody will hire you');
    expect(menu.line).toContain(`takes ${MEDIA_RULES.notorietyCleaned} off`);
    expect(menu.choices[0].label).toContain(`${world.markets[companyId].price} coins`);
    expect(readMediaChoice(menu.choices[0].id)).toEqual({ kind: 'clean', marketId: companyId });
    expect(readMediaChoice(menu.choices.at(-1)!.id)).toEqual({ kind: 'done' });
    expect(readMediaChoice('prop|done')).toBeNull();
  });

  it('has nothing to offer in a county with no media company', () => {
    const { world, companyId } = setUp();
    const { [companyId]: _gone, ...markets } = world.markets;
    expect(mediaMenu({ ...world, markets }, world.towns[0])).toBeNull();
  });

  it('tells the player how it went', () => {
    const { world, companyId } = setUp();
    const done = cleanPlayerName(world, companyId);
    expect(mediaReply(world, companyId, done.outcome)).toContain(`Notoriety 45 to ${45 - MEDIA_RULES.notorietyCleaned}`);
    const broke = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 0 } } };
    expect(mediaReply(broke, companyId, cleanPlayerName(broke, companyId).outcome)).toContain("Reputations aren't cheap");
  });
});
