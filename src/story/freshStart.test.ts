import { describe, expect, it } from 'vitest';
import { conversationFor, starterChosenLines } from '../npc/npc';
import { NPCS } from '../npc/npcs';
import { anotherStarter, createPlayerState } from '../player/playerState';
import { withPlayer } from '../simulation/playerActions';
import { createWorldState } from '../simulation/world';
import { died, freshStartObjective, hasFreshStarter, isDead, wantsStarter, wokeUp } from './freshStart';
import { newStory, nextChapter, parseStory } from './storyState';

describe('dying to an assassin', () => {
  const story = { ...nextChapter(nextChapter(nextChapter(newStory()))), done: ['a-beat'] };
  const world = withPlayer(createWorldState(1), 'millwick');

  it('goes from dead, to waking up, to a new starter, through a save at any point, with the story where it was', () => {
    const load = (s: typeof story) => parseStory(JSON.parse(JSON.stringify(s)));
    const dead = load(died(story));
    expect([isDead(dead), wantsStarter(dead)]).toEqual([true, false]);
    const awake = load(wokeUp(dead));
    expect([isDead(awake), wantsStarter(awake)]).toEqual([false, true]);
    expect(freshStartObjective(world, awake)!.targets).toMatchObject([{ personId: 'marta' }]);
    const done = load(hasFreshStarter(awake));
    expect([isDead(done), wantsStarter(done), freshStartObjective(world, done)]).toEqual([false, false, null]);
    expect([done.chapter, done.done]).toEqual([4, ['a-beat']]);
    // And it can happen again.
    expect(isDead(died(done))).toBe(true);
  });

  it('gets Marta’s offer even with a Legendary kept, and the starter goes in front', () => {
    const marta = NPCS.find((n) => n.id === 'marta')!;
    const kept = { ...createPlayerState(), party: [{ speciesId: 'abyssaur', level: 50, attack: 50, health: 50 }] };
    const talk = conversationFor(marta, { timesTalkedTo: 5 }, kept, null, { homeless: true, freshStart: true });
    expect(talk.choices).toHaveLength(3);
    expect(talk.lines[0]).toContain('dead');
    expect(conversationFor(marta, { timesTalkedTo: 5 }, kept, null, { homeless: true }).choices).toEqual([]);
    expect(starterChosenLines(marta.starterOffer!, 'rhino', true)[0]).toContain('Rhino');
    expect(anotherStarter(kept, 'rhino').party.map((c) => c.speciesId)).toEqual(['rhino', 'abyssaur']);
  });
});
