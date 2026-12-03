import { describe, expect, it } from 'vitest';
import { buildingsForSale, buyBuilding, setRent } from '../simulation/landlord';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldState } from '../simulation/world';
import { BUILDINGS_PER_PAGE, buildingList, buildingPayMenu, buildingReply, buildingSaleReply, buildingTermMenu, myBuildingMenu, myBuildingsMenu, readBuildingChoice, rentReply, sellBuildingMenu } from './buildingMenu';

function world(): WorldState {
  const w = withPlayer(createWorldState(3));
  const banks = Object.fromEntries(Object.entries(w.banks).map(([id, b]) => [id, { ...b, vault: b.vault + 10_000 }]));
  return { ...w, banks, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], bank: 50_000 } } };
}

describe('the building menus', () => {
  it('list a page at a time, and every choice reads back', () => {
    const w = world();
    const townId = w.towns.find((t) => buildingsForSale(w, t).length > BUILDINGS_PER_PAGE)!;
    const first = buildingList(w, townId, 0)!;
    const picks = first.choices.map((c) => readBuildingChoice(c.id));
    expect(picks.filter((c) => c?.kind === 'pick')).toHaveLength(BUILDINGS_PER_PAGE);
    expect(picks).toContainEqual({ kind: 'list', townId, page: 1 });
    expect(picks.at(-1)).toEqual({ kind: 'done' });
    const buildingId = (picks[0] as { buildingId: string }).buildingId;
    const pay = buildingPayMenu(w, buildingId)!;
    expect(pay.choices.map((c) => readBuildingChoice(c.id)?.kind)).toEqual(['buy', 'down', 'down', 'down', 'list']);
    const terms = buildingTermMenu(w, buildingId, 10)!;
    for (const c of terms.choices) expect(readBuildingChoice(c.id)).not.toBeNull();
    expect(readBuildingChoice('run|done')).toBeNull();
  });

  it('say what happened', () => {
    const w = world();
    const b = buildingsForSale(w, w.towns[0])[0];
    const bought = buyBuilding(w, b.buildingId, 100);
    expect(buildingReply(w, b.buildingId, bought.outcome)).toContain('is yours');
    expect(buildingReply(w, b.buildingId, { done: false, reason: 'not-covered' })).toContain("rent wouldn't cover");
    expect(buildingPayMenu(bought.world, b.buildingId)).toBeNull();
  });

  it("list the player's buildings, and set a tenant's rent", () => {
    const w = world();
    expect(myBuildingsMenu(w)).toBeNull();
    const shop = w.towns.flatMap((t) => buildingsForSale(w, t)).find((b) => b.marketId !== null)!;
    const owned = buyBuilding(w, shop.buildingId, 100).world;
    const list = myBuildingsMenu(owned)!;
    expect(readBuildingChoice(list.choices[0].id)).toEqual({ kind: 'own', buildingId: shop.buildingId });
    const menu = myBuildingMenu(owned, shop.buildingId);
    const rents = menu.choices.map((c) => readBuildingChoice(c.id));
    expect(rents.filter((c) => c?.kind === 'rent')).toHaveLength(5);
    expect(rents.at(-2)).toEqual({ kind: 'sell-menu', buildingId: shop.buildingId });
    expect(rents.at(-1)).toEqual({ kind: 'mine', page: 0 });
    const sell = sellBuildingMenu(owned, shop.buildingId);
    for (const c of sell.choices) expect(readBuildingChoice(c.id)).not.toBeNull();
    expect(readBuildingChoice(sell.choices.at(-1)!.id)).toEqual({ kind: 'own', buildingId: shop.buildingId });
    expect(readBuildingChoice('prop|take|ada@tin-street/building-1-2')).toEqual({ kind: 'take', offerId: 'ada@tin-street/building-1-2' });
    expect(buildingSaleReply(owned, { done: false, reason: 'offer-lapsed' })).toContain('lapsed');
    const raised = setRent(owned, shop.buildingId, 200);
    expect(rentReply(raised.world, shop.buildingId, raised.outcome)).toContain("You can't be serious");
  });
});
