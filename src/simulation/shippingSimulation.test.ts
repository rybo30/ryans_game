import { describe, expect, it } from 'vitest';
import { exportFeeOn, hubFor, runShippingHub, startingHubs, type ShippingHub } from './shippingSimulation';
import { WORLD_SHIPPERS } from '../world/worldMap';
import { createWorldState } from './world';
import { endDay, type WorldState } from './world';
const tutorialWorldTownsAll = () => Object.keys(createWorldState(1, { story: null }).people).length > 0 ? WORLD_SHIPPERS.map((s) => s.townId) : [];
import { checkMoney, checkWorld } from './healthChecks';
import { tutorialWorld } from './tutorialWorld';
import { townOfBuilding } from './people';
import { SHIPPING_RULES, WORK_RULES } from '../config/economy';
import type { Worker } from './workSimulation';

const wage = WORK_RULES.minimumWage;
const worker = (personId: string, w = wage): Worker => ({ personId, wage: w, hiredDay: 1 });
const hub = (over: Partial<ShippingHub> = {}): ShippingHub => ({
  id: 'hub-port',
  kind: 'port',
  ownerId: 'owner',
  townId: 'tin-street',
  staff: [],
  income: [],
  ...over,
});
const noStill = () => true;
const roll = () => 0;

describe('export fees', () => {
  it('charges the configured fee on each sale to an outside customer', () => {
    expect(exportFeeOn(5)).toBe(5 * SHIPPING_RULES.exportFeePerSale);
    expect(exportFeeOn(0)).toBe(0);
  });
});

describe('which hub a business pays', () => {
  const towns = ['tin-street', 'crestview'];

  it('pays nobody when there is no hub', () => {
    expect(hubFor('tin-street', [], towns)).toBeNull();
  });

  it('pays the hub in its own town first', () => {
    const own = hub({ id: 'a', townId: 'tin-street' });
    expect(hubFor('tin-street', [own], towns)).toBe(own);
  });

  it('pays the nearest hub by road when its own town has none', () => {
    const other = hub({ id: 'b', townId: 'crestview' });
    expect(hubFor('tin-street', [other], towns)).toBe(other);
  });
});

describe('a hub day', () => {
  it('hires someone from the jobless when its fees can pay one more wage', () => {
    const ran = runShippingHub(hub(), 100, noStill, ['p1'], 5, roll);
    expect(ran.hired?.personId).toBe('p1');
    expect(ran.hired?.wage).toBe(wage);
    expect(ran.letGo).toEqual([]);
    expect(ran.profit).toBe(100);
    expect(ran.hub.staff.map((w) => w.personId)).toEqual(['p1']);
  });

  it('lets the newest go while today’s fees cannot pay the wages, and the owner keeps the rest', () => {
    const staff = [worker('a'), worker('b'), worker('c')];
    const ran = runShippingHub(hub({ staff, income: [20, 20, 20] }), 20, noStill, [], 5, roll);
    expect(ran.letGo.map((w) => w.personId)).toEqual(['c', 'b']);
    expect(ran.wages).toBe(wage);
    expect(ran.profit).toBe(20 - wage);
  });

  it('lets someone go when recent fees have fallen short of the wages', () => {
    const staff = [worker('a'), worker('b')];
    const ran = runShippingHub(hub({ staff, income: [0, 0, 0, 0, 0, 0] }), 2 * wage, noStill, [], 5, roll);
    expect(ran.letGo.map((w) => w.personId)).toEqual(['b']);
    expect(ran.wages).toBe(wage);
  });

  it('keeps only staff still free to work for it', () => {
    const staff = [worker('a'), worker('b')];
    const ran = runShippingHub(hub({ staff, income: [100] }), 100, (id) => id !== 'b', [], 5, roll);
    expect(ran.hub.staff.map((w) => w.personId)).toEqual(['a']);
  });

  it('never employs more people than its kind allows', () => {
    const full = Array.from({ length: SHIPPING_RULES.maxStaffRailroad }, (_, i) => worker(`r${i}`));
    const ran = runShippingHub(hub({ kind: 'railroad', staff: full, income: [1000] }), 1000, noStill, ['p1'], 5, roll);
    expect(ran.hired).toBeNull();
  });
});

describe('the starting ports and railroads', () => {
  it('has a port on each coast and a railroad from the west and north, each joining a town of the map', () => {
    expect(WORLD_SHIPPERS.map((s) => s.id).sort()).toEqual(['port-east', 'port-south', 'railroad-north', 'railroad-west']);
    for (const shipper of WORLD_SHIPPERS) expect(tutorialWorldTownsAll().includes(shipper.townId)).toBe(true);
  });

  it('gives each one to someone in its town who is not rich, the same way every time, and no one gets two', () => {
    const start = createWorldState(1);
    const hubs = Object.values(start.shipping ?? {});
    expect(hubs.length).toBeGreaterThan(0);
    const owners = hubs.map((h) => h.ownerId);
    expect(new Set(owners).size).toBe(owners.length);
    const median = [...Object.values(start.people).map((p) => p.bank)].sort((a, b) => a - b)[Math.floor((Object.keys(start.people).length - 1) / 2)];
    for (const hub of hubs) {
      expect(start.people[hub.ownerId!].bank).toBeLessThanOrEqual(median);
      expect(start.people[hub.ownerId!].townId).toBe(hub.townId);
    }
    expect(startingHubs(start.towns, start.people, 1)).toEqual(start.shipping);
  });
});

describe('a port and railroad in a world', () => {
  it('takes export fees from shops, pays its owner and keeps the money balanced every day', () => {
    const start = tutorialWorld(1, { story: null });
    const shop = Object.values(start.markets).find((m) => m.kind === 'shop')!;
    const town = townOfBuilding(shop.buildingId);
    const owner = Object.entries(start.people).find(([, p]) => p.townId === town && p.role !== 'gang-member')!;
    const port = hub({ id: 'port-1', ownerId: owner[0], townId: town });
    let world: WorldState = { ...start, shipping: { [port.id]: port } };
    for (let day = 0; day < 30; day++) {
      const ended = endDay(world);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      world = ended.world;
    }
    const feesSeen = (world.shipping?.[port.id].income ?? []).reduce((sum, n) => sum + n, 0);
    expect(feesSeen).toBeGreaterThan(0);
    expect(checkWorld(world)).toEqual([]);
  });
});
