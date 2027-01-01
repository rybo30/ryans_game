import { beforeAll, describe, expect, it } from 'vitest';
import { hintsIn } from './gossip';
import { confrontMenu, hitMenu, hitPriceMenu, readHitChoice, strippedLines, takenLines, workMenu } from './hitmanLines';
import { approachChoices, readPlayerTalkChoice } from './playerTalk';
import type { Creature } from '../creatures/creature';
import { ambushed, ASSASSIN_RULES, callOff, canBeTarget, carryOut, caughtInTheAct, contractsIn, feeFor, hire, hireRefusal, hitTeam, keptCreatures, killed, peopleWorthKilling, runContracts, sawOff, stripPlayer, worthOf, type Contract } from '../simulation/assassins';
import { declareWar, runWars } from '../simulation/gangWars';
import { savingsOf } from '../simulation/bankSimulation';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { afterPlayer, answerAvenger, avengersIn, runAvengers } from '../simulation/avengers';
import { avengerMenu } from './avengerLines';
import { assassinsMoveOn } from '../simulation/hitmenCareers';
import { jobsGoing, playersJob, takeOn, targetsTeam, warnTarget } from '../simulation/playerHits';
import { rentLevels, roofRent } from '../simulation/propertySimulation';
import { ownUp } from '../simulation/playerPolice';
import { withPlayer } from '../simulation/playerActions';
import { scoreBetween } from '../simulation/relationships';
import { createWorldState, describeWorldEvent, endDay, type WorldState } from '../simulation/world';
import { parseSave, SAVE_VERSION } from '../save/saveData';
import { WORLD_MAP, WORLD_MAP_ID } from '../world/worldMap';

const beast = (level: number, speciesId = 'pterohawk'): Creature => ({ speciesId, level, attack: level, health: level });
const give = (world: WorldState, id: string, creatures: Creature[], bank?: number): WorldState => ({ ...world, people: { ...world.people, [id]: { ...world.people[id], creatures, ...(bank === undefined ? {} : { bank }) } } });
/** Money that isn't there before the test puts it there doesn't count: what matters is that a step moves it and never makes it. */
const same = (after: WorldState, before: WorldState) => expect(totalMoney(after)).toBe(totalMoney(before));
const rolls = (...values: number[]) => { let i = 0; return () => values[Math.min(i++, values.length - 1)]; };

let base: WorldState;
let gangId: string;
let memberId: string;
let ownerId: string;
let known: Set<string>;
beforeAll(() => {
  base = withPlayer(createWorldState(7));
  base = { ...base, day: 60, officers: {} };
  const gang = Object.values(base.gangs).filter((g) => g.memberIds.length >= 3).sort((a, b) => a.id.localeCompare(b.id))[0];
  gangId = gang.id;
  memberId = gang.memberIds.find((id) => id !== gang.leaderId && id !== PLAYER_ID && canBeTarget(base, id))!;
  const m = Object.values(base.markets).filter((x) => x.kind !== 'bank' && canBeTarget(base, x.ownerId) && !gang.memberIds.includes(x.ownerId)).sort((a, b) => a.id.localeCompare(b.id))[0];
  ownerId = m.ownerId;
  base = give(give(base, memberId, [beast(30)]), PLAYER_ID, [beast(12, 'dragon'), beast(9), beast(50, 'abyssaur')], 20_000);
  known = new Set(checkWorld(base));
});
const healthy = (world: WorldState) => expect(checkWorld(world).filter((p) => !known.has(p))).toEqual([]);
const paid = () => hire(base, gangId, PLAYER_ID, ownerId);
const onPlayer = (): Contract => ({ hirerId: ownerId, targetId: PLAYER_ID, gangId, assassinId: memberId, fee: 0, why: 'paid', dueDay: 60, waited: 0 });

describe('paying for it', () => {
  it('costs 60 days’ rent whoever it is, half to the assassin and half to the gang, and is due tomorrow', () => {
    const fee = feeFor(base, ownerId);
    const rents = rentLevels(base.towns, base.people, base.markets, base.gangs);
    expect(fee).toBe(roofRent(rents.get(base.people[ownerId].townId)) * 60);
    expect(feeFor(give(base, ownerId, [], 90_000), ownerId)).toBe(fee);
    const world = paid();
    same(world, base);
    expect(savingsOf(world, PLAYER_ID)).toBe(savingsOf(base, PLAYER_ID) - fee);
    expect(world.gangs[gangId].bank).toBe(base.gangs[gangId].bank + fee / 2);
    expect(world.people[memberId].bank).toBe(base.people[memberId].bank + fee / 2);
    const off = callOff(world, contractsIn(world)[0]).world;
    expect(savingsOf(off, PLAYER_ID)).toBe(savingsOf(base, PLAYER_ID));
    same(off, base);
    expect(contractsIn(world)).toMatchObject([{ hirerId: PLAYER_ID, targetId: ownerId, assassinId: memberId, dueDay: 61 }]);
  });

  it('is refused for the story’s people, the gang’s own, a second job at once, and the broke', () => {
    const gang = base.gangs[gangId];
    expect(hireRefusal(base, gang, PLAYER_ID, 'marta')).toBe('not-them');
    expect(hireRefusal(base, gang, PLAYER_ID, gang.leaderId ?? memberId)).toBe('one-of-ours');
    const other = Object.keys(base.people).find((id) => canBeTarget(base, id) && id !== ownerId && !gang.memberIds.includes(id))!;
    expect(hireRefusal(paid(), gang, PLAYER_ID, other)).toBe('busy');
    expect(hireRefusal(give(base, PLAYER_ID, [], 3), gang, PLAYER_ID, ownerId)).toBe('cannot-afford');
    const story = { ...base, people: { ...base.people, 'story-tuppence': base.people[ownerId] } };
    expect(canBeTarget(story, 'story-tuppence')).toBe(false);
  });

  it('is asked of a gang member, from a list with prices', () => {
    expect(approachChoices(base, memberId).some((c) => c.label === 'I need somebody gone')).toBe(true);
    expect(approachChoices(base, 'marta').some((c) => c.label === 'I need somebody gone')).toBe(false);
    const town = base.people[ownerId].townId;
    expect(peopleWorthKilling(base, town, base.gangs[gangId])).toContain(ownerId);
    const menu = hitMenu(base, memberId, town);
    expect(readPlayerTalkChoice(menu.choices[0].id)?.kind).toBe('hit-price');
    expect(readHitChoice(hitPriceMenu(base, memberId, ownerId).choices[0].id)).toEqual({ kind: 'hit-hire', targetId: ownerId });
    expect(hitPriceMenu(base, memberId, ownerId).line).toContain(`${feeFor(base, ownerId)} coins`);
  });

  it('gets round before it happens', () => {
    const world = paid();
    const about = hintsIn(world, base.people[ownerId].townId, 0).find((h) => h.id.startsWith('hit-'));
    expect(about?.about).toContain(PLAYER_ID);
    const mine = hintsIn({ ...base, assassins: { contracts: [onPlayer()], safeUntil: {} } }, 'tin-street', 0).find((h) => h.id.startsWith('hit-player'));
    expect(mine).toBeDefined();
  });
});

describe('the deed', () => {
  it('kills someone with nothing to defend them, and hands the lot to whoever paid, less a tenth', () => {
    const world = give(paid(), ownerId, []);
    const [contract] = contractsIn(world);
    const worth = worthOf(world, ownerId);
    const owned = Object.values(world.markets).filter((m) => m.ownerId === ownerId).map((m) => m.id);
    const out = carryOut(world, contract, () => 0.9);
    expect(out).toMatchObject({ fought: false, events: [{ outcome: 'killed', cut: Math.round(worth / 10) }] });
    expect(out.world.people[ownerId]).toBeUndefined();
    for (const id of owned) expect(out.world.markets[id].ownerId).toBe(PLAYER_ID);
    expect(out.world.people[memberId].bank).toBe(world.people[memberId].bank + Math.round(worth / 10));
    expect(out.world.people[memberId]).toMatchObject({ hits: 1, notoriety: 100 });
    expect(contractsIn(out.world)).toEqual([]);
    same(out.world, world);
    healthy(out.world);
    expect(describeWorldEvent(out.events[0], (id) => (id === PLAYER_ID ? 'you' : id))).toContain('The job is done');
  });

  it('is a fair fight if they’re spotted, and starts with the target’s creatures hurt if not', () => {
    const world = give(paid(), ownerId, [beast(33)]);
    const [contract] = contractsIn(world);
    const wins = (first: number) => {
      let won = 0;
      for (let seed = 0; seed < 60; seed++) {
        let x = seed + 1;
        const random = () => (x = (x * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 5; i++) random();
        let started = false;
        const out = carryOut(world, contract, () => (started ? random() : ((started = true), first)));
        expect(out.fought).toBe(true);
        same(out.world, world);
        if (out.world.people[ownerId]) won++;
      }
      return won;
    };
    const spotted = wins(0);
    const jumped = wins(0.99);
    expect(spotted).toBeGreaterThan(30);
    expect(jumped).toBeLessThan(spotted / 2);
  });

  it('leaves creatures struck first with a quarter to a half of their health', () => {
    const [low, high, hurt, out] = ambushed([beast(40), beast(40), { ...beast(40), health: 5 }, { ...beast(40), health: 0 }], rolls(0, 1, 1));
    expect([low.health, high.health, hurt.health, out.health]).toEqual([10, 20, 5, 0]);
  });

  it('leaves no council or port with staff who’ve died or come into money, and passes on a port and building work too', () => {
    const [port] = Object.values(base.shipping!);
    const [heir, hand] = Object.keys(base.people).filter((id) => base.people[id].role === 'unemployed' && canBeTarget(base, id)).sort();
    const working = { wage: 8, hiredDay: 1 };
    const town = base.people[heir].townId;
    const people = { ...base.people, [heir]: { ...base.people[heir], role: 'worker' as const }, [hand]: { ...base.people[hand], role: 'worker' as const } };
    const world: WorldState = {
      ...base,
      people,
      councils: { ...base.councils, [town]: { ...base.councils[town], staff: [...base.councils[town].staff, { personId: heir, ...working }] } },
      shipping: { ...base.shipping, [port.id]: { ...port, ownerId, staff: [...port.staff, { personId: hand, ...working }] } },
    };
    const job = (targetId: string): Contract => ({ ...onPlayer(), hirerId: heir, targetId });
    const rich = killed(world, job(ownerId)).world;
    expect(rich.people[heir].role).toBe('shop-owner');
    expect(rich.councils[town].staff.some((w) => w.personId === heir)).toBe(false);
    expect(rich.shipping![port.id].ownerId).toBe(heir);
    healthy(rich);
    const next = killed(world, job(hand)).world;
    expect(next.shipping![port.id].staff.some((w) => w.personId === hand)).toBe(false);
    healthy(next);
  });

  it('gives a dead boss’s gang a new one', () => {
    const found = Object.values(base.gangs).find((g) => g.id !== gangId && g.memberIds.length >= 2)!;
    const rival = { ...found, leaderId: found.memberIds.find((id) => canBeTarget(base, id))! };
    const world = hire(give({ ...base, gangs: { ...base.gangs, [rival.id]: rival } }, rival.leaderId!, []), gangId, PLAYER_ID, rival.leaderId!);
    const next = killed(world, contractsIn(world)[0]).world;
    expect(next.gangs[rival.id].leaderId).not.toBe(rival.leaderId);
    expect(next.gangs[rival.id].memberIds).toContain(next.gangs[rival.id].leaderId);
    same(next, world);
    healthy(next);
  });

  it('comes to nothing when an officer catches them, and the talkative cost their client a fine', () => {
    const world = paid();
    const [contract] = contractsIn(world);
    const outcomes = Array.from({ length: 20 }, (_, i) => caughtInTheAct({ ...world, day: 60 + i }, contract, memberId));
    for (const { world: after, events } of outcomes) {
      expect(after.people[ownerId]).toBeDefined();
      same(after, world);
      const { named } = events[0] as { named: boolean };
      expect(savingsOf(after, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) - (named ? ASSASSIN_RULES.fine : 0));
      expect(scoreBetween(after.relationships ?? {}, PLAYER_ID, ownerId) < 0).toBe(named);
    }
    expect(new Set(outcomes.map((o) => (o.events[0] as { named: boolean }).named)).size).toBe(2);
  });

  it('can be stopped by the player, whom the target thanks', () => {
    const other = Object.keys(base.people).find((id) => id !== ownerId && id !== PLAYER_ID && canBeTarget(base, id) && !base.gangs[gangId].memberIds.includes(id))!;
    const world = { ...base, assassins: { contracts: [{ ...onPlayer(), hirerId: other, targetId: ownerId }], safeUntil: {} } };
    const after = sawOff(world, contractsIn(world)[0], PLAYER_ID).world;
    expect(scoreBetween(after.relationships ?? {}, PLAYER_ID, ownerId)).toBe(ASSASSIN_RULES.savedMyLife);
    expect(scoreBetween(after.relationships ?? {}, PLAYER_ID, other)).toBe(ASSASSIN_RULES.spoiltIt);
    expect(canBeTarget(after, ownerId)).toBe(false);
    expect(confrontMenu(world, contractsIn(world)[0], 'Pterohawk', true).choices.map((c) => c.id)).toEqual(['hitman:fight', 'hitman:leave']);
  });
});

describe('the player', () => {
  const rich = () => {
    const ids = Object.values(base.markets).filter((m) => m.kind !== 'bank' && m.ownerId !== ownerId).map((m) => m.id).sort().slice(0, 4);
    return { ...base, markets: Object.fromEntries(Object.entries(base.markets).map(([id, m]) => [id, ids.includes(id) ? { ...m, ownerId: PLAYER_ID, ...(id === ids[0] ? { guard: beast(7) } : {}) } : m])), assassins: { contracts: [onPlayer()], safeUntil: {} } } as WorldState;
  };

  it('is left with 100 coins and the Legendaries, and the rest goes to whoever sent them', () => {
    const world = rich();
    const before = checkWorld(world);
    const lost = stripPlayer(world, contractsIn(world)[0]);
    const me = lost.world.people[PLAYER_ID];
    expect(savingsOf(lost.world, PLAYER_ID)).toBe(100);
    expect(me.creatures?.map((c) => c.speciesId)).toEqual(['abyssaur']);
    expect(Object.values(lost.world.markets).some((m) => m.ownerId === PLAYER_ID)).toBe(false);
    expect(Object.values(lost.world.property).some((p) => p.ownerId === PLAYER_ID)).toBe(false);
    expect(lost).toMatchObject({ coins: 19_900, businesses: 4 });
    expect(lost.world.people[ownerId].creatures?.some((c) => c.level === 7) || Object.values(lost.world.markets).some((m) => m.guard?.level === 7)).toBe(true);
    expect(lost.world.people[ownerId].creatures?.some((c) => c.level === 9)).toBe(true);
    same(lost.world, world);
    expect(checkWorld(lost.world).filter((p) => !before.includes(p))).toEqual([]);
    expect(strippedLines(lost.world, contractsIn(world)[0], lost)[1]).toContain('19900 coins, 4 businesses');
    expect(canBeTarget(lost.world, PLAYER_ID)).toBe(false);
  });

  it('starts again with nobody loving or hating them, no name for anything, and 10 days’ peace', () => {
    const world = rich();
    const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const avenger = { id: memberId, victim: 'Ivy', killerId: PLAYER_ID, hirerId: ownerId, since: 59 };
    const others = { ...avenger, killerId: ownerId, hirerId: memberId };
    const known: WorldState = {
      ...world,
      relationships: { [key(PLAYER_ID, ownerId)]: -90, [key(PLAYER_ID, memberId)]: 70, [key(ownerId, memberId)]: -45 },
      people: { ...world.people, [PLAYER_ID]: { ...world.people[PLAYER_ID], notoriety: 100, hits: 2 } },
      assassins: { ...world.assassins!, avengers: [avenger, others] },
    };
    const after = stripPlayer(known, onPlayer()).world;
    expect(Object.keys(after.relationships ?? {}).filter((k) => k.split('|').includes(PLAYER_ID))).toEqual([]);
    expect(scoreBetween(after.relationships ?? {}, ownerId, memberId)).toBe(-45);
    expect(after.people[PLAYER_ID].notoriety).toBe(0);
    expect(after.people[PLAYER_ID].hits).toBeUndefined();
    expect(avengersIn(after)).toEqual([others]);
    expect(canBeTarget({ ...after, day: after.day + 9 }, PLAYER_ID)).toBe(false);
    expect(canBeTarget({ ...after, day: after.day + 10 }, PLAYER_ID)).toBe(true);
  });

  it('loses what’s in the bank too, even when the vault hasn’t that much in it', () => {
    const world = rich();
    const [bankId, bank] = Object.entries(world.banks).sort(([a], [b]) => a.localeCompare(b))[0];
    const deep: WorldState = { ...give(world, PLAYER_ID, [beast(12, 'dragon')], 30), banks: { ...world.banks, [bankId]: { ...bank, vault: 500, accounts: { ...bank.accounts, [PLAYER_ID]: 45_000 } } } };
    const lost = stripPlayer(deep, onPlayer()).world;
    expect(savingsOf(lost, PLAYER_ID)).toBe(100);
    expect(lost.banks[bankId].accounts[PLAYER_ID]).toBeUndefined();
    expect(lost.banks[bankId].accounts[ownerId]).toBeGreaterThan(40_000);
    same(lost, deep);
    // The police have the same trouble getting a fine out of a bank.
    const caught = { officerId: memberId, townId: 'tin-street', crimes: 3, act: 'wrecked' as const, loot: [] };
    expect(ownUp(deep, caught).fine).toBe(530);
  });

  it('with next to nothing keeps it, and only keeps a starter when there’s no Marta to give them another', () => {
    const poor = give(rich(), PLAYER_ID, [beast(12, 'dragon')], 40);
    expect(savingsOf(stripPlayer(poor, onPlayer()).world, PLAYER_ID)).toBe(40);
    const team = [beast(5), beast(20), beast(50, 'abyssaur')];
    expect(keptCreatures(team, true).map((c) => c.level)).toEqual([50]);
    expect(keptCreatures(team, false).map((c) => c.level)).toEqual([20, 50]);
    expect(keptCreatures([beast(30), beast(12, 'dragon')], false).map((c) => c.level)).toEqual([12]);
  });

  it('faces the assassin’s own creatures, or something lent, never much weaker than their best', () => {
    expect(hitTeam(base, onPlayer(), [beast(20)])[0]).toMatchObject({ index: 0, creature: { level: 30 } });
    expect(hitTeam(base, onPlayer(), [beast(80)])[0]).toMatchObject({ index: -1, creature: { level: 84, speciesId: 'pterohawk' } });
    expect(hitTeam(base, onPlayer(), [beast(80)]).map((d) => d.creature.level)).toEqual([84, 80, 80, 76]);
  });

  it('is never settled overnight: the assassin keeps looking, then gives up', () => {
    let world: WorldState = { ...base, assassins: { contracts: [onPlayer()], safeUntil: {} } };
    for (let i = 0; i < ASSASSIN_RULES.givesUpAfterDays; i++) {
      world = runContracts({ ...world, day: world.day + 1 }).world;
      expect(contractsIn(world)).toHaveLength(1);
    }
    expect(contractsIn(runContracts({ ...world, day: world.day + 1 }).world)).toHaveLength(0);
  });

  it('is only hunted by someone they’ve wronged, once they’ve found their feet', () => {
    expect(canBeTarget({ ...base, day: ASSASSIN_RULES.playerNotBeforeDay - 1 }, PLAYER_ID)).toBe(false);
    const hating = (score: number): WorldState => {
      const world = give(base, ownerId, [], 500_000);
      return { ...world, people: { ...world.people, [ownerId]: { ...world.people[ownerId], townId: base.people[memberId].townId, traits: { ...world.people[ownerId].traits, ruthlessness: 0.9 } } }, relationships: { [ownerId < PLAYER_ID ? `${ownerId}|${PLAYER_ID}` : `${PLAYER_ID}|${ownerId}`]: score } };
    };
    const hunted = (score: number) => Array.from({ length: 40 }, (_, i) => runContracts({ ...hating(score), day: 61 + i }).world).some((w) => contractsIn(w).some((c) => c.targetId === PLAYER_ID && c.hirerId === ownerId));
    expect(hunted(ASSASSIN_RULES.hatred + 5)).toBe(false);
    expect(hunted(-80)).toBe(true);
  });
});

describe('an assassin with money put by', () => {
  const veteran = (ruthlessness: number, bank = 5_000): WorldState => {
    const gang = base.gangs[gangId];
    const extra = Object.keys(base.people).filter((id) => base.people[id].role === 'unemployed' && canBeTarget(base, id)).sort().slice(0, 5);
    const people = { ...base.people, [memberId]: { ...base.people[memberId], bank, hits: 2, notoriety: 100, traits: { ...base.people[memberId].traits, ruthlessness } } };
    for (const id of extra) people[id] = { ...people[id], role: 'gang-member' };
    return { ...base, people, gangs: { ...base.gangs, [gangId]: { ...gang, memberIds: [...gang.memberIds, ...extra], lastProvided: { ...gang.lastProvided, ...Object.fromEntries(extra.map((id) => [id, 60])) } } } };
  };
  const settled = (world: WorldState) => Array.from({ length: 60 }, (_, i) => assassinsMoveOn({ ...world, day: 61 + i })).find((o) => o.events.length > 0);

  it('goes straight, if they’re not the ruthless sort', () => {
    const out = settled(veteran(0.2))!;
    expect(out.events).toMatchObject([{ type: 'left-gang', ownerId: memberId, retired: true }]);
    expect(out.world.people[memberId]).toMatchObject({ role: 'unemployed', notoriety: 100, bank: 5_000 });
    expect(out.world.gangs[gangId].memberIds).not.toContain(memberId);
    healthy({ ...out.world, day: 60 });
  });

  it('starts a gang of their own, if they are, and leaves the old one enough to go on with', () => {
    const world = veteran(0.9);
    const out = settled(world)!;
    const formed = out.events[0] as { type: string; gangId: string };
    expect(formed.type).toBe('gang-formed');
    const gang = out.world.gangs[formed.gangId];
    expect(gang).toMatchObject({ leaderId: memberId });
    expect(gang.memberIds).toHaveLength(3);
    expect(gang.homeId).not.toBe(base.gangs[gangId].homeId);
    expect(out.world.gangs[gangId].memberIds).toHaveLength(world.gangs[gangId].memberIds.length - 3);
    same(out.world, world);
    healthy({ ...out.world, day: 60 });
  });

  it('stays put while they’ve nothing saved', () => {
    expect(settled(veteran(0.2, 50))).toBeUndefined();
  });
});

describe('the player for hire', () => {
  let hirerId: string;
  let world: WorldState;
  beforeAll(() => {
    const town = base.people[ownerId].townId;
    hirerId = Object.keys(base.people).find((id) => id !== ownerId && id !== PLAYER_ID && canBeTarget(base, id) && base.people[id].role !== 'officer' && base.people[id].townId === town && !base.gangs[gangId].memberIds.includes(id))!;
    const ruthless = (w: WorldState, id: string, ruthlessness: number) => ({ ...w, people: { ...w.people, [id]: { ...w.people[id], traits: { ...w.people[id].traits, ruthlessness } } } });
    world = ruthless(ruthless(give(give(base, hirerId, [], 2_000), ownerId, [beast(8), beast(6)]), hirerId, 0.9), ownerId, 0.1);
    world = { ...world, relationships: { [[hirerId, ownerId].sort().join('|')]: -25 } };
  });
  const job = () => ({ hirerId, targetId: ownerId });
  const town = () => base.people[ownerId].townId;
  const taken = () => takeOn(world, world.gangs[gangId], job(), town());

  it('is offered work only from real people who hate somebody and can pay', () => {
    expect(jobsGoing(world, world.gangs[gangId], town())).toEqual([job()]);
    expect(jobsGoing({ ...world, relationships: {} }, world.gangs[gangId], town())).toEqual([]);
    expect(jobsGoing(give(world, hirerId, [], 5), world.gangs[gangId], town())).toEqual([]);
    const menu = workMenu(world, memberId, town());
    expect(readPlayerTalkChoice(menu.choices[0].id)).toEqual({ kind: 'hit-take', job: job() });
    expect(menu.choices[0].label).toContain(world.people[ownerId].name);
    expect(takenLines(world, job())[0]).toContain(world.people[ownerId].name);
  });

  it('gets half the price now, one job at a time, and the choice of telling the target', () => {
    const on = taken();
    const fee = feeFor(world, ownerId);
    expect(playersJob(on)).toMatchObject({ assassinId: PLAYER_ID, targetId: ownerId, dueDay: 60 + ASSASSIN_RULES.daysToDoIt });
    expect(savingsOf(on, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID) + fee / 2);
    same(on, world);
    expect(() => takeOn(on, on.gangs[gangId], job(), town())).toThrow();
    expect(approachChoices(on, ownerId).slice(0, 2).map((c) => c.id)).toEqual(['hit-do', 'hit-warn']);
    expect(approachChoices(on, hirerId).some((c) => c.id === 'hit-do')).toBe(false);
  });

  it('who does it gets a tenth of the lot, and is known for it for good', () => {
    const on = taken();
    expect(targetsTeam(on, playersJob(on)!, true, () => 0).map((d) => d.creature.health)).toEqual([8, 6]);
    expect(targetsTeam(on, playersJob(on)!, false, () => 0).map((d) => d.creature.health)).toEqual([2, 2]);
    const worth = worthOf(on, ownerId);
    const done = killed(on, playersJob(on)!);
    expect(done.world.people[PLAYER_ID]).toMatchObject({ hits: 1, notoriety: 100 });
    expect(savingsOf(done.world, PLAYER_ID)).toBe(savingsOf(on, PLAYER_ID) + Math.min(Math.round(worth / 10), done.events[0].type === 'assassination' ? done.events[0].cut : 0));
    expect(Object.values(done.world.markets).some((m) => m.ownerId === hirerId)).toBe(true);
    expect(describeWorldEvent(done.events[0], (id) => (id === PLAYER_ID ? 'you' : id))).toContain('You did it');
    same(done.world, on);
    healthy(done.world);
  });

  it('who warns the target gives the money back, and makes a friend and an enemy', () => {
    const on = taken();
    const told = warnTarget(on, playersJob(on)!);
    same(told, world);
    expect(savingsOf(told, PLAYER_ID)).toBe(savingsOf(world, PLAYER_ID));
    expect(playersJob(told)).toBeNull();
    expect(scoreBetween(told.relationships ?? {}, PLAYER_ID, ownerId)).toBe(ASSASSIN_RULES.savedMyLife);
    expect(scoreBetween(told.relationships ?? {}, PLAYER_ID, hirerId)).toBe(ASSASSIN_RULES.spoiltIt);
  });

  it('is never done for them overnight, and has to be given up after a few days', () => {
    let on = { ...taken(), relationships: {} as Record<string, number> };
    for (let i = 1; i <= ASSASSIN_RULES.daysToDoIt; i++) on = runContracts({ ...on, day: 60 + i }).world as typeof on;
    expect(playersJob(on)).not.toBeNull();
    const over = runContracts({ ...on, day: on.day + 1 }).world;
    expect(playersJob(over)).toBeNull();
    expect(over.people[ownerId]).toBeDefined();
    expect(scoreBetween(over.relationships ?? {}, PLAYER_ID, hirerId)).toBe(ASSASSIN_RULES.neverDidIt);
    same(over, world);
  });
});

describe('friends of the dead', () => {
  let friends: string[];
  let world: WorldState;
  const pair = (a: string, b: string) => [a, b].sort().join('|');
  const feels = (w: WorldState, a: string, b: string) => scoreBetween(w.relationships ?? {}, a, b);
  beforeAll(() => {
    friends = Object.keys(base.people).filter((id) => canBeTarget(base, id) && id !== ownerId && !base.gangs[gangId].memberIds.includes(id)).sort().slice(0, 4);
    const scores = Object.fromEntries(friends.map((id, i) => [pair(id, ownerId), [60, 50, 40, 10][i]]));
    world = { ...give(base, ownerId, []), relationships: scores };
  });
  /** The world once the target is dead, killed by a gang member for the player, or by the player for somebody. */
  const after = (killerId: string, hirerId: string) => killed(world, { ...onPlayer(), assassinId: killerId, hirerId, targetId: ownerId }).world;

  it('turn on the killer, and the closest two go looking', () => {
    const next = after(memberId, PLAYER_ID);
    expect(friends.map((id) => feels(next, id, memberId))).toEqual([...Array(3).fill(ASSASSIN_RULES.killedMyFriend), 0]);
    // Not enough by itself to go to a gang about: that way killings only ever go up.
    expect(ASSASSIN_RULES.killedMyFriend).toBeGreaterThan(ASSASSIN_RULES.hatred);
    expect(avengersIn(next).map((a) => a.id)).toEqual(friends.slice(0, 2));
    expect(avengersIn(next)[0]).toMatchObject({ victim: base.people[ownerId].name, killerId: memberId, hirerId: PLAYER_ID, since: 60 });
    healthy(next);
  });

  it('find an NPC killer in time, and hate whoever paid if they’re told', () => {
    let next = after(memberId, PLAYER_ID);
    const news: { told: boolean; ownerId: string }[] = [];
    for (let i = 1; i <= ASSASSIN_RULES.looksForDays + 1; i++) {
      const out = runAvengers({ ...next, day: 61 + i });
      next = out.world;
      news.push(...(out.events as unknown as typeof news));
    }
    expect(avengersIn(next)).toEqual([]);
    expect(news.length).toBeGreaterThan(0);
    for (const { told, ownerId: friend } of news) expect(feels(next, friend, PLAYER_ID)).toBe(told ? ASSASSIN_RULES.unforgiven : 0);
  });

  it('find the player in the street, not overnight, and the player decides what to say', () => {
    const next = after(PLAYER_ID, friends[3]);
    expect(afterPlayer(next)).toBeNull();
    const tomorrow = runAvengers({ ...next, day: 61 }).world;
    const avenger = afterPlayer(tomorrow)!;
    expect(avenger.id).toBe(friends[0]);
    expect(avengerMenu(tomorrow, avenger, false).choices.map((c) => c.id)).toEqual(['avenger:told', 'avenger:silent']);
    const told = answerAvenger(tomorrow, avenger, 'told').world;
    expect(feels(told, friends[0], friends[3])).toBe(ASSASSIN_RULES.unforgiven);
    expect(feels(told, friends[0], PLAYER_ID)).toBe(ASSASSIN_RULES.killedMyFriend + ASSASSIN_RULES.toldMe);
    expect(feels(told, friends[3], PLAYER_ID)).toBe(ASSASSIN_RULES.spoiltIt);
    const silent = answerAvenger(tomorrow, avenger, 'silent').world;
    expect(feels(silent, friends[0], friends[3])).toBe(0);
    expect(feels(silent, friends[0], PLAYER_ID)).toBe(ASSASSIN_RULES.killedMyFriend + ASSASSIN_RULES.wouldntSay);
    expect(afterPlayer(silent)?.id).toBe(friends[1]);
    same(told, world);
  });
});

describe('an assassin who thinks a tenth isn’t enough', () => {
  const job = (day: number, bank: number, ruthlessness = 0.9) => {
    const rich = give({ ...base, day }, ownerId, [], bank);
    const w: WorldState = { ...rich, people: { ...rich.people, [memberId]: { ...rich.people[memberId], traits: { ...rich.people[memberId].traits, ruthlessness } } } };
    return killed(w, { ...onPlayer(), hirerId: PLAYER_ID, targetId: ownerId }).world;
  };
  const days = Array.from({ length: 30 }, (_, i) => 60 + i);
  const back = (w: WorldState) => contractsIn(w).find((c) => c.why === 'greed');

  it('comes back for whoever hired them, if the target was rich and they’re that sort', () => {
    const turned = days.map((d) => back(job(d, 20_000))).filter((c) => c !== undefined);
    expect(turned.length).toBeGreaterThan(5);
    expect(turned.length).toBeLessThan(25);
    expect(turned[0]).toMatchObject({ hirerId: memberId, assassinId: memberId, targetId: PLAYER_ID, fee: 0 });
    expect(days.some((d) => back(job(d, 20_000, 0.1)))).toBe(false);
    const poor = Object.keys(base.people).find((id) => canBeTarget(base, id) && base.people[id].role === 'unemployed')!;
    expect(days.some((day) => back(killed({ ...base, day }, { ...onPlayer(), hirerId: PLAYER_ID, targetId: poor }).world))).toBe(false);
  });

  it('gets everything if they win, and says why if they don’t', () => {
    const w = job(days.find((d) => back(job(d, 20_000)))!, 20_000);
    const greed = back(w)!;
    const lost = stripPlayer(w, greed);
    expect(savingsOf(lost.world, PLAYER_ID)).toBe(100);
    expect(Object.values(lost.world.markets).some((m) => m.ownerId === PLAYER_ID)).toBe(false);
    expect(describeWorldEvent(lost.events[0], (id) => (id === PLAYER_ID ? 'you' : id))).toContain('came back for the other nine');
    same(lost.world, w);
    healthy(lost.world);
    const beaten = sawOff(w, greed);
    expect(describeWorldEvent(beaten.events[0], (id) => (id === PLAYER_ID ? 'you' : id))).toContain('didn’t think much of the pay');
    const stopped = caughtInTheAct(w, greed, ownerId in w.people ? ownerId : memberId);
    same(stopped.world, w);
    expect(confrontMenu(w, greed, 'Pterohawk', true).lines[0]).toContain('my tenth');
  });
});

it('survives a save, contracts, news and all', () => {
  const world = killed(paid(), contractsIn(paid())[0]).world;
  const busy: WorldState = { ...world, assassins: { contracts: [onPlayer()], safeUntil: { [memberId]: 80 }, avengers: [{ id: memberId, victim: 'Ivy', killerId: PLAYER_ID, hirerId: gangId, since: 60 }] } };
  const save = { version: SAVE_VERSION, savedAt: '2026-12-27T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world: busy };
  const read = parseSave(JSON.parse(JSON.stringify(save)));
  if (!read.ok) throw new Error(read.error);
  expect(read.save.world.assassins).toEqual(busy.assassins);
  expect(read.save.world.events.at(-1)).toEqual(busy.events.at(-1));
  expect(read.save.world.people[memberId].hits).toBe(1);
});

it('is carried out as the day ends, and the town remembers it', () => {
  // (A few days in, once the gangs have settled.)
  let world = base;
  for (let i = 0; i < 4; i++) world = endDay({ ...world, officers: {} }).world;
  const gang = Object.values(world.gangs).find((g) => g.memberIds.length >= 3)!;
  const killer = gang.memberIds.find((id) => id !== gang.leaderId && canBeTarget(world, id))!;
  const target = Object.keys(world.people).find((id) => canBeTarget(world, id) && !gang.memberIds.includes(id) && world.people[id].homeId)!;
  world = hire(give(give(world, killer, [beast(30)]), target, []), gang.id, PLAYER_ID, target);
  const { world: next, events } = endDay({ ...world, day: world.day + 1, officers: {} });
  expect(events.some((e) => e.type === 'assassination' && e.outcome === 'killed' && e.ownerId === target)).toBe(true);
  expect(next.people[target]).toBeUndefined();
  expect(next.stories?.some((s) => s.kind === 'assassinated')).toBe(true);
  expect(contractsIn(next).some((c) => c.targetId === target)).toBe(false);
});

it('is what the weaker side of a war tries first', () => {
  let world = base;
  for (let i = 0; i < 4; i++) world = endDay({ ...world, officers: {} }).world;
  const [strong, weak] = Object.values(world.gangs).filter((g) => g.memberIds.length >= 3 && g.leaderId && canBeTarget(world, g.leaderId));
  const second = weak.memberIds.find((id) => id !== weak.leaderId)!;
  world = give(give(world, second, [beast(20)]), strong.leaderId!, [beast(60)]);
  let sent = 0;
  for (let i = 0; i < 12; i++) {
    const today = { ...world, day: 100 + i };
    const declared = declareWar(today, strong.id, weak.id).world;
    const after = runWars({ ...declared, day: today.day + 1 }).world;
    const [contract] = contractsIn(after);
    if (!contract) continue;
    sent++;
    expect(contract).toMatchObject({ hirerId: weak.leaderId, targetId: strong.leaderId, fee: 0, why: 'war', dueDay: today.day + 2 });
  }
  expect(sent).toBeGreaterThan(5);
});

describe('a gang whose last member is killed', () => {
  it('is gone the same night, and its kitty goes to whoever paid', () => {
    const gang = base.gangs[gangId];
    const other = Object.values(base.gangs).filter((g) => g.id !== gangId && g.memberIds.some((id) => canBeTarget(base, id))).sort((a, b) => a.id.localeCompare(b.id))[0];
    const last = other.memberIds.find((id) => canBeTarget(base, id))!;
    const before: WorldState = { ...base, gangs: { ...base.gangs, [other.id]: { ...other, memberIds: [last], leaderId: last, bank: 77 } } };
    const { world } = killed(before, { ...onPlayer(), hirerId: ownerId, targetId: last });
    expect(world.gangs[other.id]).toBeUndefined();
    expect(world.gangs[gang.id]).toBeDefined();
    same(world, before);
  });
});
