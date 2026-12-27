/**
 * The dialogue for Chapter 10's town-by-town campaign (campaign.ts). Claude's
 * first draft, for Ryan to rewrite: change any line here and it changes in
 * the game. Real people play the parts, so nobody is ever "he" or "she".
 *
 * Placeholders: `{a}` and `{b}` (the two sides), `{town}`, `{coins}`,
 * `{rival}` (and `{they}` `{them}` `{their}`), `{name}` (the player),
 * `{likesA}` and `{likesB}` (how many people like each side).
 */

import type { StoryCharacter } from './chapter4Lines';

export type ProblemId = 'homeless' | 'squeeze' | 'strike' | 'boycott' | 'smear' | 'feud';
export interface CampaignLine {
  speaker: 'a' | 'b' | 'player';
  text: string;
}

/**
 * What an answer does:
 * - pay: the player's coins go to side a (or for shopping, to the shop). Always wins the town.
 * - press: lean on b. It works if b loses their nerve easily, which their own lines give away.
 * - side: back b, who's grateful in coins. Loses the town.
 * - gamble: a promise. Half the time people believe it.
 * - honest: own up. It works if there isn't much to own up to (notoriety).
 * - judge-a, judge-b: say who's right. The town agrees if it likes them better.
 * - fight: the player's creatures against the gang's.
 * - buy-off: pay b to stop. Nobody loves it, nobody hates it.
 */
export type AnswerKind = 'pay' | 'press' | 'side' | 'gamble' | 'honest' | 'judge-a' | 'judge-b' | 'fight' | 'buy-off';
export interface Answer {
  kind: AnswerKind;
  label: string;
  /** What's said if it goes well, and if it doesn't (missing: it can't go the other way). */
  good: CampaignLine;
  bad?: CampaignLine;
}
export interface Problem {
  title: string;
  /** Side a, outside the first place. */
  opening: readonly CampaignLine[];
  /** Side b, outside the second. */
  other: readonly CampaignLine[];
  /** Said by b at the end of that: one or the other, by how easily they lose their nerve. The player's clue. */
  timid?: string;
  bold?: string;
  ask: string;
  answers: readonly Answer[];
}

export const PROBLEMS: Readonly<Record<ProblemId, Problem>> = {
  strike: {
    title: 'a strike',
    opening: [
      { speaker: 'a', text: 'What do we want? MORE PAY! When do we want it? Before the end of my shift!' },
      { speaker: 'player', text: "I'm running for President. What's wrong?" },
      { speaker: 'a', text: "{b} says there's no money. {b} said it while eating a cake with a sparkler in it." },
      { speaker: 'a', text: 'Go and hear it for yourself. Then tell {town} whose side you’re on.' },
    ],
    other: [
      { speaker: 'b', text: 'More pay? They get a chair! Some of them get the WHOLE chair!' },
      { speaker: 'player', text: "And the cake with the sparkler?" },
    ],
    timid: "That was a SMALL cake! Is everyone angry? How angry? Are they coming HERE? *sweats*",
    bold: "Best cake I've ever had. I'll wait. I've got nine more of them.",
    ask: 'What do you tell them?',
    answers: [
      { kind: 'pay', label: 'Pay the difference yourself', good: { speaker: 'a', text: "You paid it YOURSELF? Out of your OWN pocket? Everyone, this one's got a pocket!" } },
      { kind: 'press', label: 'Tell {b} to pay up, or else', good: { speaker: 'b', text: 'All right! ALL RIGHT! They can have more pay! They can have the CAKE!' }, bad: { speaker: 'b', text: 'Or else what? *lights another sparkler* The strike goes on, and so does the party.' } },
      { kind: 'side', label: 'Send the staff back to work', good: { speaker: 'b', text: "Wonderful! Here's a little something. It's NOT a bribe, it's a thank-you with coins in." } },
    ],
  },
  boycott: {
    title: 'a boycott',
    opening: [
      { speaker: 'a', text: "Don't go in there! We're not buying anything until prices come down!" },
      { speaker: 'a', text: "{b} charged me for LOOKING. I looked twice. I'm nearly ruined." },
      { speaker: 'player', text: "I'll have a word with {b}." },
      { speaker: 'a', text: "Have a few. Those are the only things left in {town} that are free." },
    ],
    other: [
      { speaker: 'b', text: 'My prices are perfectly fair! The air in here is included!' },
      { speaker: 'player', text: "There's nobody in your shop." },
    ],
    timid: "I KNOW! It's so quiet! I've started talking to the till! It's started talking BACK!",
    bold: "Yes, and isn't it tidy? I could do this for a year.",
    ask: 'What do you tell everyone?',
    answers: [
      { kind: 'pay', label: "Pay for everyone's shopping", good: { speaker: 'a', text: 'Free shopping! From a POLITICIAN! I’m framing this onion.' } },
      { kind: 'press', label: 'Tell {b} to drop the prices', good: { speaker: 'b', text: 'Down! They’re coming down! Just send somebody in! ANYBODY!' }, bad: { speaker: 'b', text: 'No. Good day. That’ll be two coins for the conversation.' } },
      { kind: 'side', label: 'Tell everyone to stop moaning and shop', good: { speaker: 'b', text: "At last, a candidate who understands business! Take this envelope. Don't open it near a policeman." } },
    ],
  },
  squeeze: {
    title: 'a gang',
    opening: [
      { speaker: 'a', text: "Shh! Pretend you're buying something! They're WATCHING!" },
      { speaker: 'a', text: "It's the gang. They want money or they'll break my windows. I've started leaving the windows open, to confuse them." },
      { speaker: 'player', text: 'Who do I talk to?' },
      { speaker: 'a', text: "{b}. You can't miss {b}. {b} will be the one breaking something." },
    ],
    other: [
      { speaker: 'b', text: "We're not a gang. We're a neighbourhood watch. We watch the neighbourhood, and then we rob it." },
      { speaker: 'b', text: "But we're big fans of democracy. How much of it have you got on you?" },
    ],
    ask: 'What do you do about the gang?',
    answers: [
      { kind: 'fight', label: 'Fight them, here and now', good: { speaker: 'b', text: 'Ow! All right! We’ll go and watch a DIFFERENT neighbourhood!' }, bad: { speaker: 'b', text: 'And THAT is what we call a landslide.' } },
      { kind: 'buy-off', label: 'Pay them to leave the shops alone', good: { speaker: 'b', text: "Pleasure doing politics with you. We'll stop. For a bit. Ish." } },
      { kind: 'side', label: 'Look the other way, for a cut', good: { speaker: 'b', text: "Now THAT'S a politician! Here's your share. Mind the glass." } },
    ],
  },
  homeless: {
    title: 'nowhere to live',
    opening: [
      { speaker: 'a', text: 'Welcome to my house! Mind the... well, all of it. It’s a pavement.' },
      { speaker: 'a', text: "I had a flat. The rent went up. Now I've got a really good view of where I used to live." },
      { speaker: 'player', text: "Who's supposed to help?" },
      { speaker: 'a', text: '{b}. On the council. They sent me a leaflet about it. I’m wearing it.' },
    ],
    other: [
      { speaker: 'b', text: 'Homelessness is our top priority! It’s right here on the list, under the statue of me.' },
      { speaker: 'player', text: 'How far under?' },
    ],
    timid: "Quite far? Please don't tell the papers. I've got a very sensitive stomach, and a very sensitive majority.",
    bold: "It's a tall statue. Next question.",
    ask: 'What do you promise {town}?',
    answers: [
      { kind: 'pay', label: 'Pay for a roof yourself', good: { speaker: 'a', text: 'A roof? With an INSIDE? I’m voting for you. I’m voting for you TWICE, if nobody’s looking.' } },
      { kind: 'press', label: 'Tell {b} to melt down the statue', good: { speaker: 'b', text: 'Not the statue! ...Fine. FINE. Homes first. But I’m keeping the head.' }, bad: { speaker: 'b', text: 'Security! Oh. The statue IS security. Well, please leave anyway.' } },
      { kind: 'gamble', label: 'Promise everyone a free house', good: { speaker: 'a', text: 'A free HOUSE! For EVERYONE! Nobody who says it that loudly could be lying!' }, bad: { speaker: 'a', text: "{rival} promised us free houses this morning. With a pool. We've heard it, thanks." } },
      { kind: 'side', label: 'Praise {b}’s excellent statue', good: { speaker: 'b', text: 'You have such TASTE! Do accept this donation from the statue fund.' } },
    ],
  },
  smear: {
    title: 'a nasty rumour',
    opening: [
      { speaker: 'a', text: "It's YOU! Hide the ducks! Everybody hide your DUCKS!" },
      { speaker: 'player', text: 'What? Why?' },
      { speaker: 'a', text: "{b} told us all about it! You bought a pond, and then you ate EVERYTHING in it! With a SPOON!" },
      { speaker: 'player', text: "I'm going to have a word with {b}." },
    ],
    other: [
      { speaker: 'b', text: "Oh! It's you. I only said what I saw. Which was {rival}. Handing me some coins." },
      { speaker: 'player', text: 'You made it up about the ducks?' },
    ],
    timid: "I'm so sorry! I don't even know what a duck IS! Please don't set anything on me!",
    bold: "It's a free county. I might remember a swan next. Swans cost extra.",
    ask: 'How do you clear your name?',
    answers: [
      { kind: 'pay', label: 'Hold a free duck supper, with no ducks', good: { speaker: 'a', text: 'You fed the whole street, and the ducks were GUESTS! I take it all back!' } },
      { kind: 'press', label: 'Make {b} tell the truth', good: { speaker: 'b', text: 'It was a LIE! {rival} paid me! The ducks are FINE! They send their regards!' }, bad: { speaker: 'b', text: 'Everyone! {name} is THREATENING me! Just like with the DUCKS!' } },
      { kind: 'honest', label: 'Tell them everything you HAVE done', good: { speaker: 'a', text: "That's IT? That's all you've done? I've done worse than that on a Tuesday." }, bad: { speaker: 'a', text: "That took forty minutes. I'd honestly forgotten about the ducks by the end. I wish it HAD been ducks." } },
    ],
  },
  feud: {
    title: 'a feud',
    opening: [
      { speaker: 'a', text: '{b} stole the good spot at the market! I’ve stood there for YEARS! There’s a dent!' },
      { speaker: 'a', text: 'Half the town’s with me. Well. {likesA} people really like me. I asked. I made a chart.' },
      { speaker: 'player', text: "I'd better hear the other side." },
    ],
    other: [
      { speaker: 'b', text: 'Stole it? {a} was on HOLIDAY! You can’t reserve a market with a towel!' },
      { speaker: 'b', text: 'And I’ve got {likesB} people who like me. No chart. I’m not a maniac.' },
    ],
    ask: '{town} wants a decision. Who gets the good spot?',
    answers: [
      { kind: 'judge-a', label: '{a} gets the spot', good: { speaker: 'a', text: 'JUSTICE! Everyone’s cheering! Even the towel!' }, bad: { speaker: 'b', text: 'Did you hear that booing? That was for YOU. I’ve got more friends than a chart has.' } },
      { kind: 'judge-b', label: '{b} gets the spot', good: { speaker: 'b', text: 'Ha! And everyone agrees! In your FACE, towel!' }, bad: { speaker: 'a', text: 'Hear that booing? I’m adding it to the chart. It’s going to need a bigger chart.' } },
      { kind: 'pay', label: 'Buy them a second good spot', good: { speaker: 'a', text: 'TWO good spots? Why has nobody ever thought of that? You should be President!' } },
    ],
  },
};

// --- the van ---

export const FIRST_RIDE = "Six towns, love, and {rival} wants every one. Win them over and they'll vote your way. Whenever you finish with one, {rival} takes the next on {their} list. Unless we get there first!";
export const NEXT_RIDE = '{rival} is off to {town} next. Where to, love?';
export const LAST_RIDE = "That's every town spoken for! Now for the capital. {rival} has challenged you to a debate about the county. (Press T first, and read up on the towns. They'll ask.)";
export const CAMPAIGN_DRIVING = 'Tuppence drives with one hand and throws leaflets with the other. Some of them are menus.';
export const SETTLE_PROMPT = 'Decide what to tell the town';
export const HEAVIES_PROMPT = "Deal with your rival's helpers";

// --- heavies ---

export const HEAVIES: readonly StoryCharacter[] = [
  { id: 'story-heavy-clip', name: 'Clip', occupation: 'Campaign volunteer', appearance: { skin: 0xe0ac69, hair: 0x1c1a19, shirt: 0xb3364a, legs: 0x1c1c22 } },
  { id: 'story-heavy-board', name: 'Board', occupation: 'Also a volunteer', appearance: { skin: 0x8d5524, hair: 0xa8432a, shirt: 0xb3364a, legs: 0x1c1c22, hairStyle: 'mohawk' } },
];
export const HEAVIES_ARRIVE: readonly { speaker: 0 | 1 | 'player'; text: string }[] = [
  { speaker: 0, text: "Sorry, {town}'s taken. {rival} is on {their} way with free hats." },
  { speaker: 1, text: "We're volunteers. We volunteered to hit people." },
  { speaker: 'player', text: "Then I'll wait here for {them}." },
];
export const HEAVIES_ASK = "You're not on the list. And we've got creatures, and you've got a face. (Your creatures will be healed first. Lose, and {rival} takes {town}.)";
export const HEAVIES_BEATEN = 'Ow! Fine! Keep the town! And tell {them} we want PAYING for this. And a hat.';
export const HEAVIES_WON = "Off you go! {rival}'s car is just parking. {town} loves {them} already. It's the hats.";

// --- how it went ---

export const OUTCOME_NOTICE = {
  won: '{town} is with you! That’s about {votes} votes.',
  split: '{town} is in two minds. Nobody wins it.',
  lost: '{town} has gone right off you. That’s about {votes} votes for {rival}.',
} as const;
export const RIVAL_TAKES: readonly string[] = ['{rival} has taken {town}, with free hats.', '{rival} kissed every baby in {town}, and won it. Some of the babies were forty.', '{rival} has won {town}, by promising to rename it after everyone.'];

// --- the debate ---

export const DEBATE_OPENS: readonly { speaker: 'chief' | 'rival' | 'player'; text: string }[] = [
  { speaker: 'chief', text: 'Welcome to the Great Debate! No biting. That one’s for you, {rival}.' },
  { speaker: 'rival', text: 'My opponent doesn’t know this county at ALL. I doubt {name} could tell you ONE thing about it.' },
  { speaker: 'player', text: 'Ask me anything.' },
  { speaker: 'chief', text: 'Lovely. Three questions. The whole capital’s listening. Even the pigeons.' },
];
export const RIGHT_ANSWER: readonly string[] = ['The Chief checks. That’s RIGHT! {rival} eats {their} notes.', 'Correct! Somebody throws a flower. It’s still in the pot.', 'Right again! {rival} asks for a chair.'];
export const WRONG_ANSWER: readonly string[] = ['No! It’s {answer}. {rival} laughs so hard a badge comes off.', 'Wrong! It’s {answer}. A pigeon leaves.', 'No, it’s {answer}. Somewhere, a baby boos.'];
export const DEBATE_ENDS = {
  won: 'Three cheers for {name}! {right} out of 3! That’s about {votes} capital votes for you.',
  lost: 'Only {right} out of 3. The capital’s going with {rival}: that’s about {votes} votes. {they} didn’t answer any at all, but {they} did it with CONFIDENCE.',
} as const;
