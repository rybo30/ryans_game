/**
 * Assassins (the user, 2026-12-29). A gang will have somebody killed for
 * money: for the player, for an NPC with a real grudge and the savings, or
 * for its own boss, who'd rather lose one member than a war. The gang's
 * best fighter goes the next day but one, when no officer is about.
 *
 * If the target sees them first it's a fair fight. If not, the assassin's
 * creature gets to theirs before the fight, which starts with them badly
 * hurt; with nothing to defend them, it's over at once. An NPC who loses is
 * dead, and the player is left with 100 coins, their starter and their
 * Legendaries. Everything else goes to whoever paid, less the assassin's
 * tenth. Coins only change hands. No Phaser code here.
 */

import { ASSASSIN_RULES } from '../config/economy';
import type { Creature } from '../creatures/creature';
import { EXPERIENCE_RULES } from '../creatures/experience';
import { isLegendary, STARTER_IDS } from '../creatures/creatures';
import { strength, teamFight } from '../creatures/fight';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { buildingById, countyOf } from '../world/worldMap';
import { avengersIn, forgiven, friendsOf, mourn, type Avenger } from './avengers';
import { savingsOf } from './bankSimulation';
import { createCouncil } from './councilSimulation';
import { buildingFallsOn, takeEverything } from './directedActions';
import { politicsRoll } from './gangElections';
import { replaceLostLeaders } from './gangLeaders';
import type { GangState } from './gangSimulation';
import { addNotoriety, isJailed, JUSTICE_RULES } from './justiceSimulation';
import { isPlayer, PLAYER_ID, STORY_CHARACTERS, townOfBuilding } from './people';
import { nearestTowns } from './migrationSimulation';
import { cashFor, gangOf, intoPocket, priceOf, record } from './playerActions';
import type { Defender } from './playerFights';
import { sendToKennel } from './playerKennel';
import { commercialValue, homeValue, rentLevels, roofRent } from './propertySimulation';
import { feel, liveReasons, type Cause } from './reasons';
import { pruneGone, scoreBetween } from './relationships';
import { pickNumber } from './townStories';
import { chanceNear } from './witness';
import type { AssassinationEvent, WorldEvent, WorldState } from './world';

export { ASSASSIN_RULES };

/** Somebody has been paid to kill somebody. */
export interface Contract {
  hirerId: string;
  targetId: string;
  gangId: string;
  assassinId: string;
  /** What the hirer has paid, to the gang and the assassin between them. Nothing, for a boss using their own member. */
  fee: number;
  /** ('greed': the assassin has come back for whoever hired them, and is working for themselves.) */
  why: 'paid' | 'war' | 'greed';
  /** The day the assassin goes looking. Moves on while there's an officer about. */
  dueDay: number;
  /** How many days they've put it off. */
  waited: number;
}

export interface AssassinsState {
  contracts: Contract[];
  /** Until which day nobody will take money for these people: they've just been through it. */
  safeUntil: Record<string, number>;
  /** Friends of the dead, looking for whoever did it (avengers.ts). Missing: nobody is. */
  avengers?: Avenger[];
}

type Out = { world: WorldState; events: WorldEvent[] };

export const contractsIn = (world: Pick<WorldState, 'assassins'>): readonly Contract[] => world.assassins?.contracts ?? [];
/** Whoever is after the player, if anybody is. */
export const contractOnPlayer = (world: Pick<WorldState, 'assassins'>): Contract | null => contractsIn(world).find((c) => isPlayer(c.targetId)) ?? null;

function withAssassins(world: WorldState, contracts: readonly Contract[], safeUntil: Record<string, number>): WorldState {
  const { assassins: _old, ...rest } = world;
  const safe = Object.fromEntries(Object.entries(safeUntil).filter(([id, day]) => day >= world.day && world.people[id]));
  const avengers = [...avengersIn(world)];
  return contracts.length === 0 && Object.keys(safe).length === 0 && avengers.length === 0 ? rest : { ...rest, assassins: { contracts: [...contracts], safeUntil: safe, ...(avengers.length > 0 ? { avengers } : {}) } };
}
/** The contract is over, one way or another, and its target is left alone for a while. */
const closed = (world: WorldState, contract: Contract): WorldState =>
  withAssassins(world, contractsIn(world).filter((c) => c.targetId !== contract.targetId), { ...world.assassins?.safeUntil, [contract.targetId]: world.day + (isPlayer(contract.targetId) ? ASSASSIN_RULES.playerSafeDays : ASSASSIN_RULES.safeDays) });

// --- who, and for how much ---

/** What someone has, all told: savings, businesses, shares and buildings. */
export function worthOf(world: WorldState, id: string): number {
  let worth = Math.max(0, savingsOf(world, id));
  for (const m of Object.values(world.markets)) {
    if (m.ownerId === id) worth += priceOf(world, m.id, id);
    else if (m.partners?.[id]) worth += Math.round((priceOf(world, m.id, id) * m.partners[id]) / 100);
  }
  const rents = new Map(Object.values(world.markets).map((m) => [m.buildingId, m.rent]));
  for (const [buildingId, p] of Object.entries(world.property)) {
    if (p.ownerId !== id) continue;
    const value = buildingById(buildingId).kind === 'home' ? homeValue(townOfBuilding(buildingId)) : commercialValue(rents.get(buildingId) ?? 1);
    worth += Math.max(0, value - p.owed);
  }
  return worth;
}

/** What a gang asks to kill someone: a couple of months' rent where they live, whoever they are. */
export function feeFor(world: WorldState, targetId: string): number {
  const rents = rentLevels(world.towns, world.people, world.markets, world.gangs, world.built ?? {});
  return roofRent(rents.get(world.people[targetId].townId), world.people[targetId].townId) * ASSASSIN_RULES.rentDays;
}
/** The assassin's part of a fee. */
export const shareOf = (fee: number): number => Math.floor((fee * ASSASSIN_RULES.sharePercent) / 100);

/** Whether the story needs someone alive: its cast, and anyone it made a face for. */
const isInStory = (world: WorldState, id: string) => STORY_CHARACTERS.has(id) || id.startsWith('story-') || id === 'rival' || (!isPlayer(id) && world.people[id]?.look !== undefined);

/** Whether anybody would take the job. A gang down to one member would die with them, so they're left alone too. */
export function canBeTarget(world: WorldState, id: string): boolean {
  if (!world.people[id] || isInStory(world, id) || world.president?.id === id || isJailed(world.people[id])) return false;
  if ((world.assassins?.safeUntil[id] ?? 0) > world.day || contractsIn(world).some((c) => c.targetId === id || c.assassinId === id)) return false;
  if ((gangOf(world, id)?.memberIds.length ?? 2) < 2) return false;
  // The player gets time to find their feet, and is left alone while the whole county is at their throat.
  return !isPlayer(id) || (world.day >= ASSASSIN_RULES.playerNotBeforeDay && !world.uprising);
}

/** Whether a killing could succeed: nobody has ever managed it on a vampire (the user, 2026-12-30), so the player is never offered the job, and no story turns on it. */
export const canBeKilled = (world: WorldState, id: string): boolean => canBeTarget(world, id) && !world.people[id].vampire;

const standing = (world: WorldState, id: string) => (world.people[id]?.creatures ?? []).filter((c) => c.health > 0).sort((a, b) => strength(b) - strength(a));

/** Who the gang would send: whichever of its members has the strongest creature. Never the boss, the player, or anybody in the job already. */
export function hitmanFor(world: WorldState, gang: GangState, hirerId: string, targetId: string): string | null {
  const free = gang.memberIds.filter(
    (id) => !isPlayer(id) && id !== gang.leaderId && id !== hirerId && id !== targetId && !!world.people[id] && !isJailed(world.people[id]) && !isInStory(world, id) && standing(world, id).length > 0 && !contractsIn(world).some((c) => c.assassinId === id || c.targetId === id),
  );
  return free.sort((a, b) => strength(standing(world, b)[0]) - strength(standing(world, a)[0]) || a.localeCompare(b))[0] ?? null;
}

export type HireRefusal = 'not-them' | 'one-of-ours' | 'busy' | 'nobody' | 'cannot-afford';

/** Why a gang won't take the job, or null if it will. */
export function hireRefusal(world: WorldState, gang: GangState, hirerId: string, targetId: string): HireRefusal | null {
  if (gang.memberIds.includes(targetId)) return 'one-of-ours';
  if (hirerId === targetId || !canBeTarget(world, targetId)) return 'not-them';
  if (contractsIn(world).some((c) => c.hirerId === hirerId)) return 'busy';
  if (!hitmanFor(world, gang, hirerId, targetId)) return 'nobody';
  return cashFor(world, hirerId) < feeFor(world, targetId) ? 'cannot-afford' : null;
}

/** Somebody pays a gang to have somebody killed. */
export function hire(world: WorldState, gangId: string, hirerId: string, targetId: string): WorldState {
  const refusal = hireRefusal(world, world.gangs[gangId], hirerId, targetId);
  if (refusal) throw new Error(`${gangId} won't take ${hirerId}'s money: ${refusal}`);
  return takeJob(world, gangId, hirerId, targetId, hitmanFor(world, world.gangs[gangId], hirerId, targetId)!, world.day + 1);
}

/** The money goes down first: the assassin's part to them, and the rest to the gang. */
export function takeJob(world: WorldState, gangId: string, hirerId: string, targetId: string, assassinId: string, dueDay: number): WorldState {
  const fee = feeFor(world, targetId);
  const ready = pays(world, hirerId, assassinId, shareOf(fee));
  const rest = intoPocket(ready, fee - shareOf(fee), hirerId);
  const gang = rest.gangs[gangId];
  const paid: WorldState = { ...rest, people: purse(rest, hirerId, shareOf(fee) - fee), gangs: { ...rest.gangs, [gangId]: { ...gang, bank: gang.bank + fee - shareOf(fee) } } };
  return withContract(paid, { hirerId, targetId, gangId, assassinId, fee, why: 'paid', dueDay, waited: 0 });
}

const purse = (world: WorldState, id: string, change: number): WorldState['people'] => ({ ...world.people, [id]: { ...world.people[id], bank: world.people[id].bank + change } });
/** Coins from one person to another. */
export function pays(world: WorldState, fromId: string, toId: string, amount: number): WorldState {
  const ready = intoPocket(world, amount, fromId);
  const paid = { ...ready, people: purse(ready, fromId, -amount) };
  return { ...paid, people: purse(paid, toId, amount) };
}

/** (Somebody always talks the day before: see gossip.ts.) */
export const withContract = (world: WorldState, contract: Contract): WorldState => withAssassins(world, [...contractsIn(world), contract], world.assassins?.safeUntil ?? {});

/** A boss who wants a war they'd lose sends somebody after the other boss instead. Null if they don't. */
export function sendForBoss(world: WorldState, gang: GangState, enemy: GangState, roll: () => number): Out | null {
  const bossId = gang.leaderId;
  const targetId = enemy.leaderId;
  if (!bossId || !targetId || !world.people[bossId] || roll() * 100 >= ASSASSIN_RULES.warPercent) return null;
  if (contractsIn(world).some((c) => c.hirerId === bossId) || !canBeTarget(world, targetId) ) return null;
  const assassinId = hitmanFor(world, gang, bossId, targetId);
  if (!assassinId) return null;
  // (The night belongs to the day before, so there's a day for word to get round.)
  return { world: withContract(world, { hirerId: bossId, targetId, gangId: gang.id, assassinId, fee: 0, why: 'war', dueDay: world.day + 2, waited: 0 }), events: [] };
}

// --- the deed ---

/** Someone's fine for it, as far as they can pay, to the town's council. */
function fined(world: WorldState, id: string, townId: string): WorldState {
  const fine = Math.max(0, Math.min(ASSASSIN_RULES.fine, cashFor(world, id)));
  const ready = intoPocket(world, fine, id);
  const council = ready.councils[townId] ?? createCouncil();
  return {
    ...ready,
    people: { ...ready.people, [id]: addNotoriety({ ...ready.people[id], bank: ready.people[id].bank - fine }, JUSTICE_RULES.notorietyForArrest) },
    councils: { ...ready.councils, [townId]: { ...council, treasury: council.treasury + fine } },
  };
}

const newsOf = (world: WorldState, c: Contract, outcome: AssassinationEvent['outcome'], more: Partial<AssassinationEvent> = {}): AssassinationEvent => ({
  type: 'assassination', day: world.day, marketId: null, ownerId: c.targetId, hirerId: c.hirerId, assassinId: c.assassinId, gangId: c.gangId, gangName: world.gangs[c.gangId]?.name ?? 'a gang', why: c.why, outcome, named: false, cut: 0, ...more,
});

const finish = (world: WorldState, contract: Contract, event: AssassinationEvent): Out => ({ world: record(closed(world, contract), [event]), events: [event] });

/** The job comes to nothing. The gang and the assassin hand back what they still have of the money. */
export function callOff(world: WorldState, contract: Contract): Out {
  const { hirerId, assassinId, gangId, fee } = contract;
  let next = closed(world, contract);
  if (!next.people[hirerId]) return { world: next, events: [] };
  if (next.people[assassinId]) next = pays(next, assassinId, hirerId, Math.max(0, Math.min(shareOf(fee), cashFor(next, assassinId))));
  const gang = next.gangs[gangId];
  const back = gang ? Math.max(0, Math.min(fee - shareOf(fee), gang.bank)) : 0;
  if (back > 0) next = { ...next, gangs: { ...next.gangs, [gangId]: { ...gang, bank: gang.bank - back } }, people: purse(next, hirerId, back) };
  return { world: next, events: [] };
}

/** Whether everybody it takes is still about. */
export const isOn = (world: WorldState, c: Contract): boolean => [c.hirerId, c.targetId, c.assassinId].every((id) => world.people[id]) && (!!world.gangs[c.gangId] || isPlayer(c.assassinId)) && !isJailed(world.people[c.assassinId]);

/** The assassin gives up the name of whoever sent them, or doesn't. */
const talks = (c: Contract, day: number) => politicsRoll(c.assassinId, day, 'talks')() * 100 < ASSASSIN_RULES.talksPercent;
/** What one person did changes how another feels about them. */
export const soured = (world: WorldState, byId: string, toId: string, delta: number, what: Cause): WorldState => (byId === toId ? world : feel(world, [{ a: byId, b: toId, delta, what, by: byId }]));

/** An officer turned up as the assassin went for it. Nobody dies; the assassin is fined, and so is whoever they name. */
export function caughtInTheAct(world: WorldState, contract: Contract, officerId: string): Out {
  const townId = world.people[contract.targetId].townId;
  const named = talks(contract, world.day);
  let next = fined(world, contract.assassinId, townId);
  if (named && contract.why === 'greed') next = soured(next, contract.hirerId, contract.targetId, ASSASSIN_RULES.unforgiven, 'sent-assassin');
  else if (named) next = soured(fined(next, contract.hirerId, townId), contract.hirerId, contract.targetId, ASSASSIN_RULES.unforgiven, 'sent-assassin');
  return finish(next, contract, newsOf(world, contract, 'stopped', { named, officerId }));
}

/** The assassin was beaten, by the target or by the player stepping in, and ran for it. */
export function sawOff(world: WorldState, contract: Contract, byId: string = contract.targetId): Out {
  const named = isPlayer(contract.targetId) || talks(contract, world.day);
  let next: WorldState = { ...world, people: { ...world.people, [contract.assassinId]: addNotoriety(world.people[contract.assassinId], JUSTICE_RULES.notorietyForCrime) } };
  if (named) next = soured(next, contract.hirerId, contract.targetId, ASSASSIN_RULES.unforgiven, 'sent-assassin');
  if (byId !== contract.targetId) next = soured(soured(next, byId, contract.targetId, ASSASSIN_RULES.savedMyLife, 'saved-life'), byId, contract.hirerId, ASSASSIN_RULES.spoiltIt, 'spoilt-killing');
  return finish(next, contract, newsOf(world, contract, 'beaten', { named, ...(byId === contract.targetId ? {} : { savedById: byId }) }));
}

/** Creatures struck before the fight: down to somewhere between a quarter and a half of their health. */
export function ambushed(team: readonly Creature[], roll: () => number): Creature[] {
  const [least, most] = ASSASSIN_RULES.ambushHealthPercent;
  return team.map((c) => (c.health <= 0 ? c : { ...c, health: Math.max(1, Math.min(c.health, Math.round((c.level * (least + roll() * (most - least))) / 100))) }));
}

const withTeam = (world: WorldState, id: string, creatures: readonly Creature[]): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], ...(creatures.length > 0 ? { creatures } : {}) } } });

/** What the target can do about it, and who came out on top. NPCs only: the player fights their own fights. */
export function carryOut(world: WorldState, contract: Contract, roll: () => number): Out & { spotted: boolean; fought: boolean } {
  // A vampire always wins, creatures or not, and nobody who was there can say how.
  if (world.people[contract.targetId].vampire) {
    const beaten = (world.people[contract.assassinId].creatures ?? []).map((c) => ({ ...c, health: 0 }));
    return { ...sawOff(withTeam(world, contract.assassinId, beaten), contract), spotted: true, fought: true };
  }
  const theirs = world.people[contract.targetId].creatures ?? [];
  const spotted = roll() * 100 < ASSASSIN_RULES.spottedPercent;
  if (!theirs.some((c) => c.health > 0)) return { ...killed(world, contract), spotted: false, fought: false };
  const mine = world.people[contract.assassinId].creatures ?? [];
  if (!mine.some((c) => c.health > 0)) return { ...callOff(world, contract), spotted: false, fought: false };
  const order = (team: readonly Creature[]) => team.map((_, i) => i).sort((a, b) => strength(team[b]) - strength(team[a]) || a - b);
  const [a, b] = [order(mine), order(theirs)];
  const facing = spotted ? theirs : ambushed(theirs, roll);
  const result = teamFight(a.map((i) => mine[i]), b.map((i) => facing[i]), roll);
  let next = withTeam(world, contract.assassinId, mine.map((_, i) => result.a[a.indexOf(i)]));
  next = withTeam(next, contract.targetId, theirs.map((_, i) => result.b[b.indexOf(i)]));
  return { ...(result.winner === 'a' ? killed(next, contract) : sawOff(next, contract)), spotted, fought: true };
}

/** Creatures handed to someone: as many as they can carry, the strongest first. The player's kennel takes the rest; anyone else's run off. */
function handCreatures(world: WorldState, creatures: readonly Creature[], toId: string): WorldState {
  let next = world;
  for (const creature of [...creatures].sort((a, b) => strength(b) - strength(a))) {
    const has = next.people[toId].creatures ?? [];
    if (has.length < MAX_PARTY_SIZE) next = withTeam(next, toId, [...has, creature]);
    else if (isPlayer(toId)) next = sendToKennel(next, creature) ?? next;
  }
  return next;
}

/** The assassin's tenth of all of it, from whoever has it all now, as far as their savings go. */
function payCut(world: WorldState, contract: Contract, worth: number): { world: WorldState; cut: number } {
  if (contract.hirerId === contract.assassinId) return { world, cut: 0 };
  const cut = Math.max(0, Math.min(Math.round((worth * ASSASSIN_RULES.cutPercent) / 100), cashFor(world, contract.hirerId)));
  return { world: pays(world, contract.hirerId, contract.assassinId, cut), cut };
}

/** They've killed for money now, and nobody will ever quite forget it. */
function branded(world: WorldState, id: string): WorldState {
  const person = addNotoriety(world.people[id], JUSTICE_RULES.maxNotoriety);
  return { ...world, people: { ...world.people, [id]: { ...person, hits: (person.hits ?? 0) + 1 } } };
}

/** A gang whose last member was the target is no more, and its kitty goes with everything else they had (a debt too). */
function withoutEmptied(before: WorldState, after: WorldState, hirerId: string): WorldState {
  const emptied = Object.values(after.gangs).filter((g) => g.memberIds.length === 0 && (before.gangs[g.id]?.memberIds.length ?? 0) > 0);
  if (emptied.length === 0) return after;
  const hirer = after.people[hirerId];
  return {
    ...after,
    people: { ...after.people, [hirerId]: { ...hirer, bank: hirer.bank + emptied.reduce((sum, g) => sum + g.bank, 0) } },
    gangs: Object.fromEntries(Object.entries(after.gangs).filter(([id]) => !emptied.some((g) => g.id === id))),
  };
}

/** The target is dead, and whoever paid for it has everything they had. */
export function killed(world: WorldState, contract: Contract): Out {
  const { targetId, hirerId } = contract;
  const target = world.people[targetId];
  const worth = worthOf(world, targetId);
  const { creatures = [], kennel, ...rest } = target;
  let next = handCreatures({ ...world, people: { ...world.people, [targetId]: rest } }, [...creatures, ...(kennel?.creatures ?? [])], hirerId);
  const friends = friendsOf(world, targetId, [hirerId, contract.assassinId]);
  next = buildingFallsOn(next, [targetId], [hirerId], world.gangs[contract.gangId] ?? { id: contract.gangId, name: 'a gang' }, true);
  next = withoutEmptied(world, next, hirerId);
  next = { ...next, gangs: replaceLostLeaders(next.gangs, next.people, next.markets) };
  const paid = payCut(next, contract, worth);
  const business = Object.values(world.markets).find((m) => m.ownerId === targetId);
  const buildingId = business?.buildingId ?? target.homeId ?? undefined;
  // (The name goes with the news: by tomorrow there's nobody to look it up on.)
  const out = finish(mourn(branded(paid.world, contract.assassinId), friends, target.name, contract.assassinId, hirerId), contract, newsOf(world, contract, 'killed', { cut: paid.cut, townId: target.townId, ...(buildingId ? { buildingId } : {}) }));
  return { ...out, world: wantsMore(out.world, contract, worth) };
}

/**
 * The assassin has seen what a tenth of it looks like, and what the rest
 * looks like, and may be back for whoever has it now (the user, 2026-12-27).
 */
function wantsMore(world: WorldState, contract: Contract, worth: number): WorldState {
  const { assassinId, hirerId, why } = contract;
  if (why !== 'paid' || isPlayer(assassinId) || worth < ASSASSIN_RULES.filthyRich || !world.people[assassinId] || world.people[assassinId].traits.ruthlessness < ASSASSIN_RULES.greedyFrom) return world;
  if (politicsRoll(assassinId, world.day, 'greed')() * 100 >= ASSASSIN_RULES.greedPercent || !canBeTarget(world, hirerId) || contractsIn(world).some((c) => c.assassinId === assassinId || c.targetId === assassinId)) return world;
  return withContract(world, { hirerId: assassinId, targetId: hirerId, gangId: contract.gangId, assassinId, fee: 0, why: 'greed', dueDay: world.day + ASSASSIN_RULES.greedDays, waited: 0 });
}

// --- the player ---

const LENT = ['pterohawk', 'vulcanstag', 'mosacroc', 'stonecamel', 'aerocondor', 'flarebear'] as const;

/** What comes at the player: the assassin's own creatures, strongest first, and wherever those are nothing much beside the player's best, something the gang has lent them. */
export function hitTeam(world: WorldState, contract: Contract, party: readonly Creature[]): Defender[] {
  const own: Defender[] = (world.people[contract.assassinId]?.creatures ?? [])
    .flatMap((creature, index) => (creature.health > 0 ? [{ kind: 'carried' as const, personId: contract.assassinId, index, creature }] : []))
    .sort((a, b) => strength(b.creature) - strength(a.creature));
  const best = Math.max(1, ...party.map((c) => c.level));
  const from = pickNumber('lent', contract.assassinId, contract.targetId);
  const team = ASSASSIN_RULES.lentPercent.map((percent, i): Defender => {
    const level = Math.min(EXPERIENCE_RULES.maxLevel, Math.max(1, Math.round((best * percent) / 100)));
    if (own[i] && own[i].creature.level >= level) return own[i];
    // (Index -1: it's only lent. Their own best is the one the player has seen at their heel, on a very good day.)
    const speciesId = i === 0 && own[0] ? own[0].creature.speciesId : LENT[(from + i) % LENT.length];
    return { kind: 'carried', personId: contract.assassinId, index: -1, creature: { speciesId, level, attack: level, health: level } };
  });
  return [...team, ...own.slice(team.length)].slice(0, MAX_PARTY_SIZE);
}

/**
 * What the player is left with: every Legendary, since there's only one of each. Marta has a new starter for them
 * (story/freshStart.ts); with no Marta in the world they keep their starter, or their best if it's long gone.
 */
export function keptCreatures(all: readonly Creature[], hasMarta: boolean): Creature[] {
  if (hasMarta) return all.filter((c) => isLegendary(c.speciesId));
  const best = (from: readonly Creature[]) => [...from].sort((a, b) => strength(b) - strength(a))[0];
  const starter = best(all.filter((c) => STARTER_IDS.includes(c.speciesId))) ?? best(all.filter((c) => !isLegendary(c.speciesId)));
  return all.filter((c) => c === starter || isLegendary(c.speciesId));
}

/** What the player lost, for telling them. */
export interface Stripped extends Out {
  coins: number;
  businesses: number;
  buildings: number;
  creatures: number;
}

/**
 * Dying wipes the slate (the user, 2026-12-29): nobody loves or hates the
 * player any more, not even whoever sent the assassin, and nobody has heard
 * anything bad about them. How everybody else feels about each other stays.
 */
function cleanSlate(world: WorldState): WorldState {
  const { hits: _hits, ...me } = world.people[PLAYER_ID];
  const relationships = pruneGone(world.relationships ?? {}, (id) => !isPlayer(id));
  return forgiven({ ...world, relationships, ...(world.reasons ? { reasons: liveReasons(world.reasons, relationships) } : {}), people: { ...world.people, [PLAYER_ID]: { ...me, notoriety: 0 } } });
}

/** The player loses to an assassin: whoever sent them gets the lot, but for 100 coins and the Legendaries. */
export function stripPlayer(world: WorldState, contract: Contract): Stripped {
  const { hirerId } = contract;
  const worth = Math.max(0, worthOf(world, PLAYER_ID) - ASSASSIN_RULES.playerKeeps);
  let next = world;
  // The 100 comes out of their pocket, then the bank; what's in the bank after that has a new name on it.
  const coins = Math.max(0, savingsOf(next, PLAYER_ID) - ASSASSIN_RULES.playerKeeps);
  const wanted = Math.min(ASSASSIN_RULES.playerKeeps, cashFor(next));
  if (next.people[PLAYER_ID].bank < wanted) next = intoPocket(next, wanted);
  const keeps = Math.max(0, Math.min(ASSASSIN_RULES.playerKeeps, next.people[PLAYER_ID].bank));
  const banks = Object.fromEntries(
    Object.entries(next.banks).map(([id, bank]) => {
      const { [PLAYER_ID]: held = 0, ...accounts } = bank.accounts;
      return [id, held === 0 ? bank : { ...bank, accounts: { ...accounts, [hirerId]: (accounts[hirerId] ?? 0) + held } }];
    }),
  );
  next = { ...next, banks };
  const purse = (w: WorldState, change: number): WorldState => ({ ...w, people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], bank: w.people[PLAYER_ID].bank + change } } });
  const taken = takeEverything(purse(next, -keeps), PLAYER_ID, [hirerId])!;
  next = purse(taken.world, keeps);
  // (After the businesses: the player's guards come home from those when they change hands.)
  const me = next.people[PLAYER_ID];
  const all = [...(me.creatures ?? []), ...(me.kennel?.creatures ?? [])];
  const kept = keptCreatures(all, !!world.people.marta);
  const lost = all.filter((c) => !kept.includes(c));
  const { kennel, creatures: _had, ...bare } = me;
  const boarded = kept.slice(MAX_PARTY_SIZE);
  next = { ...next, people: { ...next.people, [PLAYER_ID]: { ...bare, ...(kept.length > 0 ? { creatures: kept.slice(0, MAX_PARTY_SIZE) } : {}), ...(boarded.length > 0 ? { kennel: { at: kennel?.at ?? null, creatures: boarded } } : {}) } } };
  next = handCreatures(next, lost, hirerId);
  // Nobody can still be bidding for what isn't the player's.
  const { offers: _offers, buildingOffers: _buildingOffers, ...clean } = next;
  const paid = payCut(clean, contract, worth);
  const event = newsOf(world, contract, 'robbed', { named: true, cut: paid.cut });
  const over = finish(paid.world, contract, event);
  return { ...over, world: cleanSlate(over.world), coins, businesses: Object.keys(taken.taken.businesses).length, buildings: Object.keys(taken.taken.buildings).length, creatures: lost.length };
}

// --- each night ---

/** Whether this is somebody who'd pay to have a person killed, if they hated them enough. */
export function mightHire(world: WorldState, id: string): boolean {
  const person = world.people[id];
  return !!person && !isPlayer(id) && !isJailed(person) && person.role !== 'officer' && person.traits.ruthlessness >= ASSASSIN_RULES.ruthlessness;
}

/** Someone who hates somebody enough, and has the money and the stomach, goes to see their local gang. */
function lookForGrudges(world: WorldState): WorldState {
  const day = world.day;
  let next = world;
  let taken = 0;
  const scores = world.relationships ?? {};
  for (const key of Object.keys(scores).filter((k) => scores[k] <= ASSASSIN_RULES.hatred).sort((a, b) => scores[a] - scores[b] || a.localeCompare(b))) {
    if (taken >= ASSASSIN_RULES.mostNewANight) break;
    const [a, b] = key.split('|');
    for (const [hirerId, targetId] of [[a, b], [b, a]]) {
      const hirer = next.people[hirerId];
      if (!next.people[targetId] || !mightHire(next, hirerId)) continue;
      if (politicsRoll(hirerId, day, 'grudge')() * 100 >= ASSASSIN_RULES.grudgePercent) continue;
      const gang = localGang(next, hirer.townId, hirerId, targetId);
      if (!gang) continue;
      next = hire(next, gang.id, hirerId, targetId);
      taken++;
      break;
    }
  }
  return next;
}

/** The gang someone would go to: their own, or one from their town, or the next one. */
function localGang(world: WorldState, townId: string, hirerId: string, targetId: string): GangState | null {
  const own = gangOf(world, hirerId)?.id;
  const near = [townId, ...nearestTowns(townId, world.towns)].filter((t) => countyOf(t) === countyOf(townId)).slice(0, 2);
  const base = (g: GangState) => near.indexOf(g.homeId ? townOfBuilding(g.homeId) : (world.people[g.memberIds[0]]?.townId ?? ''));
  return (
    Object.values(world.gangs)
      .filter((g) => (g.id === own || base(g) >= 0) && hireRefusal(world, g, hirerId, targetId) === null)
      .sort((a, b) => Number(b.id === own) - Number(a.id === own) || base(a) - base(b) || a.id.localeCompare(b.id))[0] ?? null
  );
}

/**
 * The night's part of it: jobs that were due and weren't seen on the street
 * are done now, and new ones taken. An assassin who'd be seen by an officer
 * puts it off. The day's own number is `day` (the world's has moved on).
 * The player's never settled here: they're always there for their own.
 */
export function runContracts(ended: WorldState): Out {
  const today = ended.day - 1;
  let world: WorldState = { ...ended, day: today };
  const events: WorldEvent[] = [];
  const step = (out: Out) => {
    world = out.world;
    events.push(...out.events);
  };
  for (const contract of contractsIn(world)) {
    if (!contractsIn(world).includes(contract)) continue;
    if (!isOn(world, contract)) step(callOff(world, contract));
    if (!contractsIn(world).includes(contract) || contract.dueDay > today) continue;
    // The player does their own work, or doesn't (playerHits.ts).
    if (isPlayer(contract.assassinId)) {
      step(callOff(world, contract));
      world = soured(world, PLAYER_ID, contract.hirerId, ASSASSIN_RULES.neverDidIt, 'never-did-it');
      continue;
    }
    const roll = politicsRoll(contract.targetId, today, 'assassin');
    const townId = world.people[contract.targetId].townId;
    const officers = Object.keys(world.officers).filter((id) => world.people[id]?.townId === townId).sort();
    const near = chanceNear(Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === townId).length, { onIt: false, size: 1 });
    const officerId = officers.find(() => roll() < near);
    const putOff = isPlayer(contract.targetId) || officerId !== undefined;
    if (putOff && contract.waited >= ASSASSIN_RULES.givesUpAfterDays) step(callOff(world, contract));
    else if (putOff) world = withAssassins(world, contractsIn(world).map((c) => (c === contract ? { ...c, dueDay: today + 1, waited: c.waited + 1 } : c)), world.assassins!.safeUntil);
    // They looked, and the coast was clear. Then somebody came round the corner.
    else if (officers.length > 0 && roll() * 100 < ASSASSIN_RULES.caughtPercent) step(caughtInTheAct(world, contract, officers[0]));
    else step(carryOut(world, contract, roll));
  }
  world = { ...world, day: ended.day };
  if (today >= ASSASSIN_RULES.notBeforeDay && today % ASSASSIN_RULES.lookEveryDays === 0) world = lookForGrudges(world);
  return { world, events };
}

/** People the player might want gone, for the gang's menu: whoever they're on the worst terms with, then rival bosses, then the richest in town. */
export function peopleWorthKilling(world: WorldState, townId: string, gang: GangState): string[] {
  const love = (id: string) => scoreBetween(world.relationships ?? {}, PLAYER_ID, id);
  const bosses = new Set(Object.values(world.gangs).map((g) => g.leaderId).filter((id): id is string => !!id));
  const owners = new Set(Object.values(world.markets).filter((m) => townOfBuilding(m.buildingId) === townId).map((m) => m.ownerId));
  const near = new Set([townId, ...nearestTowns(townId, world.towns).slice(0, 2)]);
  const rank = (id: string) => (love(id) <= ASSASSIN_RULES.dislikes ? 0 : bosses.has(id) ? 1 : 2);
  const listed = Object.keys(world.people).filter((id) => !isPlayer(id) && !gang.memberIds.includes(id) && (love(id) <= ASSASSIN_RULES.dislikes || owners.has(id) || (bosses.has(id) && near.has(world.people[id].townId))) && canBeTarget(world, id));
  const worth = new Map(listed.map((id) => [id, worthOf(world, id)]));
  return listed.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? love(a) - love(b) : 0) || worth.get(b)! - worth.get(a)! || a.localeCompare(b));
}
