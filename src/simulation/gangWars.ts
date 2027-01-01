/**
 * Gang wars and alliances (step 4 of gang politics, the user, 2026-12-24).
 *
 * - **Why.** Only over money. Once a week, a boss whose members earn too little looks at richer gangs nearby. They attack
 *   only if what they'd likely win is worth more than what they'd likely lose.
 * - **Alliances.** Before attacking, a boss asks gangs from other towns to join for a share of the turf; the defender calls
 *   in friends the same way. A side that's behind can beg for help, offering a bigger share. Gangs weigh the odds, and
 *   whether they can stand the boss asking.
 * - **Warning.** Days pass before the fighting, time to pay the attacker off, find allies or sell up.
 * - **The war.** Each night the stronger side is likelier to win, and businesses in the defender's town are wrecked. The
 *   first to win enough nights wins. Politicians, then people with money and ambition, offer to buy the ruins that night.
 * - **The end.** The losing boss is killed, and what they owned goes to the winning boss. (The player is robbed and thrown
 *   out.) The losers' turf and smugglers go to the winners, allies taking their shares. The other losing members are forced
 *   into the winning gang and give up all their money: half to its boss, the rest split among the crew.
 *
 * Played out at the end of each day, on the finished world (see endDay). Coins only move. The dice come from the war and
 * the day, not the world's own.
 */

import { addGoods } from './blackMarket';
import { WAR_RULES } from '../config/economy';
import { countyOf } from '../world/worldMap';
import type { Creature } from '../creatures/creature';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { fight } from '../creatures/fight';
import { gangBeast, guardReady } from './guardSimulation';
import { passOnCreatures } from './creatureOwnership';
import { sendForBoss } from './assassins';
import { buildingFallsOn } from './directedActions';
import { free, politicsRoll } from './gangElections';
import { electLeader } from './gangLeaders';
import { GANG_RULES, type GangState } from './gangSimulation';
import { joinGang } from './careerSimulation';
import { nearestTowns } from './migrationSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding, type PersonState } from './people';
import { intoPocket, record } from './playerActions';
import { playerSeats } from './playerElection';
import { businessValue } from './politicsSimulation';
import { savingsOf } from './bankSimulation';
import { scoreBetween } from './relationships';
import { afterPoliticianBuys, councillorBargains, runBuyoutOffer, type GangWarEvent, type GuardFightEvent, type WorldEvent, type WorldState } from './world';
export { WAR_RULES };

export type WarSide = 'attack' | 'defend';

/** A gang that joined a war for a share, in percent, of the turf its side wins. */
export interface WarAlly {
  gangId: string;
  percent: number;
}

export interface GangWar {
  id: string;
  attackerId: string;
  defenderId: string;
  /** Where it's fought: the defender's town. */
  townId: string;
  declaredDay: number;
  /** The first night of fighting. */
  startsDay: number;
  allies: Record<WarSide, WarAlly[]>;
  /** Nights won. */
  score: Record<WarSide, number>;
  /** The sides that have begged for help already. */
  begged: WarSide[];
  /** The player's own part: whether their businesses are left alone, the last day they fought in it, and the side they won it for. */
  spared?: boolean;
  playerFought?: number;
  playerWon?: WarSide;
}

export const otherSide = (side: WarSide): WarSide => (side === 'attack' ? 'defend' : 'attack');
export const principal = (war: GangWar, side: WarSide): string => (side === 'attack' ? war.attackerId : war.defenderId);
export const warsOf = (world: WorldState): GangWar[] => Object.values(world.wars ?? {}).sort((a, b) => a.id.localeCompare(b.id));
/** The gangs on a side: the one whose war it is, then its allies, those still around. */
export const sideOf = (world: WorldState, war: GangWar, side: WarSide): GangState[] =>
  [principal(war, side), ...war.allies[side].map((a) => a.gangId)].map((id) => world.gangs[id]).filter((g): g is GangState => g !== undefined);
/** The war a gang is in, and the side it's on. */
export function warOfGang(world: WorldState, gangId: string): { war: GangWar; side: WarSide } | null {
  for (const war of warsOf(world)) for (const side of ['attack', 'defend'] as const) if (principal(war, side) === gangId || war.allies[side].some((a) => a.gangId === gangId)) return { war, side };
  return null;
}
export const withWar = (world: WorldState, war: GangWar): WorldState => ({ ...world, wars: { ...world.wars, [war.id]: war } });
function withoutWar(world: WorldState, id: string): WorldState {
  const { [id]: _over, ...wars } = world.wars ?? {};
  const { wars: _all, ...rest } = world;
  return Object.keys(wars).length > 0 ? { ...rest, wars } : rest;
}

// --- strength and odds ---

export const baseOf = (world: WorldState, gang: GangState): string | null => (gang.homeId ? townOfBuilding(gang.homeId) : (world.people[gang.memberIds[0]]?.townId ?? null));
const sceneOf = (world: WorldState, gang: GangState) => ({ gang, people: world.people, markets: world.markets, relationships: world.relationships ?? {} });

/** What a gang brings to a fight: its members, and the levels of their creatures still standing. */
export function gangStrength(world: WorldState, gang: GangState): number {
  return free(sceneOf(world, gang)).reduce((sum, id) => sum + WAR_RULES.memberStrength + (world.people[id].creatures ?? []).reduce((n, c) => n + (c.health > 0 ? c.level : 0), 0), 0);
}
const strengthOf = (world: WorldState, gangs: readonly GangState[]) => gangs.reduce((sum, g) => sum + gangStrength(world, g), 0);

/** The chance the first of two strengths wins a night. */
export const nightChance = (a: number, b: number): number => (a + b === 0 ? 0.5 : (a * a) / (a * a + b * b));

/** The chance of winning a war from here, needing `mine` more nights against their `theirs`. */
export function warChance(p: number, mine: number = WAR_RULES.nightsToWin, theirs: number = WAR_RULES.nightsToWin): number {
  if (mine <= 0) return 1;
  if (theirs <= 0) return 0;
  return p * warChance(p, mine - 1, theirs) + (1 - p) * warChance(p, mine, theirs - 1);
}

/** The chance a side wins its war as things stand, with `extra` gangs beside it. */
export function sideChance(world: WorldState, war: GangWar, side: WarSide, extra: readonly GangState[] = []): number {
  const them = otherSide(side);
  const p = nightChance(strengthOf(world, [...sideOf(world, war, side), ...extra]), strengthOf(world, sideOf(world, war, them)));
  return warChance(p, WAR_RULES.nightsToWin - war.score[side], WAR_RULES.nightsToWin - war.score[them]);
}

/** What a gang brings in a day. */
export const incomeOf = (gang: GangState): number => (gang.recentShare ?? 0) * gang.memberIds.length;
/** What a gang takes a day for black-market goods, lately, over every town it works. */
export const tradeOf = (gang: GangState): number => Object.values(gang.trade ?? {}).reduce((a, b) => a + b, 0);
/** What winning a gang's turf is worth. */
export const prizeOf = (gang: GangState): number => Math.round(incomeOf(gang) * WAR_RULES.prizeDays);
/** What a gang puts up by fighting: its people's upkeep, and what it brings in if it loses everything. */
const stakeOf = (gang: GangState, chance: number): number => gang.memberIds.length * WAR_RULES.costPerMember + (1 - chance) * prizeOf(gang);
/** What it costs to buy an attacker off. */
export const tributeFor = (defender: GangState): number => Math.max(WAR_RULES.leastTribute, Math.round((prizeOf(defender) * WAR_RULES.tributePercent) / 100));

const bossOf = (world: WorldState, gang: GangState): PersonState | null => (gang.leaderId && gang.memberIds.includes(gang.leaderId) ? (world.people[gang.leaderId] ?? null) : null);
/** Whether a gang can start or join a war: it has a boss, isn't in one, and has had time to recover from its last. */
export const canFight = (world: WorldState, gang: GangState): boolean => bossOf(world, gang) !== null && !warOfGang(world, gang.id) && world.day >= (gang.lastWarDay ?? -Infinity) + WAR_RULES.peaceDays;

// --- alliances ---

/** The gangs from other towns near enough to join a war, the strongest first. */
export function possibleAllies(world: WorldState, war: GangWar): GangState[] {
  const near = new Set(nearestTowns(war.townId, world.towns).slice(0, WAR_RULES.allyTowns));
  return Object.values(world.gangs)
    .filter((g) => near.has(baseOf(world, g) ?? '') && g.id !== war.attackerId && g.id !== war.defenderId && canFight(world, g))
    .sort((a, b) => gangStrength(world, b) - gangStrength(world, a) || a.id.localeCompare(b.id));
}

/** Whether a gang takes the deal: its share of the turf, by the odds with it in, against what it risks, if its boss can stand the one asking. */
export function wouldJoin(world: WorldState, war: GangWar, side: WarSide, gang: GangState, percent: number): boolean {
  const asking = world.gangs[principal(war, side)];
  const turf = world.gangs[principal(war, otherSide(side))];
  const boss = gang.leaderId;
  if (!asking || !turf || !boss || !canFight(world, gang)) return false;
  const feeling = asking.leaderId ? scoreBetween(world.relationships ?? {}, boss, asking.leaderId) : 0;
  if (feeling <= WAR_RULES.wontHelpBelow) return false;
  const chance = sideChance(world, war, side, [gang]);
  const gain = (chance * prizeOf(turf) * percent * (1 + feeling / 100)) / 100;
  return gain > gang.memberIds.length * WAR_RULES.costPerMember;
}

export function joinWar(world: WorldState, war: GangWar, side: WarSide, gang: GangState, percent: number): { world: WorldState; event: GangWarEvent } {
  const joined: GangWar = { ...war, allies: { ...war.allies, [side]: [...war.allies[side], { gangId: gang.id, percent }] } };
  const event = newsOf(world, war, 'joined', { side, allyId: gang.id, allyName: gang.name, percent });
  return { world: record(withWar(world, joined), [event]), event };
}

/** A side asks around until it likes its odds. The player's gang is never signed up for them. */
function callAllies(world: WorldState, warId: string, side: WarSide, percent: number, most: number): { world: WorldState; events: WorldEvent[] } {
  const events: WorldEvent[] = [];
  let joined = 0;
  for (const gang of possibleAllies(world, world.wars![warId])) {
    const war = world.wars![warId];
    if (joined >= most || war.allies[side].length >= WAR_RULES.mostAllies || sideChance(world, war, side) >= WAR_RULES.comfortableChance) break;
    if (gang.leaderId === PLAYER_ID || !wouldJoin(world, war, side, gang, percent)) continue;
    const step = joinWar(world, war, side, gang, percent);
    world = step.world;
    events.push(step.event);
    joined++;
  }
  return { world, events };
}

// --- news ---

/** War news. (Names are kept with it: a gang may be gone by the time it's read.) */
function newsOf(world: WorldState, war: GangWar, act: GangWarEvent['act'], more: Partial<GangWarEvent> = {}): GangWarEvent {
  return {
    type: 'gang-war',
    day: world.day,
    marketId: null,
    act,
    ownerId: world.gangs[war.attackerId]?.leaderId ?? null,
    townId: war.townId,
    attackerId: war.attackerId,
    attackerName: world.gangs[war.attackerId]?.name ?? 'a gang',
    defenderId: war.defenderId,
    defenderName: world.gangs[war.defenderId]?.name ?? 'a gang',
    ...more,
  };
}

// --- starting one ---

/** The gangs a gang could attack: the ones in its own town and those nearby. */
export function targetsFor(world: WorldState, gang: GangState): GangState[] {
  const base = baseOf(world, gang);
  if (base === null) return [];
  const reach = new Set([base, ...nearestTowns(base, world.towns).slice(0, WAR_RULES.reachTowns)].filter((t) => countyOf(t) === countyOf(base)));
  return Object.values(world.gangs)
    .filter((g) => g.id !== gang.id && reach.has(baseOf(world, g) ?? '') && canFight(world, g))
    .sort((a, b) => prizeOf(b) - prizeOf(a) || a.id.localeCompare(b.id));
}

const newWar = (world: WorldState, attacker: GangState, defender: GangState): GangWar => ({
  id: `${attacker.id}-vs-${defender.id}`,
  attackerId: attacker.id,
  defenderId: defender.id,
  townId: baseOf(world, defender) ?? world.towns[0],
  declaredDay: world.day,
  startsDay: world.day + WAR_RULES.warningDays,
  allies: { attack: [], defend: [] },
  score: { attack: 0, defend: 0 },
  begged: [],
});

/** A gang declares war. The defender, unless it's the player's to run, calls in friends or buys the attacker off. */
export function declareWar(world: WorldState, attackerId: string, defenderId: string): { world: WorldState; events: WorldEvent[] } {
  const war = newWar(world, world.gangs[attackerId], world.gangs[defenderId]);
  const events: WorldEvent[] = [newsOf(world, war, 'declared', { startsDay: war.startsDay })];
  return { world: record(withWar(world, war), events), events };
}

/** The attacker is paid to leave it. The coins go from the payer into its kitty. */
export function payOff(world: WorldState, war: GangWar, payerId: string, coins: number): { world: WorldState; event: GangWarEvent } {
  const ready = intoPocket(world, coins, payerId);
  const event = newsOf(world, war, 'paid-off', { payerId, coins });
  const attacker = ready.gangs[war.attackerId];
  const rested = (id: string) => ({ ...ready.gangs[id], lastWarDay: world.day });
  const next: WorldState = {
    ...ready,
    people: { ...ready.people, [payerId]: { ...ready.people[payerId], bank: ready.people[payerId].bank - coins } },
    gangs: { ...ready.gangs, [war.defenderId]: rested(war.defenderId), [war.attackerId]: { ...rested(war.attackerId), bank: attacker.bank + coins } },
  };
  return { world: record(withoutWar(next, war.id), [event]), event };
}

/** A hungry boss looks for a war worth having. Returns null if there's none, or they think better of it. */
function lookForWar(world: WorldState, gang: GangState, roll: () => number): { world: WorldState; events: WorldEvent[] } | null {
  const boss = bossOf(world, gang);
  if (!boss || isPlayer(gang.leaderId!) || !canFight(world, gang) || gang.memberIds.length < WAR_RULES.leastMembers) return null;
  const poor = (gang.recentShare ?? 0) < WAR_RULES.hungryBelowShare;
  if (roll() * 100 >= WAR_RULES.lookChancePercent * (0.5 + boss.traits.nerve)) return null;
  for (const target of targetsFor(world, gang)) {
    if (incomeOf(target) <= incomeOf(gang)) break;
    // A gang doing well only fights for better customers than its own (the user, 2026-12-31: turf is worth what its people buy).
    if (!poor && tradeOf(target) < tradeOf(gang) * WAR_RULES.envyTimes + WAR_RULES.leastTrade) continue;
    // They ask around first, and only go ahead if it pays with the help they'd get.
    const plan = newWar(world, gang, target);
    const helped = callAllies(withWar(world, plan), plan.id, 'attack', WAR_RULES.sharePercent, WAR_RULES.mostAllies);
    const war = helped.world.wars![plan.id];
    const chance = sideChance(helped.world, war, 'attack');
    const kept = 1 - war.allies.attack.reduce((sum, a) => sum + a.percent, 0) / 100;
    // A war they'd lose: they may send somebody after the other boss instead (assassins.ts).
    if (chance < WAR_RULES.leastChance) {
      const sent = sendForBoss(world, gang, target, roll);
      if (sent) return sent;
    }
    if (chance < WAR_RULES.leastChance || chance * prizeOf(target) * kept <= stakeOf(gang, chance)) continue;
    const declared = declareWar(world, gang.id, target.id);
    let next = declared.world;
    const events = [...declared.events];
    const allies = callAllies(next, plan.id, 'attack', WAR_RULES.sharePercent, WAR_RULES.mostAllies);
    next = allies.world;
    events.push(...allies.events);
    if (!isPlayer(target.leaderId!)) {
      const friends = callAllies(next, plan.id, 'defend', WAR_RULES.sharePercent, WAR_RULES.mostAllies);
      next = friends.world;
      events.push(...friends.events);
      // A nervous boss with poor odds and the money pays to be left alone.
      const theirs = next.people[target.leaderId!];
      const price = tributeFor(target);
      if (sideChance(next, next.wars![plan.id], 'defend') < WAR_RULES.payOffBelowChance && theirs.traits.nerve < 0.5 && savingsOf(next, target.leaderId!) >= price * 2) {
        const paid = tryTo(() => payOff(next, next.wars![plan.id], target.leaderId!, price));
        if (paid) return { world: paid.world, events: [...events, paid.event] };
      }
    }
    return { world: next, events };
  }
  return null;
}

/** Something that may not go through because a bank is short of coins. */
function tryTo<T>(act: () => T): T | null {
  try {
    return act();
  } catch {
    return null;
  }
}

// --- the fighting ---

/** Businesses in the town are smashed up, unless a guard at the door sees off the night's winners (2026-12-25: if it loses, they take it). Builders are left alone (somebody has to fix it), and so is a player who saw to it. */
function wreck(world: WorldState, war: GangWar, side: WarSide, roll: () => number): { world: WorldState; wrecked: string[]; events: GuardFightEvent[] } {
  const here = Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === war.townId);
  const standing = here.filter((m) => !m.wrecked && m.kind !== 'builder' && !(war.spared && isPlayer(m.ownerId))).sort((a, b) => a.id.localeCompare(b.id));
  const count = Math.min(standing.length, WAR_RULES.mostWrecksANight, Math.max(WAR_RULES.leastWrecksANight, Math.round((here.length * WAR_RULES.wreckPercentANight) / 100)));
  const markets = { ...world.markets };
  const people = { ...world.people };
  const stolen = [...(world.stolenGuards ?? [])];
  const events: GuardFightEvent[] = [];
  const guardRoll = politicsRoll(war.id, world.day, 'guards');
  const gangs = sideOf(world, war, side);
  const lead = gangs[0];
  const wrecked: string[] = [];
  for (let i = 0; i < count; i++) {
    const [found] = standing.splice(Math.min(standing.length - 1, Math.floor(roll() * standing.length)), 1);
    const hit = { ...found };
    if (lead && guardReady(hit.guard)) {
      const base = { type: 'guard-fight' as const, day: world.day, marketId: hit.id, ownerId: hit.ownerId, gangName: lead.name, gangId: lead.id, guard: hit.guard, atWar: true as const };
      const beast = gangBeast(gangs.flatMap((g) => free(sceneOf({ ...world, people }, g))).filter((id) => !isPlayer(id)), people);
      if (!beast) {
        events.push({ ...base, winner: 'no-beast' });
        continue;
      }
      const result = fight(hit.guard, beast.creature, guardRoll);
      const member = people[beast.memberId];
      const herd = member.creatures!.map((creature, at) => (at === beast.index ? result.b : creature));
      const won = result.winner === 'a';
      // (An NPC's guard runs off if the winner has their hands full.)
      const taken = !won && !isPlayer(hit.ownerId) && herd.length < MAX_PARTY_SIZE;
      people[beast.memberId] = { ...member, creatures: taken ? [...herd, result.a] : herd };
      events.push({ ...base, memberId: beast.memberId, beast: beast.creature, winner: won ? 'guard' : 'gang' });
      if (won) {
        markets[hit.id] = { ...hit, guard: result.a };
        continue;
      }
      if (isPlayer(hit.ownerId)) stolen.push({ creature: result.a, gangId: gangs.find((g) => g.memberIds.includes(beast.memberId))?.id ?? lead.id, holderId: beast.memberId, marketId: hit.id, day: world.day });
      delete hit.guard;
    }
    const { repairDaysLeft: _undone, ...market } = hit;
    markets[hit.id] = { ...market, stock: 0, wrecked: true };
    wrecked.push(hit.id);
  }
  return { world: { ...world, markets, people, ...(stolen.length > 0 ? { stolenGuards: stolen } : {}) }, wrecked, events };
}

/** The night's ruins go cheap: politicians get first refusal, then the richest of the ambitious (the user: "developers take over"). */
function sellRuins(world: WorldState, wrecked: readonly string[], roll: () => number): { world: WorldState; events: WorldEvent[] } {
  const events: WorldEvent[] = [];
  const politicians = Object.keys(world.politicians).filter((id) => world.people[id] && !isPlayer(id)).sort();
  for (const marketId of wrecked) {
    const { ownerId, rent, buildingId } = world.markets[marketId];
    if (isPlayer(ownerId) || world.politicians[ownerId]) continue;
    const most = businessValue(rent);
    const county = countyOf(townOfBuilding(buildingId));
    const developers = Object.keys(world.people)
      .filter((id) => !isPlayer(id) && id !== ownerId && !world.politicians[id] && world.people[id].role !== 'gang-member' && world.people[id].traits.ambition >= WAR_RULES.developerAmbition && countyOf(world.people[id].townId) === county && savingsOf(world, id) >= most * 2)
      .sort((a, b) => savingsOf(world, b) - savingsOf(world, a) || a.localeCompare(b))
      .slice(0, WAR_RULES.developersBidding);
    for (const buyerId of [...politicians, ...developers]) {
      const ready = tryTo(() => intoPocket(world, Math.min(most, savingsOf(world, buyerId)), buyerId));
      if (!ready) continue;
      const politician = ready.politicians[buyerId] ?? { id: buyerId, offers: {} };
      const result = runBuyoutOffer({ politician, market: ready.markets[marketId], people: ready.people, gangs: ready.gangs, officers: ready.officers }, 'wrecked', world.day, roll, ready.relationships ?? {});
      if (!result) continue;
      const markets = { ...ready.markets, [marketId]: result.market };
      const people = { ...result.people };
      events.push(result.event);
      if (result.event.accepted) events.push(...afterPoliticianBuys(markets, people, marketId, ownerId, buyerId, world.day));
      world = { ...ready, markets, people, gangs: result.gangs, officers: result.officers, ...(ready.politicians[buyerId] ? { politicians: { ...ready.politicians, [buyerId]: result.politician } } : {}) };
      if (result.event.accepted) break;
    }
  }
  return { world, events };
}

/** The strongest creature a side has standing takes a beating: down if its side lost the night, badly hurt if it won. */
function hurtBest(world: WorldState, gangs: readonly GangState[], lost: boolean): WorldState {
  let best: { id: string; index: number; creature: Creature } | null = null;
  for (const gang of gangs) {
    for (const id of free(sceneOf(world, gang))) {
      if (isPlayer(id)) continue;
      (world.people[id].creatures ?? []).forEach((creature, index) => {
        if (creature.health > 0 && (!best || creature.level > best.creature.level)) best = { id, index, creature };
      });
    }
  }
  if (!best) return world;
  const { id, index, creature } = best as { id: string; index: number; creature: Creature };
  const creatures = world.people[id].creatures!.map((c, i) => (i === index ? { ...c, health: lost ? 0 : Math.ceil(creature.health / 2) } : c));
  return { ...world, people: { ...world.people, [id]: { ...world.people[id], creatures } } };
}

function fightNight(world: WorldState, war: GangWar): { world: WorldState; events: WorldEvent[] } {
  const roll = politicsRoll(war.id, world.day, 'night');
  const boost = (side: WarSide) => (war.playerWon === side ? WAR_RULES.playerBoost : 1);
  const chance = nightChance(strengthOf(world, sideOf(world, war, 'attack')) * boost('attack'), strengthOf(world, sideOf(world, war, 'defend')) * boost('defend'));
  const winner: WarSide = roll() < chance ? 'attack' : 'defend';
  const { playerWon: _used, ...rest } = war;
  const after: GangWar = { ...rest, score: { ...war.score, [winner]: war.score[winner] + 1 } };
  let next = hurtBest(hurtBest(withWar(world, after), sideOf(world, war, winner), false), sideOf(world, war, otherSide(winner)), true);
  const ruins = wreck(next, after, winner, roll);
  next = ruins.world;
  const events: WorldEvent[] = [newsOf(world, after, 'night', { side: winner, score: after.score, wrecked: ruins.wrecked }), ...ruins.events];
  const sold = sellRuins(record(next, events), ruins.wrecked, roll);
  next = record(sold.world, sold.events);
  events.push(...sold.events);
  if (after.score[winner] >= WAR_RULES.nightsToWin) {
    const over = endWar(next, after, winner);
    return { world: over.world, events: [...events, ...over.events] };
  }
  // The side that's behind begs for help, once, and offers more for it.
  const behind = otherSide(winner);
  const boss = next.gangs[principal(after, behind)]?.leaderId;
  if (after.score[behind] < after.score[winner] && !after.begged.includes(behind) && boss && !isPlayer(boss)) {
    const begging = withWar(next, { ...after, begged: [...after.begged, behind] });
    const helped = callAllies(begging, war.id, behind, WAR_RULES.desperateSharePercent, 1);
    return { world: helped.world, events: [...events, ...helped.events] };
  }
  return { world: next, events };
}

// --- the end ---

/** Everything a losing member has, in the pocket and at the bank, is taken. The coins at the bank change hands there. */
function forfeit(world: WorldState, loserId: string, bossId: string, crewIds: readonly string[]): { world: WorldState; coins: number } {
  const people = { ...world.people };
  const each = (coins: number) => Math.floor(coins / 2 / Math.max(1, crewIds.length));
  const pocket = Math.max(0, people[loserId].bank);
  const pay = (coins: number, give: (id: string, n: number) => void) => {
    const share = crewIds.length > 0 ? each(coins) : 0;
    for (const id of crewIds) give(id, share);
    give(bossId, coins - share * crewIds.length);
  };
  people[loserId] = { ...people[loserId], bank: people[loserId].bank - pocket };
  pay(pocket, (id, n) => (people[id] = { ...people[id], bank: people[id].bank + n }));
  let total = pocket;
  // (The player loses only what's on them, as in a coup.)
  const banks = { ...world.banks };
  if (!isPlayer(loserId)) {
    for (const bankId of Object.keys(banks)) {
      const held = banks[bankId].accounts[loserId] ?? 0;
      if (held <= 0) continue;
      const { [loserId]: _all, ...accounts } = banks[bankId].accounts;
      pay(held, (id, n) => {
        if (n > 0) accounts[id] = (accounts[id] ?? 0) + n;
      });
      banks[bankId] = { ...banks[bankId], accounts };
      total += held;
    }
  }
  return { world: { ...world, people, banks }, coins: total };
}

/** The losers' rackets are handed out, best first, each ally getting its share. */
function shareTurf(world: WorldState, war: GangWar, winner: WarSide): WorldState {
  const loser = world.gangs[principal(war, otherSide(winner))];
  const gangs = { ...world.gangs };
  const worth = (id: string) => loser.rackets[id].demand;
  const turf = Object.keys(loser.rackets).filter((id) => world.markets[id]).sort((a, b) => worth(b) - worth(a) || a.localeCompare(b));
  const allies = war.allies[winner].filter((a) => gangs[a.gangId]);
  const due = new Map(allies.map((a) => [a.gangId, Math.floor((turf.length * a.percent) / 100)]));
  const main = principal(war, winner);
  const order = [main, ...allies.map((a) => a.gangId)];
  let turn = 0;
  for (const id of turf) {
    // In turn, the winner first, while each ally still has some coming.
    let to = main;
    for (let i = 0; i < order.length; i++) {
      const next = order[turn++ % order.length];
      if (next !== main && (due.get(next) ?? 0) <= 0) continue;
      to = next;
      break;
    }
    if (to !== main) due.set(to, due.get(to)! - 1);
    if (Object.values(gangs).some((g) => g.id !== loser.id && g.rackets[id]) || gangs[to].memberIds.includes(world.markets[id].ownerId)) continue;
    gangs[to] = { ...gangs[to], rackets: { ...gangs[to].rackets, [id]: { ...loser.rackets[id], strikes: 0 } } };
  }
  if (loser.clients) gangs[main] = { ...gangs[main], clients: { ...Object.fromEntries(Object.keys(loser.clients).map((id) => [id, 0])), ...gangs[main].clients } };
  return { ...world, gangs };
}

/** A side has won: the losing gang is no more. */
export function endWar(world: WorldState, war: GangWar, winner: WarSide): { world: WorldState; events: WorldEvent[] } {
  const winnerId = principal(war, winner);
  const loserId = principal(war, otherSide(winner));
  const loser = world.gangs[loserId];
  const won = world.gangs[winnerId];
  const bossId = won.leaderId && won.memberIds.includes(won.leaderId) ? won.leaderId : electLeader(won.memberIds, world.people, world.markets)!;
  const crew = won.memberIds.filter((id) => id !== bossId && world.people[id]);
  const deposed = loser.leaderId && loser.memberIds.includes(loser.leaderId) ? loser.leaderId : null;

  let next = shareTurf(world, war, winner);
  let spoils = 0;
  const turfTaken = Object.keys(loser.rackets).length;
  // The kitty goes to the winner's, and the stash to theirs.
  const stash = Object.entries(loser.stash ?? {}).reduce((all, [item, n]) => addGoods(all, item, n ?? 0), next.gangs[winnerId].stash);
  next = { ...next, gangs: { ...next.gangs, [winnerId]: { ...next.gangs[winnerId], leaderId: bossId, bank: next.gangs[winnerId].bank + loser.bank, ...(stash ? { stash } : {}) } } };
  const { [loserId]: _gone, ...left } = next.gangs;
  const homeOf = (person: PersonState) => (loser.homeId !== null && person.homeId === loser.homeId ? { homeId: null, homeless: true } : {});
  next = { ...next, gangs: left };

  let joined = 0;
  for (const id of loser.memberIds) {
    if (!next.people[id]) continue;
    if (id === deposed && !isPlayer(id)) continue;
    const taken = forfeit(next, id, bossId, crew);
    next = taken.world;
    spoils += taken.coins;
    const person: PersonState = { ...next.people[id], ...homeOf(next.people[id]), role: 'unemployed' };
    const gang = next.gangs[winnerId];
    // The player as the losing boss is thrown out. Anyone past the most a gang can hold is let go, broke.
    if (id === deposed || gang.memberIds.length >= GANG_RULES.maxMembers) {
      const owns = Object.values(next.markets).some((m) => m.ownerId === id);
      next = { ...next, people: { ...next.people, [id]: { ...person, role: owns ? 'shop-owner' : 'unemployed' } } };
      continue;
    }
    // They sleep in the gang's house only if it's in their town.
    const local = gang.homeId !== null && townOfBuilding(gang.homeId) === person.townId;
    const member = joinGang(local ? gang : { ...gang, homeId: null }, person, id, world.day);
    next = { ...next, people: { ...next.people, [id]: member.person }, gangs: { ...next.gangs, [winnerId]: { ...member.gang, homeId: gang.homeId } } };
    joined++;
  }
  const news = newsOf(world, war, 'won', { side: winner, score: war.score, coins: spoils, joined, turf: turfTaken, ...(deposed ? { loserBossId: deposed } : {}) });
  const events: WorldEvent[] = [news];
  next = record(next, events);
  if (deposed && !isPlayer(deposed)) {
    const dead = next.people[deposed];
    const inherited = passOnCreatures(next.people as Record<string, PersonState>, dead, [bossId]);
    const { creatures: _passedOn, ...rest } = dead;
    next = { ...next, people: { ...inherited.people, [deposed]: { ...rest, ...homeOf(rest), role: 'unemployed' } } };
    next = buildingFallsOn(next, [deposed], [bossId], { id: winnerId, name: won.name }, true);
  }
  const rested = (g: GangState) => ({ ...g, lastWarDay: world.day });
  const gangs = { ...next.gangs };
  for (const id of [winnerId, ...war.allies.attack.map((a) => a.gangId), ...war.allies.defend.map((a) => a.gangId)]) if (gangs[id]) gangs[id] = rested(gangs[id]);
  return { world: withoutWar({ ...next, gangs }, war.id), events };
}

// --- each day ---

/** The day's part of every war: new ones begin, and the ones under way are fought. The day's own number is `day` (the world's has already moved on). */
export function runWars(ended: WorldState): { world: WorldState; events: WorldEvent[] } {
  if (ended.day <= WAR_RULES.notBeforeDay && !ended.wars) return { world: ended, events: [] };
  const today = ended.day - 1;
  let world: WorldState = { ...ended, day: today };
  const events: WorldEvent[] = [];
  const step = (done: { world: WorldState; events: WorldEvent[] } | null) => {
    if (!done) return;
    world = done.world;
    events.push(...done.events);
  };
  for (const { id } of warsOf(world)) {
    const war = world.wars?.[id];
    if (!war) continue;
    // A gang that fell apart meanwhile leaves nothing to fight over.
    const fizzled = [war.attackerId, war.defenderId].some((g) => !world.gangs[g] || world.gangs[g].memberIds.length === 0);
    if (fizzled) {
      const event = newsOf(world, war, 'called-off');
      world = record(withoutWar(world, id), [event]);
      events.push(event);
    } else if (today >= war.startsDay) step(fightNight(world, war));
  }
  if (today >= WAR_RULES.notBeforeDay && today % WAR_RULES.lookEveryDays === 0) {
    for (const id of Object.keys(world.gangs).sort()) if (world.gangs[id]) step(lookForWar(world, world.gangs[id], politicsRoll(id, today, 'war')));
  }
  // Whoever's likely to lose a war just declared may go for the other boss before it starts (assassins.ts).
  for (const war of warsOf(world)) {
    if (war.declaredDay !== today) continue;
    const weaker: WarSide = sideChance(world, war, 'attack') < 0.5 ? 'attack' : 'defend';
    const [gang, enemy] = [world.gangs[principal(war, weaker)], world.gangs[principal(war, otherSide(weaker))]];
    if (gang && enemy && !isPlayer(gang.leaderId ?? '')) step(sendForBoss(world, gang, enemy, politicsRoll(war.id, today, 'hit')));
  }
  // A councillor player hears of the ruins going cheap in their town.
  const seat = world.politicians[PLAYER_ID] ? (playerSeats(world)[0] ?? null) : null;
  const ruins = events.flatMap((e) => (e.type === 'gang-war' ? (e.wrecked ?? []) : []));
  if (seat !== null && ruins.length > 0) {
    const bargains = councillorBargains(world.markets, world.bargains ?? {}, events, today, seat, world.politicians);
    if (bargains.events.length > 0) world = record({ ...world, bargains: bargains.bargains }, bargains.events);
    events.push(...bargains.events);
  }
  return { world: { ...world, day: ended.day }, events };
}
