import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAYER } from '../player/character';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID, townOfBuilding } from '../simulation/people';
import { buyBargain, withPlayer } from '../simulation/playerActions';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { CLAW_AND_ORDER, HALL_GUARDS, TOWN_HALL_GANG } from './chapter5Lines';
import { CHAPTER_5_TOWN_KEY } from './powerAndProsperity';
import { getSpecies } from '../creatures/creatures';
import { beatTrainer } from './roadTrainers';
import { newStory, type StoryState } from './storyState';
import { applyStrike, boughtBargain, CHAPTER_5_BEATS, chapter5Objective, guardsInTownHall, heldTownHall, nextStrikeScene, noteChapter5, SHOPS_PER_STRIKE } from './townHall';

const TOWNS_TO_TRY = ['tin-street', 'crestview', 'millwick'];
const fresh = createWorldState(7);

/** The player as this town's councillor, with money in their pocket. */
function councillorOf(townId: string, bank = 5000): WorldState {
  const w = withPlayer(fresh, townId);
  return {
    ...w,
    politicians: { ...w.politicians, [PLAYER_ID]: { id: PLAYER_ID, offers: {} } },
    councils: { ...w.councils, [townId]: { ...w.councils[townId], councillors: [...(w.councils[townId].councillors ?? []), PLAYER_ID] } },
    people: { ...w.people, [PLAYER_ID]: { ...w.people[PLAYER_ID], bank, role: 'politician' } },
  };
}

const inChapter5 = (townId: string): StoryState => ({ ...newStory(), chapter: 5, choices: { [CHAPTER_5_TOWN_KEY]: townId } });
const near = () => true;

/** The gang's strike, played to its wrecking line. */
function struck(world: WorldState, story: StoryState) {
  const noted = noteChapter5(world, story);
  const scene = nextStrikeScene(world, noted, DEFAULT_PLAYER, near)!;
  return { scene, ...applyStrike(world, noted, scene) };
}

const bought = (story: StoryState) => story.done.includes(CHAPTER_5_BEATS.firstBargain);

describe("Chapter 5's opening", () => {
  it.each(TOWNS_TO_TRY)('in %s, the gang wrecks real shops there and every one can be bought cheap', (townId) => {
    const world = councillorOf(townId);
    const { scene, world: after, wrecked } = struck(world, inChapter5(townId));
    expect(scene.actorIds).toEqual([world.markets[wrecked[0]].ownerId, ...CLAW_AND_ORDER.map((c) => c.id)]);
    expect(scene.lines.every((l) => !l.text.includes('{'))).toBe(true);
    expect(wrecked.length).toBeGreaterThanOrEqual(1);
    expect(wrecked.length).toBeLessThanOrEqual(SHOPS_PER_STRIKE);
    for (const id of wrecked) {
      expect(townOfBuilding(after.markets[id].buildingId)).toBe(townId);
      expect(after.markets[id].wrecked).toBe(true);
      expect(after.bargains?.[id].price).toBeGreaterThanOrEqual(1);
      expect(buyBargain(after, id).outcome.done).toBe(true);
    }
    expect(totalMoney(after)).toBe(totalMoney(world));
    expect(checkWorld(after)).toEqual(checkWorld(world));
    expect(after.gangs[TOWN_HALL_GANG.id]).toBeUndefined();
  });

  it('waits until the player is near the shop, and only in Chapter 5', () => {
    const world = councillorOf('millwick');
    expect(nextStrikeScene(world, inChapter5('millwick'), DEFAULT_PLAYER, () => false)).toBeNull();
    expect(nextStrikeScene(world, { ...inChapter5('millwick'), chapter: 4 }, DEFAULT_PLAYER, near)).toBeNull();
    expect(chapter5Objective(world, inChapter5('millwick'))?.targets).toHaveLength(1);
  });

  it('the offers outlast the night, and buying one ends the opening', () => {
    const { world, story, wrecked } = struck(councillorOf('millwick'), inChapter5('millwick'));
    const nextDay = endDay(world).world;
    expect(checkWorld(nextDay)).toEqual([]);
    const id = wrecked.find((m) => nextDay.bargains?.[m])!;
    expect(nextStrikeScene(nextDay, story, DEFAULT_PLAYER, near)).toBeNull();
    expect(chapter5Objective(nextDay, story)?.text).toContain('Press G');
    const sale = buyBargain(nextDay, id);
    expect(sale.outcome.done).toBe(true);
    expect(bought(noteChapter5(sale.world, story))).toBe(true);
    expect(bought(boughtBargain(story))).toBe(true);
    expect(chapter5Objective(sale.world, boughtBargain(story))?.text).toContain('Town Hall in Millwick');
  });

  it('a bargain bought before the gang has struck does not skip the opening', () => {
    expect(bought(boughtBargain(inChapter5('millwick')))).toBe(false);
  });

  it('strikes again once every offer has run out', () => {
    const { world, story } = struck(councillorOf('millwick'), inChapter5('millwick'));
    const later = { ...world, day: world.day + 8 };
    const again = struck(later, story);
    expect(again.wrecked.length).toBeGreaterThanOrEqual(1);
    expect(again.story.choices['ch5-struck-2']).toBe(again.wrecked.join(','));
  });

  it('a player voted out is sent to buy a wreck from its owner', () => {
    const { world, story } = struck(councillorOf('millwick'), inChapter5('millwick'));
    const { [PLAYER_ID]: _gone, ...politicians } = world.politicians;
    expect(chapter5Objective({ ...world, politicians }, story)?.text).toContain('from its owner');
  });
});

describe('Town Hall, held by the gang', () => {
  const taken = (townId: string): StoryState => ({ ...inChapter5(townId), done: [CHAPTER_5_BEATS.firstBargain] });

  it("opens only after the opening, and is the seat's own town's", () => {
    expect(heldTownHall(inChapter5('crestview'))).toBeNull();
    expect(guardsInTownHall(inChapter5('crestview'))).toEqual([]);
    for (const townId of TOWNS_TO_TRY) expect(heldTownHall(taken(townId))).toMatchObject({ townId, kind: 'municipal' });
  });

  it('the goal leads to the door, then to each of the gang in turn', () => {
    const world = councillorOf('millwick');
    let story = taken('millwick');
    expect(chapter5Objective(world, story)?.targets).toEqual([{ buildingId: heldTownHall(story)!.id }]);
    for (const guard of HALL_GUARDS) {
      expect(chapter5Objective(world, story, true)?.text).toContain(guard.name);
      story = beatTrainer(story, guard.id);
    }
    expect(guardsInTownHall(story)).toEqual([]);
    expect(chapter5Objective(world, story, true)?.text).toContain('Duchess Vane');
  });

  it('every creature they bring exists, and nobody pays a prize', () => {
    for (const guard of HALL_GUARDS) {
      expect(guard.prize).toBe(0);
      for (const c of guard.team) expect(getSpecies(c.speciesId)).toBeTruthy();
    }
  });
});
