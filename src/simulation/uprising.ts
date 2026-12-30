/**
 * The uprising (the user, 2026-12-27): once the player owns a quarter of
 * every business there is, the people come for them. First they grumble,
 * then a mob of real townsfolk tracks the player down with a demand: sign,
 * or fight. Beat the mob and it comes back bigger. Sign, or lose, and
 * businesses go for a coin each to the people who work in them, then to
 * the poorest in town. Selling up before they come calms everyone down.
 *
 * Only the player is ever judged: they alone can be asked to sign.
 * No Phaser code here.
 */

import { UPRISING_RULES } from '../config/economy';
import type { Creature } from '../creatures/creature';
import type { FoodMarketState } from './foodMarketSimulation';
import { countyOf } from '../world/worldMap';
import { isJailed } from './justiceSimulation';
import { savingsOf } from './bankSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { businessesOwnedBy, clearLoan, intoPocket, offCouncilStaff, record } from './playerActions';
import { feel } from './reasons';
import { scoreBetween } from './relationships';
import { pickNumber } from './townStories';
import { handOverBusiness, type UprisingEvent, type WorldState } from './world';

export { UPRISING_RULES };

/** An uprising under way. */
export interface UprisingState {
  /** The day the mob comes (or comes back). */
  comesDay: number;
  /** How many times the player has beaten it. */
  beaten: number;
}

/** The share of all businesses someone owns outright, as a percentage. */
export function sharePercent(world: Pick<WorldState, 'markets'>, personId: string = PLAYER_ID): number {
  const markets = Object.values(world.markets);
  if (markets.length === 0) return 0;
  return (markets.filter((m) => m.ownerId === personId).length / markets.length) * 100;
}

/** Whether the player owns enough of the world for people to do something about it. */
export function ownsTooMuch(world: Pick<WorldState, 'markets'>): boolean {
  return sharePercent(world) >= UPRISING_RULES.triggerPercent && Object.values(world.markets).filter((m) => isPlayer(m.ownerId)).length >= UPRISING_RULES.minBusinesses;
}

/** Whether people are talking about how much the player owns, though they aren't on their way yet. */
export function isMurmuring(world: Pick<WorldState, 'markets' | 'uprising'>): boolean {
  return !world.uprising && sharePercent(world) >= UPRISING_RULES.murmurPercent && Object.values(world.markets).filter((m) => isPlayer(m.ownerId)).length >= UPRISING_RULES.minBusinesses;
}

/** Whether the mob is out looking for the player today. */
export function isMobOut(world: WorldState): boolean {
  return !!world.uprising && world.day >= world.uprising.comesDay && ownsTooMuch(world);
}

function without(world: WorldState): WorldState {
  const { uprising: _over, ...rest } = world;
  return rest;
}

/** Each night, the mood: it turns once the player owns too much, and calms if they've sold enough. */
export function stirUprising(world: WorldState): { world: WorldState; events: UprisingEvent[] } {
  if (!world.people[PLAYER_ID]) return { world, events: [] };
  const tooMuch = ownsTooMuch(world);
  if (tooMuch === !!world.uprising) return { world, events: [] };
  // (The night belongs to the day before.)
  const event: UprisingEvent = { type: 'uprising', day: Math.max(1, world.day - 1), marketId: null, ownerId: PLAYER_ID, act: tooMuch ? 'grumbling' : 'calmed', businesses: 0 };
  const next: WorldState = tooMuch ? { ...world, uprising: { comesDay: world.day + UPRISING_RULES.graceDays, beaten: 0 } } : without(world);
  return { world: { ...next, events: [...next.events, event] }, events: [event] };
}

/** People with no business, badge, seat or gang of their own: who the uprising is by, and for. */
function isOrdinary(world: WorldState, id: string): boolean {
  const person = world.people[id];
  return !isPlayer(id) && !!person && (person.role === 'worker' || person.role === 'unemployed') && !isJailed(person);
}

/** Who comes for the player: people of this town, its workers of the player's first, then whoever likes them least. Leader first. */
export function mobFrom(world: WorldState, townId: string, spare: (id: string) => boolean = () => true): string[] {
  const staff = new Set(businessesOwnedBy(world, PLAYER_ID).flatMap((m) => m.workers.map((w) => w.personId)));
  const love = (id: string) => scoreBetween(world.relationships ?? {}, PLAYER_ID, id);
  return Object.keys(world.people)
    .filter((id) => world.people[id].townId === townId && isOrdinary(world, id) && spare(id))
    .sort((a, b) => Number(staff.has(b)) - Number(staff.has(a)) || love(a) - love(b) || a.localeCompare(b))
    .slice(0, UPRISING_RULES.people);
}

const MOB_CREATURES = ['terragator', 'hydroctopus', 'pterohawk', 'vulcanstag', 'mosacroc', 'aerocondor', 'flarebear', 'stonecamel'] as const;

/** The creatures the mob has between them: near the strength of the player's best four, and more and stronger each time they come back. */
export function mobTeam(world: WorldState, party: readonly Creature[]): Creature[] {
  const beaten = world.uprising?.beaten ?? 0;
  const best = party.map((c) => c.level).sort((a, b) => b - a).slice(0, 4);
  const usual = best.length === 0 ? 5 : best.reduce((sum, n) => sum + n, 0) / best.length;
  const level = Math.max(3, Math.round(usual * (UPRISING_RULES.strength + beaten * UPRISING_RULES.strongerEachTime)));
  const from = pickNumber('mob', world.uprising?.comesDay ?? 0);
  return Array.from({ length: Math.min(6, UPRISING_RULES.creatures + beaten) }, (_, i) => ({ speciesId: MOB_CREATURES[(from + i) % MOB_CREATURES.length], level, attack: level, health: level }));
}

/** The player saw the mob off: it'll be back, with friends. */
export function beatMob(world: WorldState): { world: WorldState; event: UprisingEvent } {
  const beaten = (world.uprising?.beaten ?? 0) + 1;
  const event: UprisingEvent = { type: 'uprising', day: world.day, marketId: null, ownerId: PLAYER_ID, act: 'beaten', businesses: 0 };
  return { world: record({ ...world, uprising: { comesDay: world.day + UPRISING_RULES.returnDays, beaten } }, [event]), event };
}

/** Who gets a business: someone who works there, or the poorest ordinary person in its town, or failing that its county. */
function heirOf(world: WorldState, market: FoodMarketState, given: ReadonlySet<string>): string | null {
  const able = (id: string) => !given.has(id) && isOrdinary(world, id) && savingsOf(world, id) >= UPRISING_RULES.price && (world.people[id].bankruptUntil ?? 0) < world.day;
  const worker = market.workers.find((w) => able(w.personId));
  if (worker) return worker.personId;
  const town = townOfBuilding(market.buildingId);
  const county = countyOf(town);
  const poorest = (ids: string[]) => ids.map((id) => ({ id, has: savingsOf(world, id) })).sort((a, b) => a.has - b.has || a.id.localeCompare(b.id))[0]?.id ?? null;
  const free = Object.keys(world.people).filter(able);
  return poorest(free.filter((id) => world.people[id].townId === town)) ?? poorest(free.filter((id) => countyOf(world.people[id].townId) === county));
}

/** What became of the player's businesses. */
export interface Handout {
  world: WorldState;
  event: UprisingEvent;
  /** Each business and who has it now, in the order they went. */
  given: { marketId: string; toId: string }[];
}

/**
 * The player signs businesses over for a coin each, until they own no more
 * than their share allows: the ones with the most people working in them
 * first. A bank can't be signed away. A loan on a business is paid off from
 * the player's savings, or, if they can't, the bank is out of luck.
 */
export function signOver(world: WorldState, act: 'signed' | 'lost'): Handout {
  const keep = Math.floor((Object.keys(world.markets).length * (act === 'signed' ? UPRISING_RULES.keepIfSigned : UPRISING_RULES.keepIfLost)) / 100);
  const mine = businessesOwnedBy(world, PLAYER_ID);
  const going = mine.filter((m) => m.kind !== 'bank').sort((a, b) => b.workers.length - a.workers.length || a.id.localeCompare(b.id));
  const given: Handout['given'] = [];
  const heirs = new Set<string>();
  let next = without(world);
  for (const { id } of going) {
    if (mine.length - given.length <= keep) break;
    const toId = heirOf(next, next.markets[id], heirs);
    if (!toId) continue;
    const ready = offCouncilStaff(intoPocket(next, UPRISING_RULES.price, toId), toId);
    const records = { people: { ...ready.people }, markets: { ...ready.markets }, gangs: { ...ready.gangs }, officers: { ...ready.officers }, councils: { ...ready.councils } };
    // (The uprising's own news covers all of these at once.)
    handOverBusiness(records, id, toId, UPRISING_RULES.price, world.day);
    next = clearLoan({ ...ready, ...records }, id);
    heirs.add(toId);
    given.push({ marketId: id, toId });
  }
  const gone = new Set(given.map((g) => g.marketId));
  const offers = Object.fromEntries(Object.entries(next.offers ?? {}).filter(([, o]) => !gone.has(o.marketId)));
  const { offers: _offers, ...rest } = next;
  next = Object.keys(offers).length > 0 ? { ...rest, offers } : rest;
  if (act === 'signed' && given.length > 0) next = feel(next, given.map(({ toId }) => ({ a: PLAYER_ID, b: toId, delta: UPRISING_RULES.thanks, what: 'gave-business', by: PLAYER_ID })));
  const event: UprisingEvent = { type: 'uprising', day: world.day, marketId: null, ownerId: PLAYER_ID, act, businesses: given.length };
  return { world: record(next, [event]), event, given };
}
