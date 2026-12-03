import { describe, expect, it } from 'vitest';
import { savingsOf } from './bankSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import { checkWorld } from './healthChecks';
import { PLAYER_ID } from './people';
import { askForJob, businessesOwnedBy, jobAnswer, leaveJob, PLAYER_START_TOWN, playerOf, withPlayer, workplaceOf } from './playerActions';
import { tutorialWorld } from './tutorialWorld';
import { hiringLine, staffRoom, wageToOffer, wantsToHire, WORK_RULES } from './workSimulation';
import { createWorldState, endDay, type MarketDayEvent, type WorldState } from './world';
import { runWorld } from './worldRunner';
import { buildingById } from '../world/worldMap';

/** A tutorial world with the player in it. */
const newGame = (seed = 1): WorldState => withPlayer(tutorialWorld(seed));

/** A food shop in the world, made to be doing well and hiring: a week of good profits and nobody on the staff. */
function hiringShop(world: WorldState): { world: WorldState; shop: FoodMarketState } {
  const id = Object.keys(world.markets)
    .sort()
    .find((m) => world.markets[m].kind === 'shop' && world.markets[m].ownerId !== PLAYER_ID)!;
  const shop: FoodMarketState = {
    ...world.markets[id],
    wrecked: false,
    workers: [],
    profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3),
  };
  // Anyone who worked there is out of work now.
  const people = { ...world.people };
  for (const w of world.markets[id].workers) people[w.personId] = { ...people[w.personId], role: 'unemployed' };
  return { world: { ...world, people, markets: { ...world.markets, [id]: shop } }, shop };
}

describe('the player joining the world', () => {
  it('arrives like anyone coming of age: no money, no job, in their starting town', () => {
    const world = newGame();
    expect(playerOf(world)).toMatchObject({ role: 'unemployed', bank: 0, townId: PLAYER_START_TOWN, jailedUntil: null, notoriety: 0 });
    expect(savingsOf(world, PLAYER_ID)).toBe(0);
    expect(checkWorld(world)).toEqual([]);
  });

  it('takes a room in a home with space, or sleeps rough if there is none', () => {
    const player = playerOf(newGame());
    if (player.homeId) expect(buildingById(player.homeId)).toMatchObject({ kind: 'home', townId: PLAYER_START_TOWN });
    else expect(player.homeless).toBe(true);
  });

  it('is added once: a world with the player already is left as it is', () => {
    const world = newGame();
    expect(withPlayer(world)).toBe(world);
  });

  it("can't start in a town the world doesn't have", () => {
    expect(() => withPlayer(tutorialWorld(1), 'nowhere')).toThrow();
  });
});

describe('asking for work', () => {
  it('a business doing well, with room, takes the player on at the wage it would offer anyone', () => {
    const { world, shop } = hiringShop(newGame());
    // The same thing the owner decides at the end of the day.
    expect(wantsToHire(shop, world.day, staffRoom(buildingById(shop.buildingId)))).toBe(true);
    expect(jobAnswer(world, shop.id)).toEqual({ hired: true, wage: wageToOffer(shop) });
  });

  it('hires the player at once: on the staff, a worker, and in the news', () => {
    const { world, shop } = hiringShop(newGame());
    const result = askForJob(world, shop.id);
    expect(result.answer.hired).toBe(true);
    expect(workplaceOf(result.world, PLAYER_ID)?.id).toBe(shop.id);
    expect(playerOf(result.world).role).toBe('worker');
    expect(result.world.events.at(-1)).toMatchObject({ type: 'job', change: 'hired', workerId: PLAYER_ID, marketId: shop.id });
    expect(checkWorld(result.world)).toEqual([]);
  });

  it('pays the player at the end of the day like any other worker, and the money still adds up', () => {
    const { world, shop } = hiringShop(newGame());
    const hired = askForJob(world, shop.id).world;
    const ended = endDay(hired);
    const day = ended.events.find((e): e is MarketDayEvent => e.type === 'market-day' && e.marketId === shop.id)!;
    expect(day.wages).toBe(wageToOffer(shop));
    expect(workplaceOf(ended.world, PLAYER_ID)?.id).toBe(shop.id);
    expect(checkWorld(ended.world)).toEqual([]);
  });

  it('turns the player away for the same reasons it would turn anyone away', () => {
    const { world, shop } = hiringShop(newGame());
    const withShop = (changes: Partial<FoodMarketState>): WorldState => ({ ...world, markets: { ...world.markets, [shop.id]: { ...shop, ...changes } } });
    const answer = (w: WorldState) => jobAnswer(w, shop.id);

    expect(answer(withShop({ wrecked: true }))).toEqual({ hired: false, reason: 'wrecked' });
    expect(answer(withShop({ profitHistory: [hiringLine() * 3] }))).toEqual({ hired: false, reason: 'too-new' });
    expect(answer(withShop({ profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(0) }))).toEqual({ hired: false, reason: 'not-earning' });

    const room = staffRoom(buildingById(shop.buildingId));
    const others = Object.keys(world.people).filter((id) => id !== PLAYER_ID && world.people[id].role === 'unemployed');
    const staff = others.slice(0, room).map((personId) => ({ personId, wage: WORK_RULES.minimumWage, hiredDay: world.day - 30 }));
    const full = withShop({ workers: staff });
    for (const w of staff) full.people[w.personId] = { ...full.people[w.personId], role: 'worker' };
    expect(answer(full)).toEqual({ hired: false, reason: 'no-room' });

    if (room > 1) {
      const justHired = withShop({ workers: [{ personId: others[0], wage: WORK_RULES.minimumWage, hiredDay: world.day }] });
      expect(answer(justHired)).toEqual({ hired: false, reason: 'just-hired' });
    }

    const notorious = { ...world, people: { ...world.people, [PLAYER_ID]: { ...playerOf(world), notoriety: 100 } } };
    expect(answer(notorious)).toEqual({ hired: false, reason: 'notorious' });
    const jailed = { ...world, people: { ...world.people, [PLAYER_ID]: { ...playerOf(world), jailedUntil: world.day + 3 } } };
    expect(answer(jailed)).toEqual({ hired: false, reason: 'jailed' });
  });

  it('a refusal changes nothing', () => {
    const { world, shop } = hiringShop(newGame());
    const closed = { ...world, markets: { ...world.markets, [shop.id]: { ...shop, wrecked: true } } };
    const result = askForJob(closed, shop.id);
    expect(result.answer).toEqual({ hired: false, reason: 'wrecked' });
    expect(result.world).toBe(closed);
  });

  it('someone already working there is told so', () => {
    const { world, shop } = hiringShop(newGame());
    const hired = askForJob(world, shop.id).world;
    expect(jobAnswer(hired, shop.id)).toEqual({ hired: false, reason: 'works-here' });
  });

  it('taking a new job means leaving the old one', () => {
    let { world, shop } = hiringShop(newGame());
    world = askForJob(world, shop.id).world;
    // A second shop, also hiring.
    const second = Object.keys(world.markets)
      .sort()
      .find((id) => id !== shop.id && world.markets[id].kind === 'shop')!;
    world = {
      ...world,
      markets: { ...world.markets, [second]: { ...world.markets[second], wrecked: false, workers: [], profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3) } },
    };
    for (const w of tutorialWorld(1).markets[second].workers) world.people[w.personId] = { ...world.people[w.personId], role: 'unemployed' };
    const result = askForJob(world, second);
    expect(result.events.map((e) => e.change)).toEqual(['left', 'hired']);
    expect(workplaceOf(result.world, PLAYER_ID)?.id).toBe(second);
    expect(result.world.markets[shop.id].workers.some((w) => w.personId === PLAYER_ID)).toBe(false);
    expect(checkWorld(result.world)).toEqual([]);
  });
});

describe('leaving a job', () => {
  it('walks out of the business and is out of work', () => {
    const { world, shop } = hiringShop(newGame());
    const left = leaveJob(askForJob(world, shop.id).world);
    expect(left.events).toEqual([expect.objectContaining({ change: 'left', workerId: PLAYER_ID, marketId: shop.id })]);
    expect(workplaceOf(left.world, PLAYER_ID)).toBeNull();
    expect(playerOf(left.world).role).toBe('unemployed');
    expect(checkWorld(left.world)).toEqual([]);
  });

  it('with no job, nothing happens', () => {
    const world = newGame();
    expect(leaveJob(world).world).toBe(world);
  });
});

describe('the world never chooses for the player', () => {
  // Left alone for a year, the player is never hired, recruited, moved, or sold anything.
  for (const seed of [1, 2, 3]) {
    it(`in tutorial world ${seed}, over a year, with every health check passing`, () => {
      const report = runWorld(newGame(seed), 365, { snapshotEvery: 365 });
      expect(report.problems).toEqual([]);
      const player = playerOf(report.world);
      expect(player.role).toBe('unemployed');
      expect(player.townId).toBe(PLAYER_START_TOWN);
      expect(businessesOwnedBy(report.world, PLAYER_ID)).toEqual([]);
      expect(Object.values(report.world.property).some((p) => p.ownerId === PLAYER_ID)).toBe(false);
      expect(Object.values(report.world.gangs).some((g) => g.memberIds.includes(PLAYER_ID))).toBe(false);
      expect(Object.values(report.world.councils).some((c) => c.staff.some((w) => w.personId === PLAYER_ID))).toBe(false);
    }, 30_000);
  }

  it('in the full world the game plays, over two months', () => {
    const report = runWorld(withPlayer(createWorldState(7)), 60, { snapshotEvery: 60 });
    expect(report.problems).toEqual([]);
    expect(playerOf(report.world)).toMatchObject({ role: 'unemployed', townId: PLAYER_START_TOWN });
  }, 60_000);

  it('a working player can still be let go, by the same rules as anyone', () => {
    let { world, shop } = hiringShop(newGame());
    world = askForJob(world, shop.id).world;
    // The shop starts losing money, and the owner's savings won't cover the wages.
    world = {
      ...world,
      markets: { ...world.markets, [shop.id]: { ...world.markets[shop.id], cash: 0, rent: 1000, profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(-50) } },
      people: { ...world.people, [shop.ownerId]: { ...world.people[shop.ownerId], bank: 0 } },
      banks: Object.fromEntries(Object.entries(world.banks).map(([id, b]) => [id, { ...b, accounts: Object.fromEntries(Object.entries(b.accounts).filter(([p]) => p !== shop.ownerId)) }])),
    };
    const ended = endDay(world);
    expect(ended.events).toContainEqual(expect.objectContaining({ type: 'job', change: 'fired', workerId: PLAYER_ID }));
    expect(playerOf(ended.world).role).toBe('unemployed');
  });
});
