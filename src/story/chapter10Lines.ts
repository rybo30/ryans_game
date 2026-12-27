/**
 * The dialogue for Chapter 10 (docs/STORYLINE.md): the election and how it
 * all ends. Claude's first draft, for Ryan to rewrite: change any line here
 * and it changes in the game. Placeholders: `{name}`, `{rival}` (and the
 * rival's `{they}` `{them}` `{their}`), `{backer}`, `{price}`, `{offer}`.
 */

export const DESK_PROMPT = 'Talk to the Police Chief at the election desk';

/** What the Chief says the first time, with the rival looking on. */
export const DESK_FIRST =
  "Election desk! Most votes wins, county-wide. {rival} has copied all your policies, so it's down to who people LIKE. And this list of who's for sale, which I can't officially see.";
export const DESK_AGAIN = "Election desk! I still can't see that list of who's for sale. It's by the biscuits.";

/** Each lot on the list: how it's introduced when the player picks it. */
export const PITCHES: Readonly<Record<string, string>> = {
  wolves: "The Weir Wolves. You flattened them, and they respect that. \"We'll knock on doors. Hard.\"",
  claw: 'Claw & Order. The Duchess sends her regards, and her Terragator. "Precious ADORES canvassing."',
  politicians: "The politicians you rescued. They're endlessly grateful, and also for sale. \"We'd never take a bribe! Call it a gift. A big one.\"",
  squeeze: 'Granny Poppy\'s Squeeze. "You broke my blender, sweetie. For YOU, everything costs double."',
};
/** The Squeeze, once the player has decided what happens to Granny Poppy (ranch.ts). */
export const SQUEEZE_REMEMBER = {
  spared: 'The Squeeze. Granny Poppy is out in the garden, waving. "You let me go, poppet. For YOU, family prices."',
  finished: 'The Squeeze. Nobody offers you a biscuit. There is a very small shrine with a blender on it. "For YOU, everything costs four times over."',
} as const;

export const OUTBID = '{rival} waves a wad of cash. "{offer} coins!" Going once...';
export const RIVAL_FOLDS = '{rival} turns out {their} pockets, finds a badge, and sulks. {backer} will work for YOU. That cost you {price} coins.';
export const LET_GO = '{backer} takes {rival}\'s money and goes off to work for {them}.';

/** Adverts at the desk. */
export const ADVERTS = 'Adverts! People who see them think they like you more than they do. {rival} answers with half of what you spend, for as long as {their} money lasts.';
export const ADVERTS_BOUGHT = 'Your face is on every wall in the county. {coins} coins well spent.';
export const RIVAL_ADVERTS = ' {rival} puts up {coins} coins of posters, mostly over yours.';

/** The count, told as the votes come in. `{result}` is the score. */
export const COUNTING = 'The whole county votes. The Chief counts it twice, because the first time she ate one.';

export interface Chapter10Line {
  speaker: 'player' | 'rival' | 'chief';
  text: string;
}

export const PLAYER_WINS: readonly Chapter10Line[] = [
  { speaker: 'chief', text: "It's {votes} votes to {rivalVotes}! {name} is County President!" },
  { speaker: 'rival', text: "That's not possible! I bought HATS for these people!" },
  { speaker: 'player', text: 'Somebody show me to that machine.' },
  { speaker: 'chief', text: "It's behind the curtains. The big red lever. NOT the other big red lever." },
  { speaker: 'player', text: '*CLUNK*' },
  { speaker: 'chief', text: "It's working! The cloud's turning round! It's blowing right out to sea!" },
  { speaker: 'rival', text: 'I spent everything on this. EVERYTHING. Does anyone have a spare bench?' },
];

export const RIVAL_WINS: readonly Chapter10Line[] = [
  { speaker: 'chief', text: "It's {rivalVotes} votes to {votes}. {rival} is County President. I'm so sorry." },
  { speaker: 'rival', text: 'Thank you, thank you. My first act as President is to do absolutely nothing.' },
  { speaker: 'player', text: "The machine, {rival}! The cloud's nearly at Crestview!" },
  { speaker: 'rival', text: "Crestview's fine! I've told everyone it's a festival. Purple's very festive." },
  { speaker: 'player', text: "They'll all DIE!" },
  { speaker: 'rival', text: 'Yes, and have you SEEN what property costs? Ooh, look. It just went down.' },
];

export const AFTER_WIN =
  "THE END... of the story. You're County President: press G to set special taxes and run again. {rival} has lost everything and is sleeping rough in Tin Street. Go and say hello. The world is yours now, for as long as you like.";
export const AFTER_LOSS =
  "THE END... of the story. The cloud has rolled over {towns}: {dead} people are gone, {survivors} got out, and every building is wrecked. {rival} owns nearly all of it, and is already putting the rent up. Press G to run against {them} next time. The world goes on, for as long as you like.";

/** Captions as the cloud goes: out to sea, or over the towns one by one. */
export const CLOUD_OUT_TO_SEA = 'The cloud shudders, turns round, and blows out to sea. Somewhere, a very surprised whale sneezes.';
export const CLOUD_OVER = ['The cloud reaches {town}. The bunting is up. People are waving at it.', 'Then {town}. Nobody told them either.'] as const;

/** What the rival says when the player finds them in the street afterwards. */
export const RIVAL_BROKE: readonly string[] = [
  "Don't look at me. ...Have you got a sandwich?",
  "I had a five-year plan, {name}. It's now a one-bench plan.",
  "Oh look, it's the President. Spare a coin for a former friend?",
];
export const RIVAL_RICH: readonly string[] = [
  "Terrible tragedy, that cloud. Terrible. Would you like to rent a crater?",
  "I'm not a monster, {name}. Monsters don't get tenants.",
  "I'm rebuilding those towns out of the goodness of my heart. And their savings.",
];
