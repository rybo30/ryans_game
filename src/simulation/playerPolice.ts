/**
 * An officer has seen the player commit a crime (witness.ts), and steps in.
 * The player can hand back what they took and pay the fine, as anyone
 * arrested does; offer a bribe, which bent officers take; or fight the
 * officer off. Losing or backing out of the fight means paying. Nobody goes
 * to jail. Coins only change hands. No Phaser code here.
 */

import { JUSTICE_RULES, WITNESS_RULES } from '../config/economy';
import type { Creature } from '../creatures/creature';
import { savingsOf } from './bankSimulation';
import { createCouncil } from './councilSimulation';
import { addNotoriety } from './justiceSimulation';
import { PLAYER_ID } from './people';
import { gangOf, intoPocket, record, rollDice } from './playerActions';
import type { Defender } from './playerFights';
import { afterDefence } from './playerFights';
import type { PlayerCaughtEvent, ThreatEvent, WorldEvent, WorldState } from './world';

/** What an officer saw the player do. */
export interface Caught {
  officerId: string;
  townId: string;
  /** How many crimes it comes to: one for each business wrecked. */
  crimes: number;
  act: ThreatEvent['act'];
  /** Coins the player walked off with, and whose they were. */
  loot: { victimId: string; coins: number }[];
}

/** What the player's crimes come to, from the events they made. Null if there weren't any. */
export function caughtDoing(events: readonly WorldEvent[], officerId: string, townId: string): Caught | null {
  const crimes = events.filter((e): e is ThreatEvent => e.type === 'threat' && e.byId === PLAYER_ID && !e.seenOffBy);
  if (crimes.length === 0) return null;
  const taken = crimes.filter((e) => e.act === 'robbed' || e.act === 'extorted');
  return { officerId, townId, crimes: crimes.length, act: crimes[0].act, loot: taken.map((e) => ({ victimId: e.ownerId, coins: e.amount - (e.gangCut ?? 0) })) };
}

/** Whether the player's gang pays this officer, who then sees nothing. */
export function isInPocket(world: WorldState, officerId: string): boolean {
  const gang = gangOf(world, PLAYER_ID);
  return gang !== null && Object.values(world.officers[officerId]?.beats ?? {}).some((b) => b.bribe?.payerId === gang.id);
}

export const lootOf = (caught: Caught) => caught.loot.reduce((sum, l) => sum + l.coins, 0);
/** The whole fine for what they did. */
export const fullFine = (caught: Caught) => WITNESS_RULES.fines[caught.act] * caught.crimes;
/** The fine, as far as the player can pay it once they've handed the money back. */
export const fineOn = (world: WorldState, caught: Caught) => Math.max(0, Math.min(fullFine(caught), savingsOf(world, PLAYER_ID) - lootOf(caught)));
/** What it would take to have the officer look away: more than owning up costs, but no worse name. */
export const bribeFor = (caught: Caught) => Math.ceil(((fullFine(caught) + lootOf(caught)) * WITNESS_RULES.bribePercent) / 100);
export const canBribe = (world: WorldState, caught: Caught) => savingsOf(world, PLAYER_ID) >= bribeFor(caught);

const pays = (world: WorldState, coins: number): WorldState => {
  const ready = intoPocket(world, coins);
  return { ...ready, people: { ...ready.people, [PLAYER_ID]: { ...ready.people[PLAYER_ID], bank: ready.people[PLAYER_ID].bank - coins } } };
};
const news = (world: WorldState, { officerId }: Caught, act: PlayerCaughtEvent['act'], amount: number): WorldState => record(world, [{ type: 'player-caught', day: world.day, marketId: null, ownerId: PLAYER_ID, officerId, act, amount }]);

/** Caught fair and square: what was taken goes back, the fine goes to the council, and the player's name is mud. */
export function ownUp(world: WorldState, caught: Caught): { world: WorldState; returned: number; fine: number } {
  let next = world;
  let returned = 0;
  for (const { victimId, coins } of caught.loot) {
    const back = Math.max(0, Math.min(coins, savingsOf(next, PLAYER_ID)));
    if (back === 0 || !next.people[victimId]) continue;
    next = pays(next, back);
    next = { ...next, people: { ...next.people, [victimId]: { ...next.people[victimId], bank: next.people[victimId].bank + back } } };
    returned += back;
  }
  const fine = Math.max(0, Math.min(fullFine(caught), savingsOf(next, PLAYER_ID)));
  next = pays(next, fine);
  const council = next.councils[caught.townId] ?? createCouncil();
  next = {
    ...next,
    councils: { ...next.councils, [caught.townId]: { ...council, treasury: council.treasury + fine } },
    people: { ...next.people, [PLAYER_ID]: addNotoriety(next.people[PLAYER_ID], JUSTICE_RULES.notorietyForArrest) },
  };
  return { world: news(next, caught, 'fined', fine), returned, fine };
}

/** The chance, from 0 to 1, that an officer takes the player's money: next to none for the honest, near certain for the bent. */
export function bribeChance(ruthlessness: number): number {
  const greed = WITNESS_RULES.greed * ruthlessness ** 3;
  return greed / (greed + 1);
}

/** The player offers the officer money to have seen nothing. */
export function offerBribe(world: WorldState, caught: Caught): { world: WorldState; taken: boolean } {
  const dice = rollDice(world);
  if (dice.roll >= bribeChance(world.people[caught.officerId].traits.ruthlessness)) return { world: dice.world, taken: false };
  const bribe = bribeFor(caught);
  const paid = pays(dice.world, bribe);
  const officer = paid.people[caught.officerId];
  return { world: news({ ...paid, people: { ...paid.people, [caught.officerId]: { ...officer, bank: officer.bank + bribe } } }, caught, 'bribed', bribe), taken: true };
}

/** What the officer sends out: their own creatures on their feet, or else the police dog, near the strength of the player's best. */
export function officersTeam(world: WorldState, officerId: string, party: readonly Creature[]): Defender[] {
  const own = (world.people[officerId]?.creatures ?? []).flatMap((creature, index) => (creature.health > 0 ? [{ kind: 'carried' as const, personId: officerId, index, creature }] : []));
  if (own.length > 0) return own;
  const level = Math.max(WITNESS_RULES.dogLeast, Math.round((Math.max(0, ...party.map((c) => c.level)) * WITNESS_RULES.dogPercent) / 100));
  // (Index -1: it belongs to the force, not the officer.)
  return [{ kind: 'carried', personId: officerId, index: -1, creature: { speciesId: 'mastowolf', level, attack: level, health: level } }];
}

/** After the fight: the officer's creatures as they ended it. Seen off, they let the player go, whose name gets worse. */
export function afterOfficerFight(world: WorldState, caught: Caught, won: boolean, team: readonly Defender[], after: readonly Creature[]): WorldState {
  let next = world;
  team.forEach((d, i) => {
    if (d.kind === 'carried' && d.index >= 0) next = afterDefence(next, d, after[i] ?? d.creature, !won, 0);
  });
  if (!won) return next;
  return news({ ...next, people: { ...next.people, [PLAYER_ID]: addNotoriety(next.people[PLAYER_ID], WITNESS_RULES.notorietyForFighting) } }, caught, 'beaten', 0);
}
