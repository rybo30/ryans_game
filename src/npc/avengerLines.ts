/** What's said when a dead person's friend finds the player (simulation/avengers.ts). Whoever turns up plays the part. No Phaser code. */

import type { ChoiceOption } from '../dialogue/Conversation';
import type { Avenger } from '../simulation/avengers';
import { PLAYER_ID } from '../simulation/people';
import type { WorldState } from '../simulation/world';

const hirerOf = (world: WorldState, a: Avenger) => (a.hirerId === PLAYER_ID ? 'me' : (world.people[a.hirerId]?.name ?? 'somebody who’s dead now'));

/** On their way over. */
export const COMING: readonly string[] = ['There you are.', 'YOU! Stay there! I’ve been rehearsing this!', 'I’ve walked round this town NINE times!'];

export function avengerMenu(world: WorldState, a: Avenger, canFight: boolean): { lines: string[]; choices: ChoiceOption[] } {
  return {
    lines: [`You killed ${a.victim}. ${a.victim} was my FRIEND. We were halfway through a jigsaw.`, 'I know what you are. Everybody does. I only want to know one thing. WHO PAID YOU?'],
    choices: [
      { id: 'avenger:told', label: `“It was ${hirerOf(world, a)}”` },
      { id: 'avenger:silent', label: '“I never talk about work”' },
      ...(canFight ? [{ id: 'avenger:fight', label: '“Make me”' }] : []),
    ],
  };
}

export const AVENGER_SAYS = {
  told: (world: WorldState, a: Avenger) => [`${hirerOf(world, a)}? ${hirerOf(world, a)} sent FLOWERS!`, 'I’ll deal with them. And I’m finishing that jigsaw. It’s going to be the saddest windmill in the world.'],
  silent: ['Fine. FINE. But I’ve got a list now, and it’s just your name. I’ve underlined it.'],
  won: ['Ow! All right! You’re very good at being horrible!', 'I’ll still find out. I’m going to buy a magnifying glass.'],
  beatenOut: (world: WorldState, a: Avenger) => ['NOW will you tell me?', `(You tell them it was ${hirerOf(world, a)}. You also tell them your bank balance and where you hide the biscuits.)`],
} as const;
