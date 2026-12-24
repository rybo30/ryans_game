import { describe, expect, it } from 'vitest';
import { getSpecies } from '../creatures/creatures';
import { DEFAULT_PLAYER } from '../player/character';
import { checkWorld, totalMoney } from '../simulation/healthChecks';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, endDay, type WorldState } from '../simulation/world';
import { DUCHESS, HALL_GUARDS, SPARE_POLITICIAN } from './chapter5Lines';
import { CHAPTER_5_TOWN_KEY } from './powerAndProsperity';
import { beatTrainer } from './roadTrainers';
import { newStory, type StoryState } from './storyState';
import { CHAPTER_5_BEATS } from './townHall';
import { bringDownTownHall, duchessWaits, endIfInterrupted, hostages, nextTownHallScene, playedTownHallScene, sideTaken, takeSide, TOWN_HALL_SCENES, townHallState } from './townHallChoice';

const base = withPlayer(createWorldState(7), 'millwick');

function councillorOf(townId: string): WorldState {
  return {
    ...base,
    politicians: { ...base.politicians, [PLAYER_ID]: { id: PLAYER_ID, offers: {} } },
    councils: { ...base.councils, [townId]: { ...base.councils[townId], councillors: [...(base.councils[townId].councillors ?? []), PLAYER_ID] } },
    people: { ...base.people, [PLAYER_ID]: { ...base.people[PLAYER_ID], role: 'politician' } },
  };
}

/** The story with all three guards beaten. */
const atTheBack = (townId: string): StoryState =>
  HALL_GUARDS.reduce((s, g) => beatTrainer(s, g.id), { ...newStory(), chapter: 5, done: [CHAPTER_5_BEATS.firstBargain], choices: { [CHAPTER_5_TOWN_KEY]: townId } } as StoryState);

const there = { atBack: true, thinking: false };

describe("Chapter 5's choice", () => {
  it('the Duchess waits only once the way is clear, and says her piece once in full', () => {
    const world = councillorOf('millwick');
    const story = atTheBack('millwick');
    expect(duchessWaits({ ...story, done: story.done.slice(0, -1) })).toBe(false);
    expect(nextTownHallScene(world, story, DEFAULT_PLAYER, { ...there, atBack: false })).toBeNull();
    expect(nextTownHallScene(world, story, DEFAULT_PLAYER, { ...there, thinking: true })).toBeNull();
    const scene = nextTownHallScene(world, story, DEFAULT_PLAYER, there)!;
    expect(scene.beatId).toBe(TOWN_HALL_SCENES.standoff);
    expect(scene.lines.every((l) => !l.text.includes('{'))).toBe(true);
    expect(nextTownHallScene(world, playedTownHallScene(story, scene), DEFAULT_PLAYER, there)?.beatId).toBe(TOWN_HALL_SCENES.standoffAgain);
    for (const c of DUCHESS.team) expect(getSpecies(c.speciesId)).toBeTruthy();
  });

  it('saving the politicians harms nobody and ends the chapter', () => {
    const world = councillorOf('millwick');
    const story = takeSide(atTheBack('millwick'), 'politicians');
    const scene = nextTownHallScene(world, story, DEFAULT_PLAYER, there)!;
    expect(scene.lines.some((l) => l.text.includes('Volcano'))).toBe(true);
    const after = playedTownHallScene(story, scene);
    expect(after.chapter).toBe(6);
    expect(sideTaken(after)).toBe('politicians');
    expect(townHallState(after, 500)).toBe('standing');
  });

  it.each(['tin-street', 'crestview', 'millwick'])('siding with the gang in %s kills its politicians but not the player, and no coin is made or lost', (townId) => {
    const world = councillorOf(townId);
    const story = takeSide(atTheBack(townId), 'gang');
    const held = hostages(world, story);
    expect(held).not.toContain(PLAYER_ID);
    const scene = nextTownHallScene(world, story, DEFAULT_PLAYER, there)!;
    expect(scene.lines.some((l) => l.text.includes('Blue Lagoon'))).toBe(true);
    const fallen = bringDownTownHall(world, story);
    expect(fallen.dead).toEqual(held);
    for (const id of held) {
      expect(fallen.world.people[id]).toBeUndefined();
      expect(fallen.world.politicians[id]).toBeUndefined();
      expect(fallen.world.departed[id].fate).toBe('killed');
      expect(Object.values(fallen.world.markets).some((m) => m.ownerId === id)).toBe(false);
    }
    expect(fallen.world.councils[townId].councillors).toEqual([PLAYER_ID]);
    expect(fallen.world.people[PLAYER_ID]).toEqual(world.people[PLAYER_ID]);
    expect(Object.keys(fallen.world.markets)).toEqual(Object.keys(world.markets));
    expect(totalMoney(fallen.world)).toBe(totalMoney(world));
    expect(checkWorld(fallen.world)).toEqual(checkWorld(world));
    expect(bringDownTownHall(fallen.world, fallen.story).dead).toEqual([]);
    expect(endIfInterrupted(fallen.story).chapter).toBe(6);
  });

  it('the seats stay empty until the town votes, then fill, and Town Hall is rebuilt; the world stays sound throughout', () => {
    const fallen = bringDownTownHall(councillorOf('millwick'), takeSide(atTheBack('millwick'), 'gang'));
    let world = fallen.world;
    let filledOn: number | null = null;
    while (townHallState(fallen.story, world.day) === 'ruins') {
      const voted = world.day;
      world = endDay(world).world;
      expect(checkWorld(world), `day ${world.day}`).toEqual([]);
      if (filledOn === null && (world.councils.millwick.councillors ?? []).some((id) => id !== PLAYER_ID)) filledOn = voted;
    }
    expect(filledOn).toBe(world.day - 1);
  }, 120_000);

  it('a town with no politicians but the player still has someone to hold hostage', () => {
    const world = councillorOf('millwick');
    const alone = { ...world, politicians: { [PLAYER_ID]: world.politicians[PLAYER_ID] }, councils: { ...world.councils, millwick: { ...world.councils.millwick, councillors: [PLAYER_ID] } } };
    expect(nextTownHallScene(alone, atTheBack('millwick'), DEFAULT_PLAYER, there)?.actorIds).toContain(SPARE_POLITICIAN.id);
  });
});
