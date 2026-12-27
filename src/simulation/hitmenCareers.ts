/**
 * What becomes of assassins who've made their money (the user, 2026-12-27:
 * "good enough to start their own gang or go straight eventually"). Nobody
 * will hire them, ever, but they have savings. The ruthless take a couple of
 * friends and start a gang of their own, in the nearest town with businesses
 * nobody's squeezing. The rest leave, and live off a business if they have
 * one or can buy one. No Phaser code here.
 */

import { ASSASSIN_RULES, CAREER_RULES } from '../config/economy';
import { countyOf } from '../world/worldMap';
import { contractsIn } from './assassins';
import { savingsOf } from './bankSimulation';
import { formGang, isFront, newGangName } from './careerSimulation';
import { politicsRoll } from './gangElections';
import type { GangState } from './gangSimulation';
import { isJailed } from './justiceSimulation';
import { homeWithRoom, nearestTowns } from './migrationSimulation';
import { isPlayer, townOfBuilding } from './people';
import type { WorldEvent, WorldState } from './world';

/** Somewhere to start a gang: the nearest town in the county with a bed going, and at least one business for each founder that nobody squeezes. */
function patchFor(world: WorldState, townId: string): { townId: string; homeId: string } | null {
  const claimed = new Set(Object.values(world.gangs).flatMap((g) => Object.keys(g.rackets)));
  const free = Object.values(world.markets).filter((m) => !m.wrecked && !isPlayer(m.ownerId) && !claimed.has(m.id) && !isFront(m, world.gangs));
  for (const town of [townId, ...nearestTowns(townId, world.towns)]) {
    if (countyOf(town) !== countyOf(townId)) continue;
    const homeId = homeWithRoom(town, world.people, world.built ?? {});
    if (homeId && free.filter((m) => townOfBuilding(m.buildingId) === town).length >= CAREER_RULES.foundersNeeded) return { townId: town, homeId };
  }
  return null;
}

const without = (gang: GangState, ids: readonly string[]): GangState => ({
  ...gang,
  memberIds: gang.memberIds.filter((id) => !ids.includes(id)),
  lastProvided: Object.fromEntries(Object.entries(gang.lastProvided).filter(([id]) => !ids.includes(id))),
});

/** The night's part of it: assassins with money put by who've had enough of working for somebody else. */
export function assassinsMoveOn(ended: WorldState): { world: WorldState; events: WorldEvent[] } {
  let world = ended;
  const events: WorldEvent[] = [];
  const day = ended.day - 1;
  for (const id of Object.keys(ended.people).sort()) {
    const person = world.people[id];
    const gang = person.hits ? Object.values(world.gangs).find((g) => g.memberIds.includes(id)) : undefined;
    const onAJob = (who: string) => contractsIn(world).some((c) => c.assassinId === who || c.targetId === who || c.hirerId === who);
    if (!gang || isPlayer(id) || gang.leaderId === id || gang.memberIds.length < 2 || isJailed(person) || onAJob(id) || savingsOf(world, id) < ASSASSIN_RULES.movesOnWith) continue;
    const roll = politicsRoll(id, day, 'moves-on');
    if (roll() * 100 >= ASSASSIN_RULES.movesOnPercent) continue;
    const owns = (who: string) => Object.values(world.markets).some((m) => m.ownerId === who);

    if (person.traits.ruthlessness < ASSASSIN_RULES.ownGangRuthlessness) {
      const sleptThere = gang.homeId !== null && person.homeId === gang.homeId;
      world = {
        ...world,
        people: { ...world.people, [id]: { ...person, role: owns(id) ? 'shop-owner' : 'unemployed', ...(sleptThere ? { homeId: null, homeless: true } : {}) } },
        gangs: { ...world.gangs, [gang.id]: without(gang, [id]) },
      };
      events.push({ type: 'left-gang', day, marketId: null, ownerId: id, gangId: gang.id, gangName: gang.name, retired: true });
      continue;
    }

    const friends = gang.memberIds.filter((f) => f !== id && f !== gang.leaderId && !isPlayer(f) && !owns(f) && !onAJob(f) && !isJailed(world.people[f])).sort().slice(0, CAREER_RULES.foundersNeeded - 1);
    const patch = patchFor(world, person.townId);
    if (!patch || friends.length < CAREER_RULES.foundersNeeded - 1 || gang.memberIds.length - friends.length - 1 < ASSASSIN_RULES.leavesBehind) continue;
    const founders = [id, ...friends];
    const moved = founders.map((f) => ({ id: f, person: { ...world.people[f], ...patch, homeless: false } }));
    const started = { ...formGang(newGangName(Object.values(world.gangs).map((g) => g.name), roll), moved, day), homeId: patch.homeId, leaderId: id };
    if (world.gangs[started.id]) continue;
    world = {
      ...world,
      people: { ...world.people, ...Object.fromEntries(moved.map((m) => [m.id, m.person])) },
      gangs: { ...world.gangs, [gang.id]: without(gang, founders), [started.id]: started },
    };
    events.push({ type: 'gang-formed', day, marketId: null, ownerId: id, gangId: started.id, gangName: started.name, memberIds: founders });
  }
  return { world, events };
}
