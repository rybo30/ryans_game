/**
 * The player's part in their gang's politics (the user, 2026-12-24): standing for boss, leaning on members for their
 * votes, and staging a coup. The rules everyone follows are in gangElections.ts.
 */

import type { Creature } from '../creatures/creature';
import { byStrength, coupSides, free, GANG_POLITICS_RULES, politicsRoll, throwOut, type GangCampaign, type GangScene } from './gangElections';
import type { GangState } from './gangSimulation';
import { addNotoriety } from './justiceSimulation';
import { isPlayer, PLAYER_ID, townOfBuilding, type PersonState } from './people';
import { gangOf, record } from './playerActions';
import { afterDefence, defenderAgainst, type Defender } from './playerFights';
import { feel } from './reasons';
import type { GangCoupEvent, WorldState } from './world';

const sceneOf = (world: WorldState, gang: GangState): GangScene => ({ gang, people: world.people, markets: world.markets, relationships: world.relationships ?? {} });
const withGang = (world: WorldState, gang: GangState): WorldState => ({ ...world, gangs: { ...world.gangs, [gang.id]: gang } });
const campaignOf = (gang: GangState): GangCampaign => gang.campaign ?? { stands: false, leaned: {} };

/** The player puts their name down for the gang's next vote, or takes it off. (A boss always stands.) */
export function standInGang(world: WorldState, stands: boolean): WorldState {
  const gang = gangOf(world, PLAYER_ID);
  if (!gang || gang.leaderId === PLAYER_ID) return world;
  return withGang(world, { ...gang, campaign: { ...campaignOf(gang), stands } });
}

/** The members the player can still lean on before the next vote, the most timid first. */
export function leanable(world: WorldState): string[] {
  const gang = gangOf(world, PLAYER_ID);
  if (!gang) return [];
  return free(sceneOf(world, gang))
    .filter((id) => !isPlayer(id) && id !== gang.leaderId && campaignOf(gang).leaned[id] === undefined)
    .sort((a, b) => world.people[a].traits.nerve - world.people[b].traits.nerve || a.localeCompare(b));
}

/** The chance a member gives in when the player leans on them. */
export const leanChance = (person: PersonState): number => 1 - person.traits.nerve * GANG_POLITICS_RULES.leanNerve;

/** The player leans on a member for their vote. They give in or laugh, and like the player less either way. */
export function leanOn(world: WorldState, memberId: string): { world: WorldState; gaveIn: boolean } {
  const gang = gangOf(world, PLAYER_ID);
  if (!gang || !leanable(world).includes(memberId)) throw new Error(`The player can't lean on ${memberId}`);
  const gaveIn = politicsRoll(gang.id, world.day, memberId)() < leanChance(world.people[memberId]);
  const campaign = campaignOf(gang);
  const next = withGang(world, { ...gang, campaign: { ...campaign, leaned: { ...campaign.leaned, [memberId]: gaveIn } } });
  return {
    gaveIn,
    world: feel(
      { ...next, people: { ...next.people, [PLAYER_ID]: addNotoriety(next.people[PLAYER_ID], GANG_POLITICS_RULES.leanNotoriety) } },
      [{ a: PLAYER_ID, b: memberId, delta: GANG_POLITICS_RULES.leanedOn, what: 'leaned-on', by: PLAYER_ID }],
    ),
  };
}

/** The boss the player could move against, or null if they aren't in a gang with someone else in charge. */
export function bossToTopple(world: WorldState): { gang: GangState; bossId: string } | null {
  const gang = gangOf(world, PLAYER_ID);
  const bossId = gang?.leaderId;
  return gang && bossId && bossId !== PLAYER_ID && gang.memberIds.includes(bossId) && world.people[bossId] ? { gang, bossId } : null;
}

/** Where a gang's coups happen: the town it's based in. */
export const coupTown = (world: WorldState, gang: GangState): string | null => (gang.homeId ? townOfBuilding(gang.homeId) : (world.people[gang.leaderId ?? gang.memberIds[0]]?.townId ?? null));

/** Who'd stand with the player and with the boss, as things are. */
export function playersCoup(world: WorldState): { backers: string[]; loyal: string[] } {
  const coup = bossToTopple(world);
  return coup ? coupSides(sceneOf(world, coup.gang), PLAYER_ID) : { backers: [], loyal: [] };
}

/** The creatures the player has to beat: the boss's best, then those of the loyal members the player's backers don't keep busy. */
export function coupFoes(world: WorldState): Defender[] {
  const coup = bossToTopple(world);
  if (!coup) return [];
  const { backers, loyal } = playersCoup(world);
  const fighters = [coup.bossId, ...byStrength(sceneOf(world, coup.gang), loyal).slice(0, Math.max(0, loyal.length - backers.length))];
  return fighters.map((id) => defenderAgainst(world, id, null)).filter((d): d is Defender => d !== null).slice(0, GANG_POLITICS_RULES.coupMostFoes);
}

/** After the player's coup: the winner runs the gang and the loser is out. `after` is the foes' creatures as the battle left them. */
export function endCoup(world: WorldState, won: boolean, foes: readonly Defender[] = [], after: readonly Creature[] = []): { world: WorldState; event: GangCoupEvent } {
  const coup = bossToTopple(world);
  if (!coup) throw new Error('The player has no boss to topple');
  const { bossId } = coup;
  const { backers, loyal } = playersCoup(world);
  let next = foes.reduce((w, foe, i) => (after[i] ? afterDefence(w, foe, after[i], false, 0) : w), world);
  const loser = won ? bossId : PLAYER_ID;
  const out = throwOut(coup.gang, next.people[loser], loser);
  const role = Object.values(next.markets).some((m) => m.ownerId === loser) ? ('shop-owner' as const) : out.person.role;
  const { campaign: _over, ...gang } = out.gang;
  next = withGang({ ...next, people: { ...next.people, [loser]: { ...out.person, role } } }, won ? { ...gang, leaderId: PLAYER_ID, leaderMood: 0 } : gang);
  const R = GANG_POLITICS_RULES;
  next = feel({ ...next, people: { ...next.people, [PLAYER_ID]: addNotoriety(next.people[PLAYER_ID], R.coupNotoriety) } }, [
    { a: PLAYER_ID, b: bossId, delta: R.toppled, what: 'toppled', by: PLAYER_ID },
    ...(won ? backers.map((id) => ({ a: PLAYER_ID, b: id, delta: R.backedWinner, what: 'backed' as const, by: id })) : []),
    ...loyal.map((id) => ({ a: PLAYER_ID, b: id, delta: R.opposed, what: 'opposed' as const, by: PLAYER_ID })),
  ]);
  const event: GangCoupEvent = { type: 'gang-coup', day: world.day, marketId: null, ownerId: PLAYER_ID, bossId, gangId: gang.id, gangName: gang.name, won, robbed: out.robbed };
  return { world: record(next, [event]), event };
}
