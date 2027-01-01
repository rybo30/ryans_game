/**
 * A council clinic (the user's decision, 2026-12-06: option 1). While a
 * council's policy is free healthcare and its town has no vet, the municipal
 * building becomes a vet, run by a person from the town (the owner) whom the
 * council hires. The council pays the vet its subsidy each day
 * (vetSubsidyPerDay, paid in endDay), so patients pay nothing.
 *
 * The clinic opens when the treasury holds its reserve (so it doesn't open
 * and shut from one day to the next) and closes when the policy is switched
 * off or the treasury can't cover the subsidy. Then its owner and staff go
 * back to being unemployed.
 */

import type { PersonState, Role } from './people';
import { isPlayer, townOfBuilding } from './people';
import { buildingsInWorld } from '../world/worldMap';
import { COUNCIL_RULES, createCouncil, policiesOf } from './councilSimulation';
import { reserveTarget } from './platforms';
import { MAX_PARTY_SIZE } from '../player/playerState';
import { takenHome } from './stolenGuards';
import { createVet } from './vetSimulation';
import type { FoodMarketState } from './foodMarketSimulation';
import type { WorldEvent, WorldState } from './world';

// (The CLINIC_RULES settings are in config/economy.ts.)
import { CLINIC_RULES } from '../config/economy';
export { CLINIC_RULES };

/** A council clinic's market id, in its town. */
export function councilClinicId(townId: string): string {
  return `${townId}-vet-council`;
}

/** Makes or closes each town's council clinic for the day, from the world at dawn. */
export function councilClinics(world: WorldState): { world: WorldState; events: WorldEvent[] } {
  const people: Record<string, PersonState> = { ...world.people };
  const markets: Record<string, FoodMarketState> = { ...world.markets };
  const councils = { ...world.councils };
  // Debt the councils couldn't cover when a clinic closed in the red: written off as bankruptcy.
  let forgiven = 0;
  const gangs = { ...world.gangs };
  const officers = { ...world.officers };
  const events: WorldEvent[] = [];
  const day = world.day;

  for (const town of [...world.towns].sort()) {
    const council = world.councils[town];
    const policy = policiesOf(council).freeHealthcare;
    const treasury = council?.treasury ?? 0;
    const clinicId = councilClinicId(town);
    const clinic = markets[clinicId];

    if (clinic) {
      if (policy && treasury >= COUNCIL_RULES.vetSubsidyPerDay) continue;
      // Close: its owner and staff are out of work, unless they have a job or a business elsewhere.
      const affected = [clinic.ownerId, ...clinic.workers.map((w) => w.personId)];
      delete markets[clinicId];
      // (A guard of the player's goes home.)
      if (clinic.guard && isPlayer(clinic.ownerId)) people[clinic.ownerId] = takenHome(people[clinic.ownerId], clinic.guard, MAX_PARTY_SIZE);
      // Its till goes back to the council.
      if (clinic.cash > 0) councils[town] = { ...(council ?? createCouncil()), treasury: treasury + clinic.cash };
      // In the red: the council covers what it can; the rest is written off as bankruptcy (it never goes into debt).
      if (clinic.cash < 0) {
        const current = councils[town] ?? council ?? createCouncil();
        const debt = -clinic.cash;
        const covered = Math.min(current.treasury, debt);
        councils[town] = { ...current, treasury: current.treasury - covered };
        forgiven += debt - covered;
      }
      // Gangs and police let go of it, as they do of any shop that closes.
      for (const gangId of Object.keys(gangs)) {
        const { [clinicId]: _dropped, ...rackets } = gangs[gangId].rackets;
        gangs[gangId] = { ...gangs[gangId], rackets };
      }
      for (const officerId of Object.keys(officers)) {
        const { [clinicId]: _dropped, ...beats } = officers[officerId].beats;
        officers[officerId] = { ...officers[officerId], beats };
      }
      for (const id of affected) {
        const person = people[id];
        if (!person || isPlayer(id) || (person.role !== 'shop-owner' && person.role !== 'worker')) continue;
        const employed = Object.values(markets).some((m) => m.ownerId === id || m.workers.some((w) => w.personId === id));
        const staffed = Object.values(world.councils).some((c) => c.staff.some((w) => w.personId === id));
        if (!employed && !staffed) people[id] = { ...person, role: 'unemployed' };
      }
      events.push({ type: 'shop-closed', day, marketId: clinicId, ownerId: clinic.ownerId, debt: Math.max(0, -clinic.cash), buildingId: clinic.buildingId });
      continue;
    }

    if (!policy || treasury < reserveTarget(council ?? { treasury, staff: [], income: [] })) continue;
    const hasVet = Object.values(markets).some((m) => m.kind === 'vet' && townOfBuilding(m.buildingId) === town);
    if (hasVet) continue;
    const building = buildingsInWorld(town, world.built ?? {}).find((b) => b.kind === 'municipal');
    if (!building) continue;
    // The owner: the first unemployed person in town who owns nothing (sorted by id, so the same world always gives the same clinic).
    const ownerId = Object.keys(people)
      .sort()
      .find(
        (id) =>
          !isPlayer(id) &&
          people[id].townId === town &&
          people[id].role === 'unemployed' &&
          !Object.values(markets).some((m) => m.ownerId === id),
      );
    if (!ownerId) continue;
    markets[clinicId] = { ...createVet(clinicId, ownerId, CLINIC_RULES.basePrice, building.id), cash: CLINIC_RULES.openingCash };
    councils[town] = { ...(council ?? createCouncil()), treasury: treasury - CLINIC_RULES.openingCash };
    people[ownerId] = { ...people[ownerId], role: 'shop-owner' as Role };
    events.push({ type: 'shop-opened', day, marketId: clinicId, ownerId, cost: 0, formerRole: 'unemployed' });
  }

  return { world: { ...world, people, markets, councils, gangs, officers, debtsForgiven: (world.debtsForgiven ?? 0) + forgiven }, events };
}
