/**
 * How many police a town has (Phase F, step 5; the user's design, 2026-12-06):
 * officers scale with its population. A town that is short takes on one
 * officer a day, from its jobless and working people (each with a small
 * chance, so it's a choice someone makes, not an assignment). A town with too
 * many lets one go a day. Officers are paid a small salary by the council,
 * which rises with rank. Officers who take bribes are promoted.
 */

import { SeededRandom } from './random';
import { isPlayer, type PersonState } from './people';
import { POLICE_PAY } from '../config/economy';
import type { OfficerState } from './policeSimulation';
import { createCouncil, type CouncilState } from './councilSimulation';
import type { WorldEvent, WorldState } from './world';

export const STAFFING_RULES = {
  /** One officer for every this many residents (at least one in a town with anyone in it). */
  residentsPerOfficer: 20,
  /** Each day, a jobless or working person in a short town takes the job with this chance (in percent). */
  joinPercent: 3,
  /** An officer's salary a day at rank 0, paid by the council. */
  salary: POLICE_PAY.officerSalaryPerDay,
  /** Extra salary a day for each rank above 0. */
  rankRaise: 4,
  /** The highest rank an officer can reach. */
  maxRank: 2,
  /** Bribes taken to reach rank 1; each rank after needs this many more (so 5, then 15 in total for rank 2). */
  bribesPerRank: 5,
} as const;

/** How many officers a town of this many people should have. */
export function officersWanted(residents: number): number {
  return residents === 0 ? 0 : Math.max(1, Math.floor(residents / STAFFING_RULES.residentsPerOfficer));
}

/** An officer's salary a day at a rank. */
export function salaryAt(rank: number): number {
  return STAFFING_RULES.salary + STAFFING_RULES.rankRaise * rank;
}

/** The bribes an officer has to have taken in total to reach a rank. */
export function bribesForRank(rank: number): number {
  return (STAFFING_RULES.bribesPerRank * rank * (rank + 1)) / 2;
}

/** Whether a person may take the officer's job: jobless or working, free, and not in the cells. The player isn't asked. */
export function mayJoinForce(id: string, person: PersonState): boolean {
  return (person.role === 'unemployed' || person.role === 'worker') && !isPlayer(id) && person.jailedUntil === null;
}

/** The seeded roll for a town on a day, so the same world always staffs the same way. */
export function staffingRoll(rngSeed: number, day: number, townId: string): () => number {
  let h = Math.imul(rngSeed ^ Math.imul(day, 0x85ebca6b), 0x9e3779b1) >>> 0;
  for (const ch of townId) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const random = new SeededRandom(h);
  return () => random.next();
}

/** The council's pay to its town's officers today: as many salaries as its treasury can cover, in order of id. */
export function payOfficers(
  council: CouncilState,
  officers: readonly { id: string; rank: number }[],
): { council: CouncilState; payments: { personId: string; amount: number }[] } {
  let treasury = council.treasury;
  const payments: { personId: string; amount: number }[] = [];
  for (const officer of officers) {
    const amount = salaryAt(officer.rank);
    if (treasury < amount) break;
    treasury -= amount;
    payments.push({ personId: officer.id, amount });
  }
  return { council: { ...council, treasury }, payments };
}

/**
 * Takes on and lets go officers to match each town's population, and pays
 * the council's officers. Runs at dawn, before the day's business.
 */
export function staffPolice(world: WorldState): { world: WorldState; events: WorldEvent[] } {
  const day = world.day;
  const people = { ...world.people };
  let officers: Record<string, OfficerState> = { ...world.officers };
  const markets = { ...world.markets };
  const councils = { ...world.councils };
  const events: WorldEvent[] = [];

  // Everyone, grouped by town once (ids sorted, so the day is the same every time).
  const residentsByTown = new Map<string, string[]>();
  for (const id of Object.keys(people).sort()) {
    const list = residentsByTown.get(people[id].townId);
    if (list) list.push(id);
    else residentsByTown.set(people[id].townId, [id]);
  }

  for (const town of [...world.towns].sort()) {
    const townIds = residentsByTown.get(town) ?? [];
    const townOfficers = () => townIds.filter((id) => people[id].role === 'officer' && officers[id]);
    const wanted = officersWanted(townIds.length);
    const roll = staffingRoll(world.rngSeed, day, town);

    if (townOfficers().length < wanted) {
      const joiner = townIds
        .filter((id) => mayJoinForce(id, people[id]))
        .find(() => roll() * 100 < STAFFING_RULES.joinPercent);
      if (joiner) {
        people[joiner] = { ...people[joiner], role: 'officer' };
        for (const id of Object.keys(markets)) {
          if (markets[id].workers.some((w) => w.personId === joiner)) markets[id] = { ...markets[id], workers: markets[id].workers.filter((w) => w.personId !== joiner) };
        }
        const council = councils[town];
        if (council?.staff.some((w) => w.personId === joiner)) councils[town] = { ...council, staff: council.staff.filter((w) => w.personId !== joiner) };
        officers = { ...officers, [joiner]: { id: joiner, beats: {}, rank: 0, bribesTaken: 0 } };
        events.push({ type: 'police-change', day, marketId: null, ownerId: joiner, townId: town, change: 'joined', rank: 0 });
      }
    } else if (townOfficers().length > wanted) {
      // The council lets go of the newest officer (the lowest id, as a tiebreak), starting with those at rank 0.
      const list = townOfficers();
      const leaving = list.find((id) => (officers[id].rank ?? 0) === 0) ?? list[0];
      const rank = officers[leaving].rank ?? 0;
      people[leaving] = { ...people[leaving], role: 'unemployed' };
      const { [leaving]: _gone, ...rest } = officers;
      officers = rest;
      events.push({ type: 'police-change', day, marketId: null, ownerId: leaving, townId: town, change: 'left', rank });
    }

    const paid = payOfficers(councils[town] ?? createCouncil(), townOfficers().map((id) => ({ id, rank: officers[id].rank ?? 0 })));
    councils[town] = paid.council;
    for (const p of paid.payments) people[p.personId] = { ...people[p.personId], bank: people[p.personId].bank + p.amount };
    if (paid.payments.length > 0) events.push({ type: 'police-pay', day, marketId: null, ownerId: null, townId: town, payments: paid.payments });
  }

  return { world: { ...world, people, markets, councils, officers }, events };
}

/**
 * Officers who took bribes today count them, and are promoted once they have
 * taken enough in total (see bribesForRank). Runs at the end of the day, on
 * the day's police visits.
 */
export function promoteOfficers(
  officers: Readonly<Record<string, OfficerState>>,
  people: Readonly<Record<string, PersonState>>,
  events: readonly WorldEvent[],
  day: number,
): { officers: Record<string, OfficerState>; events: WorldEvent[] } {
  const out: Record<string, OfficerState> = { ...officers };
  const news: WorldEvent[] = [];
  for (const e of events) {
    if (e.type !== 'police-visit' || !out[e.officerId]) continue;
    if (e.bribe > 0 && (e.lookedAway || e.gangReaction === 'bribe-accepted')) {
      out[e.officerId] = { ...out[e.officerId], bribesTaken: (out[e.officerId].bribesTaken ?? 0) + 1 };
    }
  }
  for (const id of Object.keys(out).sort()) {
    const officer = out[id];
    const before = officer.rank ?? 0;
    let rank = before;
    while (rank < STAFFING_RULES.maxRank && (officer.bribesTaken ?? 0) >= bribesForRank(rank + 1)) rank++;
    if (rank === before) continue;
    out[id] = { ...officer, rank };
    news.push({ type: 'police-change', day, marketId: null, ownerId: id, townId: people[id]?.townId ?? '', change: 'promoted', rank });
  }
  return { officers: out, events: news };
}

