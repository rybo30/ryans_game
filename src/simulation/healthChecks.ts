import { EXPERIENCE_RULES, experienceToLevel } from '../creatures/experience';
import { isItemId } from '../creatures/items';
import { BREEDER_RULES } from './breederSimulation';
import { MAX_PARTY_SIZE } from '../player/playerState';
/**
 * Health checks: everything that must always be true of a world, however
 * big it is and however long it has run. The world runner (worldRunner.ts)
 * checks every day, and the tests run many worlds for years. A problem here
 * means a bug in the rules, never "bad luck".
 */

import { BUILDING_LINE, isLuxuryLine } from '../world/industry';
import { STOREFRONT_CHAIN_KINDS as CHAIN_KINDS_IN_STOREFRONTS } from './openingRules';
import { JUSTICE_RULES } from './justiceSimulation';
import { isPlayer, ROLES } from './people';
import type { MoneyFlows, WorldState } from './world';
import { buildingById, floorsOf, floorUnits, plotIsOpen, readFloorsSiteId, readFloorUnitId, readPlotBuildingId, readStreetId, streetId, streetsLaidIn, TOWNS } from '../world/worldMap';

/** The clothing, tavern, coffee and other wants chains' businesses: all in storefronts. */
const STOREFRONT_CHAIN_KINDS: readonly string[] = CHAIN_KINDS_IN_STOREFRONTS;

/** All the money in the world: everyone's cash, the businesses' tills, the gangs' funds, the towns' food money, the councils' treasuries, and the banks' vaults and income not yet settled. (Accounts are what the banks owe their depositors, not more money.) */
export function totalMoney(world: WorldState): number {
  const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
  return (
    sum(Object.values(world.people).map((p) => p.bank)) +
    sum(Object.values(world.markets).map((m) => m.cash)) +
    sum(Object.values(world.gangs).map((g) => g.bank)) +
    sum(Object.values(world.spending)) +
    sum(Object.values(world.upkeep ?? {})) +
    (world.countyFund ?? 0) +
    sum(Object.values(world.councils).map((c) => c.treasury)) +
    sum(Object.values(world.banks).map((b) => b.vault + b.income)) -
    // Debts worked off or written off as bankruptcy: their coins were never there to count (2026-12-08).
    (world.debtsForgiven ?? 0) -
    // Coins printed by councils for food chains (quantitative easing): money added to the total on purpose, so it's left out here.
    (world.moneyPrinted ?? 0)
  );
}

/**
 * An average share of all the money there is: what each newborn, and each young person coming of age, is given, printed that
 * day and counted in WorldState.moneyPrinted (the user, 2026-12-23; it was 300 coins, 2026-12-10). So money per person holds
 * as the population grows, and with it spending and wages: 300 was less than most have, and thinned the money out.
 */
export function averageShare(world: WorldState): number {
  const all = totalMoney(world) + (world.moneyPrinted ?? 0) + (world.debtsForgiven ?? 0);
  return Math.max(0, Math.round(all / Math.max(1, Object.keys(world.people).length)));
}

/**
 * Checks one day's money: the world's total must have changed by exactly
 * what came in from outside, less what went out. Returns a problem, or null.
 */
export function checkMoney(before: WorldState, after: WorldState, money: MoneyFlows): string | null {
  const sum = (flows: Record<string, number>) => Object.values(flows).reduce((total, n) => total + n, 0);
  const expected = totalMoney(before) + sum(money.in) - sum(money.out);
  const actual = totalMoney(after);
  if (actual === expected) return null;
  return `money doesn't add up: expected ${expected} coins in the world, found ${actual} (${actual - expected > 0 ? '+' : ''}${actual - expected})`;
}

/** Everything wrong with a world, as plain sentences (empty if nothing is). */
export function checkWorld(world: WorldState): string[] {
  const problems: string[] = [];
  const problem = (text: string) => problems.push(text);
  const isPerson = (id: string) => world.people[id] !== undefined;
  const built = world.built ?? {};
  const townOf = (id: string) => id.split('/')[0];
  const isBuilding = (id: string) => {
    // A building on a plot is only there once it's been built.
    if (readPlotBuildingId(id) || readFloorUnitId(id)) return built[id] !== undefined;
    try {
      buildingById(id);
      return true;
    } catch {
      return false;
    }
  };

  // The world's towns.
  const inWorld = new Set(world.towns);
  for (const town of world.towns) if (!TOWNS[town]) problem(`the world includes ${town}, which isn't a town on the map`);
  if (world.towns.length === 0) problem('the world has no towns');

  // Streets towns have grown by: real growth streets of the world's towns, laid in order.
  const streets = world.streets ?? {};
  for (const [id, street] of Object.entries(streets)) {
    const where = readStreetId(id);
    if (!where) {
      problem(`${id} was laid, but isn't a street any town can grow by`);
      continue;
    }
    if (!inWorld.has(where.townId)) problem(`${id} was laid in ${where.townId}, which isn't in the world`);
    if (where.n > 1 && !streets[streetId(where.townId, where.n - 1)]) problem(`${id} was laid before the street before it`);
    if (!Number.isInteger(street.landPrice) || street.landPrice < 0) problem(`${id} sells its plots for ${street.landPrice}`);
  }

  // Buildings put up on plots: real plots in the world's towns, one to a plot, on a street that's there, built on a day that has been.
  const plotsTaken = new Set<string>();
  // (Floors on high-rises: on a building that's there, every floor below them built, and a whole floor at a time.)
  const isThere = (baseId: string) => (readPlotBuildingId(baseId) ? built[baseId] !== undefined : true);
  for (const [id, b] of Object.entries(built)) {
    const floor = readFloorUnitId(id);
    if (floor) {
      if (!inWorld.has(townOf(id))) problem(`${id} was built in ${townOf(id)}, which isn't in the world`);
      if (!isThere(floor.baseId)) problem(`${id} is a floor on ${floor.baseId}, which hasn't been built`);
      if (floorsOf(floor.baseId, built) < floor.floor) problem(`${id} was built, but a floor below it, or the rest of its floor, wasn't`);
      if (!Number.isInteger(b.day) || b.day < 0 || b.day > world.day) problem(`${id} was finished on day ${b.day}, which hasn't been`);
      continue;
    }
    const where = readPlotBuildingId(id);
    if (!where) {
      problem(`${id} was built, but isn't a building on any town's plot`);
      continue;
    }
    if (!inWorld.has(where.townId)) problem(`${id} was built in ${where.townId}, which isn't in the world`);
    const plot = `${where.townId}/${where.plotIndex}`;
    if (plotsTaken.has(plot)) problem(`${id} was built on a plot that already has a building`);
    if (!plotIsOpen(where.townId, where.plotIndex, streets)) problem(`${id} was built on a plot along a street that hasn't been laid`);
    plotsTaken.add(plot);
    if (!Number.isInteger(b.day) || b.day < 0 || b.day > world.day) problem(`${id} was finished on day ${b.day}, which hasn't been`);
  }
  // Building sites: on a free plot in the world, one to a plot, paid for by someone here, worked by a builder (or none yet).
  // (Or a street being laid: the town's next, one at a time.)
  const risingOn = new Set<string>();
  for (const [id, site] of Object.entries(world.sites ?? {})) {
    const where = readPlotBuildingId(id);
    const street = readStreetId(id);
    const floors = readFloorsSiteId(id);
    if (floors) {
      if (!inWorld.has(townOf(id))) problem(`${id} is going up in ${townOf(id)}, which isn't in the world`);
      if (!isThere(floors.baseId)) problem(`${id} is going up on ${floors.baseId}, which hasn't been built`);
      if (floors.from !== floorsOf(floors.baseId, built) + 1) problem(`${id} is going up, but isn't the building's next floors`);
      if (floorUnits(floors.baseId, floors.from).some((u) => built[u])) problem(`${id} is going up on floors already built`);
      if (risingOn.has(floors.baseId)) problem(`${id} is going up on a building that already has floors going up`);
      risingOn.add(floors.baseId);
    } else if (street) {
      if (!inWorld.has(street.townId)) problem(`${id} is being laid in ${street.townId}, which isn't in the world`);
      if (street.n !== streetsLaidIn(street.townId, streets) + 1) problem(`${id} is being laid, but isn't the town's next street`);
    } else if (!where) {
      problem(`${id} is a building site, but not on any town's plot`);
      continue;
    } else {
      if (!inWorld.has(where.townId)) problem(`${id} is a building site in ${where.townId}, which isn't in the world`);
      const plot = `${where.townId}/${where.plotIndex}`;
      if (plotsTaken.has(plot)) problem(`${id} is a building site on a plot that already has a building or a site`);
      if (!plotIsOpen(where.townId, where.plotIndex, streets)) problem(`${id} is a building site along a street that hasn't been laid`);
      plotsTaken.add(plot);
    }
    if (!isPerson(site.developerId)) problem(`${id} is being built for ${site.developerId}, who doesn't exist`);
    if (site.builderId !== null && world.markets[site.builderId]?.kind !== 'builder') problem(`${id} is being built by ${site.builderId}, which isn't a builder`);
    if (!Number.isInteger(site.loads) || !Number.isInteger(site.laid) || site.laid < 0 || site.laid >= site.loads) problem(`${id} has ${site.laid} of ${site.loads} loads laid`);
    if (!Number.isInteger(site.pricePerLoad) || site.pricePerLoad <= 0) problem(`${id} costs ${site.pricePerLoad} a load`);
  }

  // Gang wars: between two gangs that are here, each in one at a time.
  const fighting = new Set<string>();
  for (const [id, war] of Object.entries(world.wars ?? {})) {
    for (const g of [war.attackerId, war.defenderId, ...war.allies.attack.map((a) => a.gangId), ...war.allies.defend.map((a) => a.gangId)]) {
      if (fighting.has(g)) problem(`${g} is in the war ${id} and another, or on both its sides`);
      fighting.add(g);
    }
    if (!inWorld.has(war.townId)) problem(`${id} is fought in ${war.townId}, which isn't in the world`);
  }

  // People.
  for (const [id, p] of Object.entries(world.people)) {
    if (!ROLES.includes(p.role)) problem(`${id} has an unknown role "${p.role}"`);
    // A negative bank is a debt from a closed business, worked off on a county job (2026-12-08).
    if (!Number.isInteger(p.bank)) problem(`${id} has ${p.bank} coins`);
    if (p.homeless !== (p.homeId === null)) problem(`${id} is ${p.homeless ? 'homeless but has a home' : 'not homeless but has no home'}`);
    if (p.homeId && !isBuilding(p.homeId)) problem(`${id} lives in ${p.homeId}, which isn't on the map`);
    if (!inWorld.has(p.townId)) problem(`${id} belongs to ${p.townId}, which isn't one of the world's towns`);
    if (p.notoriety < 0 || p.notoriety > JUSTICE_RULES.maxNotoriety) problem(`${id} has notoriety ${p.notoriety}`);
    for (const [i, c] of [...(p.creatures ?? []), ...(p.kennel?.creatures ?? [])].entries()) {
      if (c.level < 1 || c.level > EXPERIENCE_RULES.maxLevel) problem(`${id}'s creature ${i} is level ${c.level}`);
      if (c.health < 0 || c.health > c.level) problem(`${id}'s creature ${i} has ${c.health} health at level ${c.level}`);
      if ((c.exp ?? 0) < 0 || ((c.exp ?? 0) >= experienceToLevel(c.level) && c.level < EXPERIENCE_RULES.maxLevel)) problem(`${id}'s creature ${i} has ${c.exp} experience at level ${c.level}`);
    }
    for (const [item, count] of Object.entries(p.items ?? {})) {
      if (!isItemId(item)) problem(`${id} carries an unknown item, "${item}"`);
      if (!Number.isInteger(count) || count < 1) problem(`${id} carries ${count} of ${item}`);
    }
    // Everyone carries at most 6; the rest board at a kennel (the player's may be held for them, at no kennel, until one opens).
    if ((p.creatures?.length ?? 0) > MAX_PARTY_SIZE) problem(`${id} carries ${p.creatures?.length} creatures, more than 6`);
    if (p.kennel) {
      if (p.kennel.creatures.length === 0) problem(`${id} has a kennel place with nothing boarded`);
      if (p.kennel.at === null ? !isPlayer(id) : world.markets[p.kennel.at]?.kind !== 'kennel') problem(`${id}'s creatures board at ${p.kennel.at}, which isn't a kennel`);
    }
    if (world.departed[id]) problem(`${id} has left town but is still here`);
  }

  // Shops, and who works at them.
  const employedAt = new Map<string, string>();
  const storefronts = new Map<string, string>();
  for (const [id, m] of Object.entries(world.markets)) {
    if (!isPerson(m.ownerId)) problem(`${id} is owned by ${m.ownerId}, who doesn't exist`);
    if (!isBuilding(m.buildingId)) problem(`${id} is in ${m.buildingId}, which isn't on the map`);
    else if (m.kind === 'shop' && buildingById(m.buildingId).kind !== 'storefront') problem(`${id} is a shop in a building that isn't a storefront`);
    else if (m.kind === 'farm' && buildingById(m.buildingId).kind !== 'farm') problem(`${id} is a farm in a building that isn't a farm`);
    else if (m.kind === 'distributor' && buildingById(m.buildingId).kind !== 'warehouse') problem(`${id} is a distributor in a building that isn't a warehouse`);
    else if (m.kind === 'depot' && buildingById(m.buildingId).kind !== 'depot') problem(`${id} is a depot in a building that isn't a depot`);
    else if ((m.kind === 'bank' || m.kind === 'luxury' || m.kind === 'builder' || m.kind === 'media' || m.kind === 'vet' || m.kind === 'creatureStore' || m.kind === 'breeder' || m.kind === 'kennel' || m.kind === 'trainer' || m.kind === 'pit' || STOREFRONT_CHAIN_KINDS.includes(m.kind)) && buildingById(m.buildingId).kind !== 'storefront' && !(m.kind === 'pit' && buildingById(m.buildingId).kind === 'arena') && !(m.kind === 'vet' && buildingById(m.buildingId).kind === 'municipal')) problem(`${id} is a ${m.kind} business in a building that isn't a storefront`);
    else if ((m.kind === 'mine' || m.kind === 'factory') && buildingById(m.buildingId).kind !== m.kind) problem(`${id} is a ${m.kind} in a building that isn't one`);
    if (m.pens && m.kind !== 'breeder') problem(`${id} has pens but isn't a breeder`);
    if (m.guard && (m.guard.level < 1 || m.guard.level > EXPERIENCE_RULES.maxLevel || m.guard.health < 0 || m.guard.health > m.guard.level)) {
      problem(`${id}'s guard is level ${m.guard.level} with ${m.guard.health} health`);
    }
    if ((m.pens?.length ?? 0) > BREEDER_RULES.pens) problem(`${id} holds ${m.pens?.length} creatures, more than its pens hold`);
    for (const [i, c] of (m.pens ?? []).entries()) {
      if (c.level < 1 || c.level > EXPERIENCE_RULES.maxLevel || c.health < 0 || c.health > c.level) problem(`${id}'s penned creature ${i} is level ${c.level} with ${c.health} health`);
    }
    if (!['shop', 'farm', 'distributor', 'depot', 'bank', 'luxury', 'mine', 'factory', 'builder', 'media', 'vet', 'creatureStore', 'breeder', 'kennel', 'trainer', 'pit', ...STOREFRONT_CHAIN_KINDS].includes(m.kind)) problem(`${id} is an unknown kind of business, "${m.kind}"`);
    // Lines: every mine, factory and luxury store has one; a mine's or factory's is its town's.
    const lined = m.kind === 'mine' || m.kind === 'factory' || m.kind === 'luxury' || m.kind === 'builder';
    if (m.kind === 'builder' && m.material !== BUILDING_LINE) problem(`${id} is a builder buying ${m.material}, not ${BUILDING_LINE}`);
    if (lined && !m.material) problem(`${id} is a ${m.kind} with no line`);
    if (!lined && m.material !== undefined) problem(`${id} is a ${m.kind} with a line, "${m.material}"`);
    if (m.kind === 'luxury' && m.material && !isLuxuryLine(m.material)) problem(`${id} is a luxury store selling ${m.material}, which isn't a luxury line`);
    if ((m.kind === 'mine' || m.kind === 'factory') && isBuilding(m.buildingId) && m.material !== TOWNS[buildingById(m.buildingId).townId]?.industry) {
      problem(`${id} works ${m.material}, but its town's industry is ${TOWNS[buildingById(m.buildingId).townId]?.industry ?? 'none'}`);
    }
    if (m.crop !== undefined && m.kind !== 'farm') problem(`${id} is a ${m.kind} growing ${m.crop}`);
    if (m.kind === 'bank' && !world.banks[id]) problem(`${id} is a bank with no vault`);
    if (storefronts.has(m.buildingId)) problem(`${id} and ${storefronts.get(m.buildingId)} share a building`);
    storefronts.set(m.buildingId, id);
    if (m.stock < 0) problem(`${id} has ${m.stock} items on its shelves`);
    if (m.repairDaysLeft !== undefined && (!m.wrecked || m.repairDaysLeft < 1)) problem(`${id} is being repaired (${m.repairDaysLeft} days left) but isn't wrecked`);
    for (const [partnerId, share] of Object.entries(m.partners ?? {})) {
      if (!isPerson(partnerId)) problem(`${id} has a partner ${partnerId} who doesn't exist`);
      if (partnerId === m.ownerId) problem(`${id}'s owner ${partnerId} is also its partner`);
      if (!Number.isInteger(share) || share < 1 || share > 100) problem(`${id} gives its partner ${partnerId} a ${share}% share`);
    }
    if (Object.values(m.partners ?? {}).reduce((sum, s) => sum + s, 0) > 100) problem(`${id}'s partners share more than all of it`);
    if (m.price < 1) problem(`${id} charges ${m.price} coins`);
    for (const w of m.workers) {
      if (!isPerson(w.personId)) problem(`${id} employs ${w.personId}, who doesn't exist`);
      else if (world.people[w.personId].role !== 'worker') problem(`${w.personId} works at ${id} but is a ${world.people[w.personId].role}`);
      if (employedAt.has(w.personId)) problem(`${w.personId} works at both ${id} and ${employedAt.get(w.personId)}`);
      employedAt.set(w.personId, id);
    }
  }
  for (const [id, loan] of Object.entries(world.loans ?? {})) {
    if (!isPerson(loan.borrowerId)) problem(`loan ${id} is owed by ${loan.borrowerId}, who doesn't exist`);
    if (!world.banks[loan.lenderId]) problem(`loan ${id} was lent by ${loan.lenderId}, which isn't a bank`);
    if (loan.owed <= 0 || loan.payment <= 0) problem(`loan ${id} owes ${loan.owed}, paying ${loan.payment} a day`);
    if (loan.interest < 0 || loan.interest > loan.owed) problem(`loan ${id} has ${loan.interest} interest of ${loan.owed} owed`);
  }
  for (const [id, job] of Object.entries(world.repairs ?? {})) {
    if (!world.markets[id]?.wrecked) problem(`${id} is being repaired but isn't a wrecked business`);
    if (job.builderId !== null && world.markets[job.builderId]?.kind !== 'builder') problem(`${id} is being repaired by ${job.builderId}, which isn't a builder firm`);
    if (job.laid < 0 || job.laid > job.loads || job.pricePerLoad <= 0) problem(`${id}'s repair has ${job.laid} of ${job.loads} loads laid at ${job.pricePerLoad} a load`);
  }
  for (const [id, offer] of Object.entries(world.offers ?? {})) {
    if (!isPerson(offer.buyerId)) problem(`offer ${id} is from ${offer.buyerId}, who doesn't exist`);
    if (!world.markets[offer.marketId]) problem(`offer ${id} is for ${offer.marketId}, which doesn't exist`);
    if (offer.price <= 0 || offer.untilDay < offer.day) problem(`offer ${id} is for ${offer.price} coins, good until day ${offer.untilDay} from day ${offer.day}`);
  }
  for (const [id, offer] of Object.entries(world.buildingOffers ?? {})) {
    if (!isPerson(offer.buyerId)) problem(`building offer ${id} is from ${offer.buyerId}, who doesn't exist`);
    if (!isPlayer(world.property[offer.buildingId]?.ownerId ?? '')) problem(`building offer ${id} is for ${offer.buildingId}, which isn't the player's`);
    if (offer.price <= 0 || offer.untilDay < offer.day) problem(`building offer ${id} is for ${offer.price} coins, good until day ${offer.untilDay} from day ${offer.day}`);
  }
  // Councils: one for every town, paying people who work for nobody else.
  for (const townId of world.towns) if (!world.councils[townId]) problem(`${townId} has no council`);
  for (const [townId, c] of Object.entries(world.councils)) {
    if (!world.towns.includes(townId)) problem(`there's a council for ${townId}, which isn't in this world`);
    // A treasury below zero is the town's debt, carried from a business or clinic that closed in the red (2026-12-08).
    // It is counted in the money total, so it still balances; the council spends nothing while it is in debt.
    for (const id of c.councillors ?? []) if (!world.politicians[id]) problem(`${id} is a councillor for ${townId} but not a politician`);
    if (c.mayor && !(c.councillors ?? []).includes(c.mayor)) problem(`the mayor of ${townId} isn't one of its councillors`);
    for (const w of c.staff) {
      if (!isPerson(w.personId)) problem(`the ${townId} council employs ${w.personId}, who doesn't exist`);
      else if (world.people[w.personId].role !== 'worker') problem(`${w.personId} works for the ${townId} council but is a ${world.people[w.personId].role}`);
      if (employedAt.has(w.personId)) problem(`${w.personId} works for the ${townId} council and ${employedAt.get(w.personId)}`);
      employedAt.set(w.personId, `the ${townId} council`);
    }
  }
  // Ports and railroads (2026-12-08): their staff are workers of that hub, never anyone else's, and their fees are never negative.
  for (const [hubId, hub] of Object.entries(world.shipping ?? {})) {
    if (hub.ownerId !== null && !isPerson(hub.ownerId)) problem(`${hubId} is owned by ${hub.ownerId}, who doesn't exist`);
    if (hub.income.some((n) => n < 0)) problem(`${hubId} took negative fees`);
    for (const w of hub.staff) {
      if (!isPerson(w.personId)) problem(`${hubId} employs ${w.personId}, who doesn't exist`);
      else if (world.people[w.personId].role !== 'worker') problem(`${w.personId} works at ${hubId} but is a ${world.people[w.personId].role}`);
      if (employedAt.has(w.personId)) problem(`${w.personId} works at ${hubId} and ${employedAt.get(w.personId)}`);
      employedAt.set(w.personId, hubId);
    }
  }
  // Banks: a vault for every bank, never holding less than nothing.
  for (const [id, b] of Object.entries(world.banks)) {
    if (world.markets[id]?.kind !== 'bank') problem(`there's a vault for ${id}, which isn't a bank`);
    if (!Number.isInteger(b.vault) || b.vault < 0) problem(`${id}'s vault holds ${b.vault} coins`);
    if (b.income < 0) problem(`${id} has ${b.income} coins of income`);
    for (const [personId, coins] of Object.entries(b.accounts)) if (!(coins > 0)) problem(`${personId} has ${coins} coins in ${id}`);
  }
  // Property: bought buildings, owned by people or banks that exist, never owing less than nothing; loans from banks that exist.
  for (const [buildingId, owned] of Object.entries(world.property)) {
    if (!isBuilding(buildingId)) problem(`${buildingId} is owned by ${owned.ownerId}, but isn't on the map`);
    if (!isPerson(owned.ownerId) && !world.banks[owned.ownerId]) problem(`${buildingId} is owned by ${owned.ownerId}, who doesn't exist`);
    if (owned.owed < 0) problem(`${owned.ownerId} owes ${owned.owed} coins on ${buildingId}`);
    if (owned.lenderId !== undefined && !world.banks[owned.lenderId]) problem(`${buildingId} was bought with a loan from ${owned.lenderId}, which isn't a bank`);
    if (owned.interest !== undefined && (owned.interest < 0 || owned.interest > owned.owed)) problem(`${buildingId} has ${owned.interest} coins of interest owing out of ${owned.owed}`);
  }
  for (const [id, p] of Object.entries(world.people)) {
    if (p.role === 'worker' && !employedAt.has(id)) problem(`${id} is a worker with no job`);
    if (p.role === 'shop-owner' && !Object.values(world.markets).some((m) => m.ownerId === id)) problem(`${id} is a shop owner with no shop`);
  }

  // Gangs.
  const memberOf = new Map<string, string>();
  for (const [id, g] of Object.entries(world.gangs)) {
    if (g.bank < 0) problem(`${id} has ${g.bank} coins`);
    if (g.memberIds.length === 0) problem(`${id} has no members left`);
    if (g.homeId && !isBuilding(g.homeId)) problem(`${id}'s house ${g.homeId} isn't on the map`);
    if (g.leaderId && !g.memberIds.includes(g.leaderId)) problem(`${id}'s leader ${g.leaderId} isn't one of its members`);
    for (const m of g.memberIds) {
      if (!isPerson(m)) problem(`${id} has a member ${m} who doesn't exist`);
      else if (world.people[m].role !== 'gang-member') problem(`${m} is in ${id} but is a ${world.people[m].role}`);
      else if (world.people[m].jailedUntil !== null) problem(`${m} is in ${id} while in the cells`);
      if (g.lastProvided[m] === undefined) problem(`${id} has no record of when ${m} last provided`);
      if (memberOf.has(m)) problem(`${m} is in both ${id} and ${memberOf.get(m)}`);
      memberOf.set(m, id);
    }
    for (const marketId of Object.keys(g.rackets)) {
      if (!world.markets[marketId]) problem(`${id} is squeezing ${marketId}, which doesn't exist`);
    }
  }
  for (const [id, p] of Object.entries(world.people)) {
    if (p.role === 'gang-member' && !memberOf.has(id)) problem(`${id} is a gang member in no gang`);
  }

  // Police and politicians.
  for (const [id, o] of Object.entries(world.officers)) {
    if (!isPerson(id)) problem(`officer ${id} doesn't exist`);
    else if (world.people[id].role !== 'officer') problem(`officer ${id} is a ${world.people[id].role}`);
    for (const marketId of Object.keys(o.beats)) {
      if (!world.markets[marketId]) problem(`officer ${id} protects ${marketId}, which doesn't exist`);
    }
  }
  for (const id of Object.keys(world.politicians)) {
    if (!isPerson(id)) problem(`politician ${id} doesn't exist`);
    else if (world.people[id].role !== 'politician') problem(`politician ${id} is a ${world.people[id].role}`);
  }

  // Towns' food money.
  for (const [town, amount] of Object.entries(world.spending)) {
    if (!inWorld.has(town)) problem(`there's food money for ${town}, which isn't one of the world's towns`);
    if (amount < 0) problem(`${town}'s food money is ${amount}`);
  }
  // Counties' upkeep pots (2026-12-10).
  for (const [county, amount] of Object.entries(world.upkeep ?? {})) {
    if (!Number.isFinite(amount) || amount < 0) problem(`${county}'s upkeep pot is ${amount}`);
  }
  return problems;
}
