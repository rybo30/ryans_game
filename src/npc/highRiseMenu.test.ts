import { describe, expect, it } from 'vitest';
import { doorMenu, floorsMenu, FLOORS_PER_PAGE, highRiseOf, highRiseUnits, homeMenu, readStorefrontChoice, storefrontMenu, storefrontPayMenu } from './storefrontMenu';
import { signWithFloors } from './buildingLabels';
import { createWorldState, type WorldState } from '../simulation/world';
import { withPlayer } from '../simulation/playerActions';
import { buildingsIn, floorUnitId, floorUnits } from '../world/worldMap';

/** A world where an empty storefront has floors up to `top`. */
function withFloors(top: number): { world: WorldState; baseId: string } {
  const start = withPlayer(createWorldState(3));
  const fronted = new Set(Object.values(start.markets).map((m) => m.buildingId));
  const base = start.towns.flatMap((t) => buildingsIn(t)).find((b) => b.kind === 'storefront' && !fronted.has(b.id))!;
  const built = { ...(start.built ?? {}) };
  for (let floor = 2; floor <= top; floor++) for (const u of floorUnits(base.id, floor)) built[u] = { day: 1 };
  return { world: { ...start, built }, baseId: base.id };
}

const read = (id: string) => readStorefrontChoice(id);

describe('walking up to a high-rise (the user, 2026-12-11)', () => {
  it('lists every storefront and home from the ground floor up, each opening its own menu', () => {
    const { world, baseId } = withFloors(3);
    expect(highRiseOf(world, baseId)).toBe(baseId);
    expect(highRiseOf(world, floorUnitId(baseId, 3))).toBe(baseId);
    const menu = floorsMenu(world, baseId);
    expect(menu.line).toMatch(/A 3-floor building in .+: 2 storefronts and 2 homes/);
    const labels = menu.choices.map((c) => c.label);
    expect(labels.slice(0, 4)).toEqual(['Floor 1: empty storefront', 'Floor 2, home A: empty', 'Floor 2, home B: empty', 'Floor 3: empty storefront']);
    expect(read(menu.choices[0].id)).toEqual({ kind: 'menu', buildingId: baseId });
    expect(read(menu.choices[1].id)).toEqual({ kind: 'home', buildingId: floorUnitId(baseId, 2, 'a') });
    expect(read(menu.choices[3].id)).toEqual({ kind: 'menu', buildingId: floorUnitId(baseId, 3) });
    expect(read(menu.choices.at(-1)!.id)).toEqual({ kind: 'done' });
  });

  it('names who runs each business and who lives in each home', () => {
    const { world, baseId } = withFloors(3);
    const market = Object.values(world.markets)[0];
    const [someone] = Object.keys(world.people).filter((id) => id !== market.ownerId && world.people[id].name);
    const unit = floorUnitId(baseId, 3);
    const home = floorUnitId(baseId, 2, 'b');
    const lived = {
      ...world,
      markets: { ...world.markets, [market.id]: { ...market, buildingId: unit } },
      people: { ...world.people, [someone]: { ...world.people[someone], homeId: home, homeless: false } },
    };
    const labels = floorsMenu(lived, baseId).choices.map((c) => c.label);
    expect(labels[3]).toMatch(/^Floor 3: .+, run by .+/);
    expect(labels[2]).toMatch(/^Floor 2, home B: home of .+/);
    expect(homeMenu(lived, home).line).toMatch(/Home B on floor 2 of a building in .+\. .+ lives here\./);
  });

  it('pages a tall building, with higher and lower floors', () => {
    const { world, baseId } = withFloors(9);
    const units = highRiseUnits(world, baseId);
    expect(units.length).toBe(1 + 4 * 2 + 4);
    const first = floorsMenu(world, baseId, 0);
    expect(first.line).toMatch(/page 1 of 2/);
    expect(first.choices.filter((c) => read(c.id)?.kind === 'menu' || read(c.id)?.kind === 'home').length).toBe(FLOORS_PER_PAGE);
    expect(first.choices.some((c) => c.label === 'Higher floors' && read(c.id)?.kind === 'floors')).toBe(true);
    const second = floorsMenu(world, baseId, 1);
    expect(second.choices.some((c) => c.label === 'Lower floors')).toBe(true);
    expect(second.choices.some((c) => c.label.startsWith('Floor 9'))).toBe(true);
  });

  it('every menu inside the building leads back to the floors, and a home can be bought', () => {
    const { world, baseId } = withFloors(3);
    const back = (menu: { choices: { id: string; label: string }[] }) => menu.choices.find((c) => c.label === 'Back to the floors');
    const upstairs = storefrontMenu(world, floorUnitId(baseId, 3));
    expect(upstairs.line).toMatch(/^Floor 3: An empty storefront/);
    expect(read(back(upstairs)!.id)).toEqual({ kind: 'floors', buildingId: baseId, page: 0 });
    expect(back(storefrontMenu(world, baseId))).toBeDefined();
    const home = homeMenu(world, floorUnitId(baseId, 2, 'a'));
    expect(back(home)).toBeDefined();
    const buy = home.choices.find((c) => c.label.startsWith('Buy this home'));
    expect(read(buy!.id)).toEqual({ kind: 'pay', buildingId: floorUnitId(baseId, 2, 'a') });
    const pay = storefrontPayMenu(world, floorUnitId(baseId, 2, 'a'))!;
    expect(pay.line).toMatch(/^Buying this home costs/);
    expect(read(pay.choices.at(-1)!.id)).toEqual({ kind: 'home', buildingId: floorUnitId(baseId, 2, 'a') });

    // A business on an upper floor gets the same way back.
    const market = Object.values(world.markets)[0];
    const moved = { ...world, markets: { ...world.markets, [market.id]: { ...market, buildingId: floorUnitId(baseId, 3) } } };
    expect(back(doorMenu(moved, floorUnitId(baseId, 3), () => false))).toBeDefined();
  });

  it('a building with no floors on top is no high-rise, and its menus stay as they were', () => {
    const { world, baseId } = withFloors(1);
    expect(highRiseOf(world, baseId)).toBeNull();
    expect(storefrontMenu(world, baseId).choices.some((c) => c.label === 'Back to the floors')).toBe(false);
  });

  it('signs show the floors', () => {
    expect(signWithFloors('Shop', 1)).toBe('Shop');
    expect(signWithFloors('Shop', 5)).toBe('Shop · 5F');
  });
});
