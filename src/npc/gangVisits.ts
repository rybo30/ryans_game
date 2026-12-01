/**
 * Gang visits, staged on the street: turns what the simulation will decide
 * today (worked out ahead, since the simulation is deterministic) into a
 * little scene at each shop the gangs visit. Who comes, who says what, in
 * what order, and what happens. Watching changes nothing; the news reports
 * the same events when the day ends. No Phaser code here.
 */

import { isJailed } from '../simulation/justiceSimulation';
import { knownAs } from '../simulation/people';
import type {
  InvestigationEvent,
  PoliceVisitEvent,
  ProtectionEvent,
  WorldEvent,
  WorldState,
} from '../simulation/world';

/** One thing someone says during a visit. */
export interface VisitLine {
  speakerId: string;
  text: string;
  /** Something that happens as the line is said. */
  effect?: 'robbed' | 'wrecked';
}

/** One staged visit to a shop. */
export interface VisitScript {
  marketId: string;
  /** The shop's building, whose door everyone gathers at. */
  buildingId: string;
  /** When it starts, as a fraction of the day. */
  startsAt: number;
  gangName: string;
  /** The gang members who come, the one who does the talking first. */
  gangIds: string[];
  ownerId: string;
  /** The officer involved, if any. */
  officerId: string | null;
  lines: VisitLine[];
  /** A gang member the officer takes away at the end, if anyone. */
  arrestedId: string | null;
}

/** When the first visit of the day starts, and how far apart they are. */
export const VISIT_TIMING = { firstAt: 0.25, spacing: 0.06, lastAt: 0.6, membersWhoCome: 2 } as const;

const firstName = (world: WorldState, id: string) => knownAs(world.people[id]);

/**
 * Today's visits, from the world at the start of the day and the events
 * the day will produce. A shop gets a visit when a gang comes to collect
 * (whether or not the officer turns them away).
 */
export function planVisits(world: WorldState, todaysEvents: readonly WorldEvent[]): VisitScript[] {
  const marketIds = [
    ...new Set(
      todaysEvents
        .filter((e) => e.type === 'protection' || e.type === 'police-visit')
        .map((e) => e.marketId as string),
    ),
  ].sort();

  return marketIds.flatMap((marketId, index) => {
    const market = world.markets[marketId];
    const here = todaysEvents.filter((e) => e.marketId === marketId);
    const protection = here.find((e): e is ProtectionEvent => e.type === 'protection');
    const policeVisit = here.find((e): e is PoliceVisitEvent => e.type === 'police-visit');
    const investigation = here.find((e): e is InvestigationEvent => e.type === 'investigation');
    const gangId = protection?.gangId ?? policeVisit?.gangId;
    const gang = gangId ? world.gangs[gangId] : undefined;
    if (!market || !gang) return [];

    // The members the simulation sent (or, for older news, the first who were free).
    const free = gang.memberIds.filter((id) => world.people[id] && !isJailed(world.people[id]));
    const sent = (protection ?? policeVisit)?.collectorIds?.filter((id) => world.people[id]) ?? [];
    const gangIds = sent.length > 0 ? [...sent] : free.slice(0, VISIT_TIMING.membersWhoCome);
    const arrestedId = investigation?.arrestedId ?? null;
    if (arrestedId && !gangIds.includes(arrestedId)) gangIds.push(arrestedId);
    if (gangIds.length === 0) return [];
    const boss = gangIds[0];
    const owner = market.ownerId;
    const officerId = policeVisit?.officerId ?? investigation?.officerId ?? null;
    const demand = protection?.demand ?? gang.rackets[marketId]?.demand ?? 0;

    const lines: VisitLine[] = [{ speakerId: boss, text: `Collection day. ${demand} coins.` }];
    if (policeVisit && officerId) {
      if (policeVisit.lookedAway) {
        lines.push({ speakerId: owner, text: `I paid ${policeVisit.officerName} to keep you out!` });
        lines.push({ speakerId: officerId, text: "Didn't see a thing." });
      } else {
        lines.push({ speakerId: officerId, text: "This shop's under my protection. Move along." });
        if (policeVisit.gangReaction === 'bribe-refused') {
          lines.push({ speakerId: boss, text: `${policeVisit.bribe} coins says you didn't see us.` });
          lines.push({ speakerId: officerId, text: 'Get out of here before I change my mind.' });
        } else if (policeVisit.gangReaction === 'bribe-accepted') {
          lines.push({ speakerId: boss, text: `${policeVisit.bribe} coins says you didn't see us.` });
          lines.push({ speakerId: officerId, text: "...I'll see what I can do. Next time." });
        } else {
          lines.push({ speakerId: boss, text: 'Alright, alright. We were just leaving.' });
        }
      }
    }
    if (protection) {
      if (protection.paid) {
        lines.push({ speakerId: owner, text: 'Here. Now leave me be.' });
        lines.push({
          speakerId: boss,
          text: protection.response === 'raise' ? `Next time it's ${protection.nextDemand}.` : 'Pleasure doing business.',
        });
      } else {
        lines.push({ speakerId: owner, text: protection.punishment === 'wrecked' ? 'Not a penny. Get out of my shop!' : 'Not a penny.' });
        if (protection.punishment === 'wrecked') {
          lines.push({ speakerId: boss, text: 'Wrong answer. Smash the place up.', effect: 'wrecked' });
        } else if (protection.punishment) {
          lines.push({ speakerId: boss, text: 'Wrong answer. Clear the shelves.', effect: 'robbed' });
        } else if (protection.response === 'lower') {
          lines.push({ speakerId: boss, text: `Fine. ${protection.nextDemand} next time, then.` });
        } else {
          lines.push({ speakerId: boss, text: "We'll be back." });
        }
      }
    }
    if (investigation && officerId) {
      if (arrestedId) lines.push({ speakerId: officerId, text: `${firstName(world, arrestedId)}, you're coming with me.` });
      else if (investigation.paidToLookAway) lines.push({ speakerId: officerId, text: 'Nothing to see here. Move along.' });
      else lines.push({ speakerId: officerId, text: 'Did anyone see anything? No? Thought not.' });
    }

    return [
      {
        marketId,
        buildingId: market.buildingId,
        startsAt: Math.min(VISIT_TIMING.lastAt, VISIT_TIMING.firstAt + index * VISIT_TIMING.spacing),
        gangName: gang.name,
        gangIds,
        ownerId: owner,
        officerId,
        lines,
        arrestedId,
      },
    ];
  });
}
