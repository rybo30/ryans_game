/**
 * Chapter 6's Colosseum dialogue (docs/STORYLINE.md, decided with the user
 * 2026-12-22): the rival beats the player with a juiced creature and brags
 * about it. Claude's first draft, for Ryan to rewrite: change any line here
 * and it changes in the game.
 *
 * Placeholders: chapter2Lines.ts's (`{name}`, `{rival}`, `{they}`...), plus
 * `{researcher}` and `{legend}` (firstLegendary.ts).
 */

export interface ColosseumLine {
  speaker: 'rival' | 'player' | 'researcher';
  text: string;
}

/** At the Colosseum's door, the first time. The fight follows. */
export const CHALLENGE: readonly ColosseumLine[] = [
  { speaker: 'rival', text: "{name}! You came! I've already sold the tickets." },
  { speaker: 'rival', text: "I hear you've caught {legend}. How sweet. I've brought a penguin." },
  { speaker: 'player', text: 'A penguin?' },
  { speaker: 'rival', text: "The Colosseum's vet has patched up your creatures. I don't want to hear any excuses." },
];

/** Back again, after backing down. */
export const CHALLENGE_AGAIN: readonly ColosseumLine[] = [
  { speaker: 'rival', text: 'Back again? The crowd kept your seat warm. They also threw things at it.' },
  { speaker: 'rival', text: 'The vet has seen to your creatures. In you go.' },
];

/** In the ring, as the penguin comes out. The last line is said as it swells up. */
export const JUICING: readonly string[] = [
  "{rival} takes out a crate of Poppy's Secret Juice.",
  'Glug. Glug. Glug. Glug. Burp.',
  'Pelagipenguin is feeling MUCH better!',
];

/** Straight after the loss. */
export const BRAG: readonly ColosseumLine[] = [
  { speaker: 'rival', text: 'Flattened! By a PENGUIN! In front of everyone!' },
  { speaker: 'player', text: "That wasn't a fair fight. You juiced it!" },
  { speaker: 'rival', text: "Of course I juiced it! Black market, finest money can buy. It's why I'm so strong." },
  { speaker: 'rival', text: 'You spent all that time making friends with your creatures. I spent ten minutes in an alley.' },
  { speaker: 'rival', text: "Must dash. They're naming a sandwich after me." },
];

/** The rival gone, the researcher hurries over from the stands, heals everyone, and has a clue. */
export const COMFORT: readonly ColosseumLine[] = [
  { speaker: 'researcher', text: "{name}! I saw everything. I bought a foam finger. I've thrown it away now." },
  { speaker: 'researcher', text: "Hold still, {legend}. There. Everyone's all better. Physically." },
  { speaker: 'researcher', text: 'Penguins are not supposed to be that size. Or that green. Somebody is selling this stuff.' },
  { speaker: 'researcher', text: "{rival} dropped a bottle. It says: 'Poppy's Juice Bar. Totally legal. Do not tell anyone.'" },
  { speaker: 'researcher', text: "It's right here in town. If we find them, we can stop them." },
  { speaker: 'player', text: "We?" },
  { speaker: 'researcher', text: "Well, you'll need someone to hold the bottle." },
];
