import { beforeAll, describe, expect, it } from 'vitest';
import { hintsIn } from './gossip';
import { confrontMenu, hitMenu, hitPriceMenu, readHitChoice, strippedLines } from './hitmanLines';
import { approachChoices, readPlayerTalkChoice } from './playerTalk';
import type { Creature } from '../creatures/creature';
import { ambushed, ASSASSIN_RULES, canBeTarget, carryOut, caughtInTheAct, contractsIn, feeFor, hire, hireRefusal, hitTeam, keptCreatures, killed, peopleWorthKilling, runContracts, sawOff, stripPlayer, worthOf, type Contract } from '../simulation/assassins';
import { declareWar, runWars } from '../simulation/gangWars';
import { savingsOf } from '../simulation/bankSimulation';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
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
const onPlayer = (): Contract => ({ hirerId: ownerId, targetId: PLAYER_ID, gangId, assassinId: memberId, fee: 0, owes: 0, why: 'paid', dueDay: 60, waited: 0 });

describe('paying for it', () => {
  it('costs a share of what the target has, into the gang’s kitty, and is due tomorrow', () => {
    const fee = feeFor(base, ownerId);
    expect(fee).toBe(Math.max(ASSASSIN_RULES.leastFee, Math.round((worthOf(base, ownerId) * ASSASSIN_RULES.feePercent) / 100)));
    const world = paid();
    same(world, base);
    expect(world.gangs[gangId].bank).toBe(base.gangs[gangId].bank + fee);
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

  it('is left with 100 coins, the starter and the Legendaries, and the rest goes to whoever sent them', () => {
    const world = rich();
    const before = checkWorld(world);
    const lost = stripPlayer(world, contractsIn(world)[0]);
    const me = lost.world.people[PLAYER_ID];
    expect(savingsOf(lost.world, PLAYER_ID)).toBe(100);
    expect(me.creatures?.map((c) => c.speciesId)).toEqual(['dragon', 'abyssaur']);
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

  it('with next to nothing keeps it, and with no starter left keeps the best they have', () => {
    const poor = give(rich(), PLAYER_ID, [beast(12, 'dragon')], 40);
    expect(savingsOf(stripPlayer(poor, onPlayer()).world, PLAYER_ID)).toBe(40);
    expect(keptCreatures([beast(5), beast(20), beast(50, 'abyssaur')]).map((c) => c.level)).toEqual([20, 50]);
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

it('survives a save, contracts, news and all', () => {
  const world = killed(paid(), contractsIn(paid())[0]).world;
  const busy: WorldState = { ...world, assassins: { contracts: [onPlayer()], safeUntil: { [memberId]: 80 } } };
  const save = { version: SAVE_VERSION, savedAt: '2026-12-27T10:00:00.000Z', mapId: WORLD_MAP_ID, map: [...WORLD_MAP], player: { x: 0, y: 0, facing: 'down' }, npcs: {}, world: busy };
  const read = parseSave(JSON.parse(JSON.stringify(save)));
  if (!read.ok) throw new Error(read.error);
  expect(read.save.world.assassins).toEqual(busy.assassins);
  expect(read.save.world.events.at(-1)).toEqual(busy.events.at(-1));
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
