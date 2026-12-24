/**
 * The player in a gang war (the user, 2026-12-24): as a boss, declaring one, finding allies, buying the attacker off, or
 * joining somebody else's; as a member, fighting for their side; and as an owner in the town it's fought in, paying the
 * attackers or fighting them off to be left alone. (Or selling up, as any day.) The rules everyone follows are in gangWars.ts.
 */

import { WAR_RULES } from '../config/economy';
import type { Creature } from '../creatures/creature';
import { savingsOf } from './bankSimulation';
import { repairBill } from './foodMarketSimulation';
import { free } from './gangElections';
import type { GangState } from './gangSimulation';
import { canFight, declareWar, joinWar, otherSide, payOff, possibleAllies, principal, sideChance, sideOf, targetsFor, tributeFor, warOfGang, warsOf, withWar, wouldJoin, type GangWar, type WarSide } from './gangWars';
import { addNotoriety } from './justiceSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding } from './people';
import { gangOf, intoPocket } from './playerActions';
import { afterDefence, defenderAgainst, type Defender } from './playerFights';
import type { GangWarEvent, WorldEvent, WorldState } from './world';

/** The war the player's gang is in, and the side it's on. */
export function playersWar(world: WorldState): { war: GangWar; side: WarSide; gang: GangState; isBoss: boolean } | null {
  const gang = gangOf(world, PLAYER_ID);
  const found = gang && warOfGang(world, gang.id);
  return gang && found ? { ...found, gang, isBoss: gang.leaderId === PLAYER_ID } : null;
}

/** The wars in towns where the player owns businesses that could be wrecked, and those businesses. */
export function threatenedBy(world: WorldState): { war: GangWar; marketIds: string[] }[] {
  return warsOf(world)
    .filter((w) => !w.spared)
    .map((war) => ({ war, marketIds: Object.values(world.markets).filter((m) => isPlayer(m.ownerId) && townOfBuilding(m.buildingId) === war.townId).map((m) => m.id).sort() }))
    .filter((t) => t.marketIds.length > 0);
}

/** Whether a piece of war news is about the player: their gang, or a town they own businesses in. */
export function concernsPlayer(world: WorldState, event: GangWarEvent): boolean {
  const gang = gangOf(world, PLAYER_ID);
  if (event.loserBossId === PLAYER_ID || event.payerId === PLAYER_ID) return true;
  if (gang && [event.attackerId, event.defenderId, event.allyId].includes(gang.id)) return true;
  if (gang && warOfGang(world, gang.id)?.war.townId === event.townId) return true;
  return ['declared', 'night', 'won', 'paid-off'].includes(event.act) && Object.values(world.markets).some((m) => isPlayer(m.ownerId) && townOfBuilding(m.buildingId) === event.townId);
}

// --- a boss's choices ---

const bossGang = (world: WorldState): GangState | null => {
  const gang = gangOf(world, PLAYER_ID);
  return gang?.leaderId === PLAYER_ID ? gang : null;
};

/** The gangs the player could declare war on, the richest first. */
export function playersTargets(world: WorldState): GangState[] {
  const gang = bossGang(world);
  return gang && canFight(world, gang) ? targetsFor(world, gang) : [];
}

export function playerDeclares(world: WorldState, defenderId: string): { world: WorldState; events: WorldEvent[] } {
  const gang = bossGang(world);
  if (!gang || !playersTargets(world).some((g) => g.id === defenderId)) throw new Error(`The player can't attack ${defenderId}`);
  return declareWar(world, gang.id, defenderId);
}

/** What the player's side has to offer an ally: more once it's behind. */
export function allyShare(war: GangWar, side: WarSide): number {
  return war.score[side] < war.score[otherSide(side)] ? WAR_RULES.desperateSharePercent : WAR_RULES.sharePercent;
}

/** The gangs the player can ask for help in their own war. */
export function askable(world: WorldState): GangState[] {
  const mine = playersWar(world);
  if (!mine?.isBoss || principal(mine.war, mine.side) !== mine.gang.id || mine.war.allies[mine.side].length >= WAR_RULES.mostAllies) return [];
  return possibleAllies(world, mine.war);
}

export function askForHelp(world: WorldState, gangId: string): { world: WorldState; event: GangWarEvent | null } {
  const mine = playersWar(world);
  const gang = askable(world).find((g) => g.id === gangId);
  if (!mine || !gang) throw new Error(`The player can't ask ${gangId}`);
  const percent = allyShare(mine.war, mine.side);
  return wouldJoin(world, mine.war, mine.side, gang, percent) ? joinWar(world, mine.war, mine.side, gang, percent) : { world, event: null };
}

/** The wars the player's gang could join, for a share. */
export function joinable(world: WorldState): GangWar[] {
  const gang = bossGang(world);
  return gang && canFight(world, gang) ? warsOf(world).filter((w) => possibleAllies(world, w).some((g) => g.id === gang.id)) : [];
}

export function playerJoins(world: WorldState, warId: string, side: WarSide): { world: WorldState; event: GangWarEvent } {
  const war = joinable(world).find((w) => w.id === warId);
  const gang = bossGang(world);
  if (!war || !gang || war.allies[side].length >= WAR_RULES.mostAllies) throw new Error(`The player can't join ${warId}`);
  return joinWar(world, war, side, gang, allyShare(war, side));
}

/** What it would cost the player, whose gang is under attack, to buy the attacker off. Null if they can't, or it's too late. */
export function buyOffPrice(world: WorldState): number | null {
  const mine = playersWar(world);
  return mine?.isBoss && mine.war.defenderId === mine.gang.id && world.day < mine.war.startsDay ? tributeFor(mine.gang) : null;
}

export function buyOff(world: WorldState): { world: WorldState; event: GangWarEvent } {
  const mine = playersWar(world);
  const price = buyOffPrice(world);
  if (!mine || price === null || savingsOf(world, PLAYER_ID) < price) throw new Error("The player can't buy them off");
  return payOff(world, mine.war, PLAYER_ID, price);
}

export const playersOdds = (world: WorldState): number | null => {
  const mine = playersWar(world);
  return mine && sideChance(world, mine.war, mine.side);
};

// --- an owner's choices ---

/** What the attackers want to leave the player's businesses in the town alone. */
export const sparePrice = (world: WorldState, marketIds: readonly string[]): number => marketIds.reduce((sum, id) => sum + Math.ceil((repairBill(world.markets[id]) * WAR_RULES.sparePercent) / 100), 0);

export function payToBeSpared(world: WorldState, warId: string): { world: WorldState; paid: number } {
  const threat = threatenedBy(world).find((t) => t.war.id === warId);
  const attacker = threat && world.gangs[threat.war.attackerId];
  const price = threat ? sparePrice(world, threat.marketIds) : 0;
  if (!threat || !attacker || savingsOf(world, PLAYER_ID) < price) throw new Error("The player can't pay");
  const ready = intoPocket(world, price);
  const paid: WorldState = {
    ...ready,
    people: { ...ready.people, [PLAYER_ID]: { ...ready.people[PLAYER_ID], bank: ready.people[PLAYER_ID].bank - price } },
    gangs: { ...ready.gangs, [attacker.id]: { ...ready.gangs[attacker.id], bank: ready.gangs[attacker.id].bank + price } },
  };
  return { world: withWar(paid, { ...threat.war, spared: true }), paid: price };
}

// --- fighting ---

/** The side the player would fight against in a war: their gang's enemies, or, as an owner, the attackers. */
export function enemySide(world: WorldState, war: GangWar): WarSide {
  const mine = playersWar(world);
  return mine?.war.id === war.id ? otherSide(mine.side) : 'attack';
}

/** Whether the player has fought in this war today already. */
export const foughtToday = (world: WorldState, war: GangWar): boolean => war.playerFought === world.day;

/** The best creatures the other side can put up against the player. */
export function warFoes(world: WorldState, war: GangWar): Defender[] {
  return sideOf(world, war, enemySide(world, war))
    .flatMap((gang) => free({ gang, people: world.people, markets: world.markets, relationships: world.relationships ?? {} }))
    .map((id) => defenderAgainst(world, id, null))
    .filter((d): d is Defender => d !== null)
    .sort((a, b) => b.creature.level - a.creature.level)
    .slice(0, WAR_RULES.mostFoes);
}

/** After the player's fight in a war: winning helps their side tonight, or gets their businesses left alone. The creatures they beat stay beaten. */
export function endWarFight(world: WorldState, warId: string, won: boolean, foes: readonly Defender[] = [], after: readonly Creature[] = []): WorldState {
  const hurt = foes.reduce((w, foe, i) => (after[i] ? afterDefence(w, foe, after[i], false, 0) : w), world);
  const war = hurt.wars?.[warId];
  if (!war) return hurt;
  const inIt = playersWar(hurt)?.war.id === warId;
  const next: GangWar = { ...war, playerFought: hurt.day, ...(won && inIt ? { playerWon: playersWar(hurt)!.side } : {}), ...(won && !inIt ? { spared: true } : {}) };
  const known = { ...hurt, people: { ...hurt.people, [PLAYER_ID]: addNotoriety(hurt.people[PLAYER_ID], WAR_RULES.fightNotoriety) } };
  return withWar(known, next);
}
