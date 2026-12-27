/**
 * What the police know (the user, 2026-12-29): only what one of them was
 * there to see. A gang's robbery or wrecking that no officer saw is never
 * looked into. In towns nobody is watching, whether an officer was close
 * by comes down to how many the town has, how big it is, and whose beat
 * the place is on. Where the player is about, an officer who can be seen
 * near the door counts as there (`WorldState.seenToday`). No Phaser code.
 */

import { WITNESS_RULES } from '../config/economy';
import type { PersonState } from './people';
import type { OfficerState } from './policeSimulation';
import { pickNumber } from './townStories';

export { WITNESS_RULES };

/** The chance, from 0 to 1, that an officer in a town with this many businesses is near one of them when something happens there. */
export function chanceNear(businesses: number, beat: { onIt: boolean; size: number }): number {
  const passing = Math.min(WITNESS_RULES.mostPassingPercent, (100 * WITNESS_RULES.placesInSight) / Math.max(1, businesses));
  const walking = beat.onIt ? Math.min(WITNESS_RULES.onBeatPercent, (WITNESS_RULES.onBeatPercent * WITNESS_RULES.placesInSight) / Math.max(1, beat.size)) : 0;
  return 1 - (1 - passing / 100) * (1 - walking / 100);
}

interface Force {
  people: Readonly<Record<string, PersonState>>;
  officers: Readonly<Record<string, OfficerState>>;
}

/** The officer who sees something happen at a business today, or null if none is near. (The same answer all day.) */
export function witnessTo(force: Force, at: { marketId: string; townId: string; businesses: number }, day: number, seenToday: Readonly<Record<string, string>> = {}): string | null {
  const here = Object.keys(force.officers).filter((id) => force.people[id]?.townId === at.townId).sort();
  const watching = seenToday[at.marketId];
  if (watching && here.includes(watching)) return watching;
  return (
    here.find((id) => {
      const beats = force.officers[id].beats;
      const chance = chanceNear(at.businesses, { onIt: beats[at.marketId] !== undefined, size: Object.keys(beats).length });
      return (pickNumber('witness', day, at.marketId, id) % 10_000) / 10_000 < chance;
    }) ?? null
  );
}
