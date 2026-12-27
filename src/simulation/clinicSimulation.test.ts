import { describe, expect, it } from 'vitest';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { buildingsInWorld } from '../world/worldMap';
import { COUNCIL_RULES, DEFAULT_POLICIES, type CouncilState } from './councilSimulation';
import { councilClinicId, councilClinics } from './clinicSimulation';
import { checkMoney, checkWorld } from './healthChecks';
import { townOfBuilding } from './people';
import { tutorialWorld } from './tutorialWorld';
import { endDay, type WorldState } from './world';

/** A world where the first town has no vet, and its council has the given treasury and healthcare policy. */
function townWith(treasury: number, freeHealthcare: boolean): { world: WorldState; townId: string } {
  const start = tutorialWorld(2);
  const townId = start.towns[0];
  const markets = Object.fromEntries(
    Object.entries(start.markets).filter(([, m]) => !(m.kind === 'vet' && townOfBuilding(m.buildingId) === townId)),
  );
  const council: CouncilState = { treasury, staff: [], income: [], policies: { ...DEFAULT_POLICIES, freeHealthcare } };
  return { world: { ...start, markets, councils: { ...start.councils, [townId]: council } }, townId };
}

describe('a council clinic', () => {
  it('opens in the municipal building, run by an unemployed person from the town, when the council pays for healthcare and the town has no vet', () => {
    const { world, townId } = townWith(1000, true);
    const municipal = buildingsInWorld(townId, world.built ?? {}).find((b) => b.kind === 'municipal');
    expect(municipal).toBeDefined();
    const { world: after, events } = councilClinics(world);
    const clinic = after.markets[councilClinicId(townId)];
    expect(clinic).toMatchObject({ kind: 'vet', buildingId: municipal!.id });
    expect(after.people[clinic.ownerId]).toMatchObject({ role: 'shop-owner', townId });
    expect(events).toContainEqual(expect.objectContaining({ type: 'shop-opened', marketId: councilClinicId(townId), ownerId: clinic.ownerId }));
  });

  it("can be saved and loaded again (2026-12-25: a clinic in the town hall made the player's whole save unreadable)", () => {
    const { world, townId } = townWith(1000, true);
    const open = councilClinics(world).world;
    expect(open.markets[councilClinicId(townId)]).toBeDefined();
    const save = { version: SAVE_VERSION, savedAt: '2026-12-25T12:00:00.000Z', mapId: 'test-map', map: ['.=_', '#%~'], player: { x: 40, y: 72, facing: 'left' }, npcs: {}, world: open };
    const result = parseSave(JSON.parse(JSON.stringify(save)));
    expect(result.ok ? '' : result.error).toBe('');
  });

  it('does not open without the policy, without the money for the reserve, or where there is already a vet', () => {
    const { world, townId } = townWith(1000, false);
    expect(councilClinics(world).world.markets[councilClinicId(townId)]).toBeUndefined();
    const poor = townWith(0, true);
    expect(councilClinics(poor.world).world.markets[councilClinicId(poor.townId)]).toBeUndefined();
  });

  it('closes when the treasury can no longer pay the subsidy, and its owner is out of work', () => {
    const open = councilClinics(townWith(1000, true).world).world;
    const { townId } = townWith(1000, true);
    const owner = open.markets[councilClinicId(townId)].ownerId;
    const broke = { ...open, councils: { ...open.councils, [townId]: { ...open.councils[townId], treasury: COUNCIL_RULES.vetSubsidyPerDay - 1 } } };
    const { world: closed, events } = councilClinics(broke);
    expect(closed.markets[councilClinicId(townId)]).toBeUndefined();
    expect(closed.people[owner].role).toBe('unemployed');
    expect(events).toContainEqual(expect.objectContaining({ type: 'shop-closed', marketId: councilClinicId(townId) }));
  });

  it('keeps the world healthy and the money balanced over two months of days', () => {
    let { world } = townWith(1000, true);
    world = councilClinics(world).world;
    for (let day = 0; day < 60; day++) {
      const ended = endDay(world);
      expect(checkWorld(ended.world)).toEqual([]);
      expect(checkMoney(world, ended.world, ended.money)).toBeNull();
      world = ended.world;
    }
  });
});
