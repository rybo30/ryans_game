/**
 * What the mob says (simulation/uprising.ts). The parts are whoever turns
 * up, so nothing here names anybody or gives them a gender. In the lines
 * `{owned}` is how many businesses the player has, `{percent}` their share
 * of them all, `{player}` the player's name and `{business}` a business of
 * theirs. No Phaser code here.
 */

import { UPRISING_RULES } from '../config/economy';
import type { ChoiceOption } from '../dialogue/Conversation';
import { businessWord } from '../simulation/farmSimulation';
import { PLAYER_ID } from '../simulation/people';
import { sharePercent, type Handout } from '../simulation/uprising';
import type { WorldState } from '../simulation/world';
import type { StagedScene } from '../story/martaOpening';

export const UPRISING_SCENE = 'uprising';

/** One visit's lines: the leader's, then the rest in turn, then the leader again. */
const FIRST: readonly string[] = [
  'There you are, {player}. Nobody move! ...That means you. We can move.',
  'You own {owned} businesses. We counted. It took all of us, and we ran out of fingers.',
  'I bought bread from you, with wages from you, to eat in a house I rent. From YOU, probably.',
  'I brought a pitchfork! I also bought it at one of your shops. I kept the receipt.',
  'This county belongs to the people. We are the people. We had a vote on it.',
];
const AGAIN: readonly string[] = [
  'Remember us, {player}? We’re back, and we brought everyone’s cousins.',
  'You still own {percent}% of everything. I looked up “everything”. It’s a LOT.',
  'My creature has been training. It did a push-up. It was very emotional.',
  'I made a banner. It says DOWN WITH. I ran out of banner.',
  'Last chance. We’ve all taken the morning off. From jobs you gave us.',
];
const PROMPT = 'Sign {business} and the rest over to the people who do the work. One coin each. Cash.';

const BEATEN = ['All right, all RIGHT! We’re going!', 'But there are more of us than there are of you. There is one of you. We checked.'];
/** Nobody left standing to fight for the player. */
const NO_FIGHT = ['Fight us with what? They’re all asleep!', '(They wait politely for you to put your fists up. Then they don’t.)'];
const BEATING = [
  '(You are hit with a rolled-up newspaper. Then a baguette. Then a different, harder baguette.)',
  '(Somebody’s grandmother gets you with a handbag. There is a brick in it. She says sorry to the brick.)',
  'Right! Pen! Has anyone got a pen? ...Crayon’s fine.',
];
const SIGNED = ['Oh. We weren’t expecting that. We had a whole song.', 'Well. Thank you. You’re not so bad. Does anyone know how to run a shop?'];

const fill = (world: WorldState, text: string, player: string) => {
  const mine = Object.values(world.markets).filter((m) => m.ownerId === PLAYER_ID);
  const words: Record<string, string> = { player, owned: String(mine.length), percent: String(Math.floor(sharePercent(world))), business: mine.length > 0 ? `the ${businessWord(mine[0].id)}` : 'the lot' };
  return text.replace(/\{(\w+)\}/g, (_, w: string) => words[w]);
};

/** The mob arrives and says its piece. */
export function uprisingScene(world: WorldState, mob: readonly string[], buildingId: string, player: string): StagedScene {
  const lines = world.uprising?.beaten ? AGAIN : FIRST;
  const last = lines.length - 1;
  return {
    beatId: UPRISING_SCENE,
    buildingId,
    actorIds: [...mob],
    lines: lines.map((text, i) => ({ speakerId: i === last ? mob[0] : mob[i % mob.length], text: fill(world, text, player) })),
  };
}

export const demandLine = (world: WorldState, player: string): string => fill(world, PROMPT, player);

/** Sign, or fight, with what each would leave the player. */
export function demandChoices(): ChoiceOption[] {
  return [
    { id: 'uprising:sign', label: `Sign (keep about ${UPRISING_RULES.keepIfSigned}% of all businesses)` },
    { id: 'uprising:refuse', label: `Fight them (lose, and keep about ${UPRISING_RULES.keepIfLost}%)` },
  ];
}

export const beatenLines = (): string[] => [...BEATEN];
export const signedLines = (): string[] => [...SIGNED];
export const beatingLines = (fought: boolean): string[] => [...(fought ? [] : NO_FIGHT), ...BEATING];

/** What was signed away, and to whom, in a sentence or two. */
export function handoutNotice(world: WorldState, { given, event }: Handout): string {
  if (given.length === 0) return 'They looked for someone to give your businesses to, and everybody had to be somewhere. They will be back.';
  // (Two of different kinds, if there are.)
  const other = given.find((g) => businessWord(g.marketId) !== businessWord(given[0].marketId));
  const some = [given[0], ...(other ? [other] : [])].map(({ marketId, toId }) => `${world.people[toId].name} has the ${businessWord(marketId)}`);
  const left = Object.values(world.markets).filter((m) => m.ownerId === PLAYER_ID).length;
  return `You signed away ${given.length} ${given.length === 1 ? 'business' : 'businesses'} for a coin each. ${some.join(' and ')}. You have ${left} left.${event.act === 'lost' ? ' They patched up your creatures. They have nothing against your creatures.' : ' Their new owners like you for it.'}`;
}
