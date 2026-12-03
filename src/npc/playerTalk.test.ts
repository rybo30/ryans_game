import { describe, expect, it } from 'vitest';
import { PLAYER_ID } from '../simulation/people';
import { askForJob, withPlayer, type JobRefusal } from '../simulation/playerActions';
import { tutorialWorld } from '../simulation/tutorialWorld';
import { hiringLine, WORK_RULES } from '../simulation/workSimulation';
import type { WorldState } from '../simulation/world';
import { jobReplyLines, leaveReplyLines, NEVER_MIND, playerTalkChoices, readPlayerTalkChoice } from './playerTalk';

const world = withPlayer(tutorialWorld(1));
const shopId = Object.keys(world.markets)
  .sort()
  .find((id) => world.markets[id].kind === 'shop')!;
const ownerId = world.markets[shopId].ownerId;

/** The world with that shop hiring, and the player working there. */
function workingThere(): WorldState {
  const shop = { ...world.markets[shopId], wrecked: false, workers: [], profitHistory: Array(WORK_RULES.profitDaysRemembered).fill(hiringLine() * 3) };
  const people = { ...world.people };
  for (const w of world.markets[shopId].workers) people[w.personId] = { ...people[w.personId], role: 'unemployed' };
  return askForJob({ ...world, people, markets: { ...world.markets, [shopId]: shop } }, shopId).world;
}

describe('what the player can do with someone', () => {
  it('a business owner can be asked for work, or not', () => {
    const choices = playerTalkChoices(world, ownerId);
    expect(choices.map((c) => readPlayerTalkChoice(c.id))).toContainEqual({ kind: 'ask-job', marketId: shopId });
    expect(choices.at(-1)).toEqual({ id: NEVER_MIND, label: 'Never mind' });
  });

  it("the player's boss can be told they're leaving", () => {
    const choices = playerTalkChoices(workingThere(), ownerId);
    expect(choices.map((c) => readPlayerTalkChoice(c.id))).toContainEqual({ kind: 'leave-job', marketId: shopId });
    expect(choices.map((c) => readPlayerTalkChoice(c.id))).not.toContainEqual({ kind: 'ask-job', marketId: shopId });
  });

  it('someone who owns nothing has nothing to offer', () => {
    const nobody = Object.keys(world.people).find((id) => id !== PLAYER_ID && !Object.values(world.markets).some((m) => m.ownerId === id))!;
    expect(playerTalkChoices(world, nobody)).toEqual([]);
  });

  it("other choices (a starter creature, a menu) aren't read as the player's", () => {
    expect(readPlayerTalkChoice('fire-starter')).toBeNull();
    expect(readPlayerTalkChoice('cancel')).toBeNull();
  });
});

describe('what owners say', () => {
  it('a hire names the wage', () => {
    expect(jobReplyLines({ hired: true, wage: 9 }, shopId)[0]).toContain('9 coins a day');
  });

  it('every refusal has an answer', () => {
    const reasons: JobRefusal[] = ['works-here', 'owns-it', 'jailed', 'notorious', 'wrecked', 'no-room', 'no-work', 'too-new', 'just-hired', 'not-earning'];
    for (const reason of reasons) expect(jobReplyLines({ hired: false, reason }, shopId)[0].length).toBeGreaterThan(0);
    expect(leaveReplyLines().length).toBeGreaterThan(0);
  });
});
