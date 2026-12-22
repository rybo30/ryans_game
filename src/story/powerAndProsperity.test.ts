import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAYER } from '../player/character';
import { PLAYER_ID } from '../simulation/people';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState, type WorldState } from '../simulation/world';
import { OLD_CATCHER } from './chapter4Lines';
import { CHAPTER_4_BEATS, CHAPTER_5_TOWN_KEY, chapter4Objective, checkChapter4End, nextRumourScene, placesOwned, playedChapter4Scene, PLACES_NEEDED } from './powerAndProsperity';
import { newStory, type StoryState } from './storyState';

function inChapter4(): StoryState {
  return { ...newStory(), chapter: 4 };
}

const base = withPlayer(createWorldState(7), 'millwick');

/** The world with the player owning the first `n` businesses (by id). */
function owning(world: WorldState, n: number): WorldState {
  const ids = Object.keys(world.markets).sort().slice(0, n);
  return { ...world, markets: { ...world.markets, ...Object.fromEntries(ids.map((id) => [id, { ...world.markets[id], ownerId: PLAYER_ID }])) } };
}

/** The world with the player holding a seat in these towns. */
function seated(world: WorldState, towns: string[]): WorldState {
  const councils = { ...world.councils };
  for (const t of towns) councils[t] = { ...councils[t], councillors: [...(councils[t].councillors ?? []), PLAYER_ID] };
  return { ...world, councils, politicians: { ...world.politicians, [PLAYER_ID]: { id: PLAYER_ID, offers: {} } } };
}

describe('Chapter 4: Power and Prosperity', () => {
  it('counts each place the player owns once: a business and the building it stands in are one place', () => {
    const one = owning(base, 1);
    const market = Object.values(one.markets).find((m) => m.ownerId === PLAYER_ID)!;
    const both = { ...one, property: { ...one.property, [market.buildingId]: { ...(one.property[market.buildingId] ?? {}), ownerId: PLAYER_ID } } } as WorldState;
    expect(placesOwned(one)).toBe(1);
    expect(placesOwned(both)).toBe(1);
    expect(placesOwned(owning(base, 3))).toBe(3);
  });

  it('shows the goal and how far along the player is, only in Chapter 4', () => {
    expect(chapter4Objective(base, newStory())).toBeNull();
    expect(chapter4Objective(base, inChapter4())?.text).toContain(`0/${PLACES_NEEDED}`);
    expect(chapter4Objective(seated(owning(base, 2), ['millwick']), inChapter4())?.text).toMatch(/seat in Millwick ✓ · 2\/3/);
  });

  it('the old catcher tells the rumour once the player owns a business, once', () => {
    const story = inChapter4();
    const nearest = () => 'millwick/building-10-10';
    expect(nextRumourScene(base, story, DEFAULT_PLAYER, nearest)).toBeNull();
    const scene = nextRumourScene(owning(base, 1), story, DEFAULT_PLAYER, nearest)!;
    expect(scene.beatId).toBe(CHAPTER_4_BEATS.rumour);
    expect(scene.actorIds).toEqual([OLD_CATCHER.id]);
    for (const line of scene.lines) expect(line.text).not.toMatch(/[{}]/);
    expect(nextRumourScene(owning(base, 1), playedChapter4Scene(story, scene), DEFAULT_PLAYER, nearest)).toBeNull();
  });

  it('ends with one seat and 3 places, both at once, and remembers the seat for Chapter 5', () => {
    const story = inChapter4();
    expect(checkChapter4End(owning(base, 3), story)).toBe(story);
    expect(checkChapter4End(seated(owning(base, 2), ['millwick']), story)).toBe(story);
    // (With two seats, the player is still choosing which to keep.)
    expect(checkChapter4End(seated(owning(base, 3), ['millwick', 'crestview']), story)).toBe(story);
    const ended = checkChapter4End(seated(owning(base, 3), ['millwick']), story);
    expect(ended.chapter).toBe(5);
    expect(ended.choices[CHAPTER_5_TOWN_KEY]).toBe('millwick');
    expect(checkChapter4End(seated(owning(base, 3), ['millwick']), newStory())).toEqual(newStory());
  });
});
