import { describe, expect, it } from 'vitest';
import { checkWorld, totalMoney } from './healthChecks';
import { canSetPrice, hireByHand, letGoByHand, priceOptions, setPrice, setWage, staffByManager, usualPrice } from './management';
import { PLAYER_ID } from './people';
import { buyBusiness, sellTo, withPlayer } from './playerActions';
import { tutorialWorld } from './tutorialWorld';
import { hiringLine, WORK_RULES } from './workSimulation';
import { endDay, type WorldState } from './world';

/** The player owning a going shop in the tutorial world. */
function ownShop(): { world: WorldState; id: string } {
  let world = withPlayer(tutorialWorld(1));
  const id = Object.keys(world.markets).sort().find((m) => world.markets[m].kind === 'shop')!;
  world = { ...world, markets: { ...world.markets, [id]: { ...world.markets[id], wrecked: false, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3) } } };
  world = { ...world, people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], bank: 100_000 } } };
  return { world: buyBusiness(world, id).world, id };
}

/** Someone out of work in the shop's town, so there's always someone to hire. */
function withJobless(world: WorldState, id: string): WorldState {
  const townId = world.markets[id].buildingId.split('/')[0];
  const someone = Object.keys(world.people).sort().find((p) => p !== PLAYER_ID && world.people[p].townId === townId && world.people[p].role === 'worker' && !Object.values(world.markets).some((m) => m.workers.some((w) => w.personId === p)))
    ?? Object.keys(world.people).sort().find((p) => p !== PLAYER_ID && world.people[p].townId === townId && world.people[p].role === 'unemployed');
  if (!someone) throw new Error('nobody in town to make jobless');
  return { ...world, people: { ...world.people, [someone]: { ...world.people[someone], role: 'unemployed', notoriety: 0, jailedUntil: null } } };
}

describe('setting the price', () => {
  it('only for shops and luxury stores, in steps around the usual price; it takes effect at once', () => {
    const { world, id } = ownShop();
    expect(canSetPrice(world.markets[id])).toBe(true);
    const options = priceOptions(world.markets[id]);
    expect(options).toContain(usualPrice(world.markets[id]));
    const cheap = options[0];
    const set = setPrice(world, id, cheap).world;
    expect(set.markets[id]).toMatchObject({ price: cheap, setPrice: cheap });
    expect(setPrice(set, id, null).world.markets[id].setPrice).toBeUndefined();
  });

  it('holds through the days, whatever the manager would have done', () => {
    const { world, id } = ownShop();
    const steep = priceOptions(world.markets[id]).at(-1)!;
    let w = setPrice(world, id, steep).world;
    for (let day = 0; day < 10; day++) {
      w = endDay(w).world;
      expect(checkWorld(w)).toEqual([]);
      if (w.markets[id]?.ownerId === PLAYER_ID) expect(w.markets[id].price).toBe(steep);
    }
  }, 120_000);

  it("isn't for someone else's business", () => {
    const { world } = ownShop();
    const theirs = Object.keys(world.markets).find((m) => world.markets[m].ownerId !== PLAYER_ID && world.markets[m].kind === 'shop')!;
    expect(setPrice(world, theirs, 5).outcome).toEqual({ done: false, reason: 'not-yours' });
  });
});

describe('setting wages', () => {
  it('pays everyone the wage from today, and new hands are offered it', () => {
    const { world, id } = ownShop();
    const w = withJobless(world, id);
    const hired = hireByHand(w, id).world;
    const paid = setWage(hired, id, WORK_RULES.minimumWage + 3).world;
    expect(paid.markets[id].workers.every((x) => x.wage === WORK_RULES.minimumWage + 3)).toBe(true);
    expect(totalMoney(paid)).toBe(totalMoney(world));
    expect(setWage(paid, id, 3).outcome).toEqual({ done: true, wage: WORK_RULES.minimumWage });
    expect(setWage(paid, id, null).world.markets[id].setWage).toBeUndefined();
  });
});

describe('staffing by hand', () => {
  it('hires someone out of work in town, at the wage, and the manager stops hiring and letting go there', () => {
    const { world, id } = ownShop();
    const w = withJobless(setWage(world, id, WORK_RULES.minimumWage).world, id);
    const result = hireByHand(w, id);
    expect(result.outcome).toMatchObject({ done: true, wage: WORK_RULES.minimumWage });
    const personId = (result.outcome as { personId: string }).personId;
    expect(result.world.people[personId].role).toBe('worker');
    expect(result.world.markets[id].staffByHand).toBe(true);
    expect(checkWorld(result.world)).toEqual([]);
    const gone = letGoByHand(result.world, id);
    expect(gone.outcome).toMatchObject({ done: true, personId });
    expect(gone.world.people[personId].role).toBe('unemployed');
    expect(checkWorld(gone.world)).toEqual([]);
    expect(staffByManager(gone.world, id).world.markets[id].staffByHand).toBeUndefined();
  });

  it('runs out of room, and has nobody to let go when empty', () => {
    const { world, id } = ownShop();
    let w = world;
    for (let i = 0; i < 10; i++) {
      w = withJobless(w, id);
      const r = hireByHand(w, id);
      if (!r.outcome.done) {
        expect(r.outcome.reason).toBe('no-room');
        break;
      }
      w = r.world;
    }
    while (w.markets[id].workers.length > 0) w = letGoByHand(w, id).world;
    expect(letGoByHand(w, id).outcome).toEqual({ done: false, reason: 'nobody-to-let-go' });
  });

  it('settings go when the business changes hands', () => {
    const { world, id } = ownShop();
    const w = { ...setWage(setPrice(world, id, 9).world, id, 12).world };
    w.markets = { ...w.markets, [id]: { ...w.markets[id], staffByHand: true } };
    const buyer = Object.keys(w.people).sort().find((p) => p !== PLAYER_ID && w.people[p].role !== 'officer')!;
    const rich = { ...w, people: { ...w.people, [buyer]: { ...w.people[buyer], bank: 50_000 } } };
    const sold = sellTo(rich, id, buyer);
    expect(sold.outcome.done).toBe(true);
    expect(sold.world.markets[id]).not.toHaveProperty('setPrice');
    expect(sold.world.markets[id]).not.toHaveProperty('setWage');
    expect(sold.world.markets[id]).not.toHaveProperty('staffByHand');
  });
});
