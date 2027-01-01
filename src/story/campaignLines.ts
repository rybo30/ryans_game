/**
 * The dialogue for Chapter 10's town-by-town campaign (campaign.ts). Claude's
 * first draft, for Ryan to rewrite: change any line here and it changes in
 * the game. Real people play the parts, so nobody is ever "he" or "she".
 *
 * Placeholders: `{a}` and `{b}` (the two sides), `{town}`, `{coins}`,
 * `{rival}` (and `{they}` `{them}` `{their}`), `{name}` (the player),
 * `{likesA}` and `{likesB}` (how many people like each side).
 */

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

export const FIRST_RIDE = "Six towns, love, and every one's got a problem. Sort it out, then have it out with {rival} in front of everybody. The locals ask the questions!";
export const NEXT_RIDE = 'Where to, love? Wherever we go, {rival} will turn up. It’s the smell of a crowd.';
export const LAST_RIDE = "That's every town spoken for! Now for the capital, and the Great Debate. It's five questions about the WHOLE county, so press T and have a read first.";
export const CAMPAIGN_DRIVING = 'Tuppence drives with one hand and throws leaflets with the other. Some of them are menus.';
export const SETTLE_PROMPT = 'Decide what to tell the town';
export const TOWN_DEBATE_PROMPT = 'Start the town debate';

// --- how it went ---

export const OUTCOME_NOTICE = {
  won: '{town} is with you! That’s about {votes} votes.',
  split: '{town} is in two minds. Nobody wins it.',
  lost: '{town} has gone right off you. That’s about {votes} votes for {rival}.',
} as const;
/** After the problem, by how it went: what the town thinks, and what the player needs from the debate. */
export const SOLVED_NOTICE = {
  won: '{town} likes what you did. Now {rival} wants a debate: 1 right answer out of 3 wins the town.',
  split: '{town} isn’t sure about you. Now {rival} wants a debate: 2 right answers out of 3 win the town.',
  lost: '{town} is furious with you. Now {rival} wants a debate: only 3 right answers out of 3 win the town.',
} as const;
export const READ_UP = 'The locals will ask about {town}. Press T to read up on it, then come back here to start.';

// --- the town debates ---

/** One opening for each of the six. `a` is whoever had the problem. */
export const TOWN_DEBATE_OPENS: readonly (readonly { speaker: 'a' | 'rival' | 'player'; text: string }[])[] = [
  [
    { speaker: 'a', text: 'Everybody shush! They’re going to argue, and it’s FREE!' },
    { speaker: 'rival', text: 'I LOVE it here in... *looks at hand* ...{town}!' },
    { speaker: 'player', text: 'You wrote it on your hand.' },
  ],
  [
    { speaker: 'rival', text: 'People of {town}! I’m one of you! I’ve been here since lunch!' },
    { speaker: 'a', text: 'Then you’ll know all about the place. We’ve got questions.' },
    { speaker: 'rival', text: 'Oh. Questions. Lovely.' },
  ],
  [
    { speaker: 'a', text: 'Welcome to the {town} debate! We couldn’t get a stage, so please stand on this crate.' },
    { speaker: 'rival', text: 'Why do I have to share a crate?' },
    { speaker: 'a', text: 'It’s a small crate, and a small town. First question!' },
  ],
  [
    { speaker: 'rival', text: 'I’ve brought free hats! They say “{town}”! Nearly. There’s a spelling mistake.' },
    { speaker: 'a', text: 'We don’t want hats. We want ANSWERS. ...I’ll take one hat.' },
    { speaker: 'player', text: 'Ask away.' },
  ],
  [
    { speaker: 'a', text: 'The last politician who came to {town} was lost. They asked for directions and left.' },
    { speaker: 'rival', text: 'I’m not lost! I’m here on purpose! Which way’s the capital?' },
    { speaker: 'player', text: 'I’ll stay as long as you like.' },
  ],
  [
    { speaker: 'rival', text: 'I’ve done five of these. I’ve lost my voice, my notes and one shoe.' },
    { speaker: 'a', text: 'You’ll fit right in. {town} found a shoe this morning.' },
    { speaker: 'player', text: 'Let’s hear the questions.' },
  ],
];

/** What the locals ask about. */
export type LocalTopic = 'people' | 'found' | 'gang' | 'businesses' | 'need' | 'homeless' | 'police' | 'wage';
/** Two ways to ask each, so a topic never sounds the same twice running. */
export const LOCAL_ASKS: Readonly<Record<LocalTopic, readonly [string, string]>> = {
  people: ['How many of us live in {town}? And count me TWICE, I’ve had a big lunch.', 'If everyone in {town} came round for tea, how many cups would I need?'],
  found: ['I need directions. Which of these have we actually GOT in {town}?', 'My cousin’s visiting. Which of these can I show off in {town}?'],
  gang: ['How many gang members live in {town}? I’m asking for a friend. The friend is my window.', 'Somebody took my gate. How many gang members in {town} do I need to ask?'],
  businesses: ['How many businesses are there in {town}? I’ve been banned from most of them.', 'I want to work everywhere in {town}, once. How many businesses is that?'],
  need: ['What does {town} need most? And don’t say “a statue of me”.', 'You’ve got one thing to fix in {town}. What’s our biggest problem?'],
  homeless: ['How many people in {town} have nowhere to live?', 'I’m knitting a blanket for everyone in {town} without a home. How many is that?'],
  police: ['How many police live in {town}? Hypothetically. While I hold this bag.', 'I’d like to thank every police officer in {town}. How many cards do I buy?'],
  wage: ['What’s the average wage a day in {town}? Mine’s an insult, so leave me out.', 'If I got an average job in {town}, how many coins a day would I be moaning about?'],
};
export const NEEDS = { gangs: 'Fewer gangs', homes: 'More homes', jobs: 'More jobs' } as const;

/** After a right answer: what the rival had said. */
export const RIVAL_FUMBLES: readonly string[] = [
  'RIGHT! {rival} had said “lots”.',
  'That’s it! {rival} asks to phone a friend. The friend hangs up.',
  'Correct! {rival} says it was on the tip of {their} hat.',
  'Yes! {rival} wrote down “Tuesday”.',
  'Spot on! {rival} blames the wind.',
  'RIGHT! {rival} demands a recount of a number.',
  'Got it! {rival} says {they} knew that, and turns purple.',
  'Correct! {rival} is reading {their} notes upside down.',
  'Yes! Somebody throws you a sandwich. It’s a compliment.',
];
/** After a wrong one. */
export const RIVAL_SCORES: readonly string[] = [
  'No! It’s {answer}. {rival} got it by reading it off a sign behind you.',
  'Wrong! It’s {answer}. {rival} takes a bow, and then another one.',
  'It’s {answer}. {rival} guessed it, and is as surprised as anyone.',
  'No, it’s {answer}. Somebody boos. It’s a very small child.',
  'It’s {answer}! {rival} does a little dance. Nobody asked for it.',
  'Not even close: {answer}. {rival} winks at a lamp post.',
];
export const TOWN_DEBATE_ENDS = {
  won: ['{right} out of 3! We’ve made our minds up. {town} is voting for {name}!', 'That’s {right} out of 3! {name} for President! Put {rival} back where you found {them}!'],
  split: ['{right} out of 3. Half of us like you, half of us like {rival}, and I like lunch.', 'Only {right} out of 3. We’ll have to argue about it until the vote.'],
  lost: ['{right} out of 3? {town} is going with {rival}. It’s the hair, mostly.', '{right} out of 3. Sorry. {rival} knows nothing either, but {they} waved.'],
} as const;
export const CROWD_NOTICE = { up: '{count} people in the crowd like you more.', down: '{count} people in the crowd like you less.' } as const;

// --- the Great Debate, in the capital ---

export const DEBATE_OPENS: readonly { speaker: 'chief' | 'rival' | 'player'; text: string }[] = [
  { speaker: 'chief', text: 'Welcome to the GREAT Debate! No biting. That one’s for you, {rival}.' },
  { speaker: 'rival', text: 'Anybody can learn one little town. {name} doesn’t know the first thing about the COUNTY!' },
  { speaker: 'player', text: 'Ask me anything.' },
  { speaker: 'chief', text: 'Lovely. Five questions, about the whole county. Everyone’s listening. Even the pigeons.' },
];
export const RIGHT_ANSWER: readonly string[] = ['The Chief checks. That’s RIGHT! {rival} eats {their} notes.', 'Correct! Somebody throws a flower. It’s still in the pot.', 'Right again! {rival} asks for a chair.', 'YES! {rival} asks for a bigger chair, to hide behind.', 'CORRECT! The pigeons are on their feet!'];
export const WRONG_ANSWER: readonly string[] = ['No! It’s {answer}. {rival} laughs so hard a badge comes off.', 'Wrong! It’s {answer}. A pigeon leaves.', 'No, it’s {answer}. Somewhere, a baby boos.', 'Oh dear. It’s {answer}. {rival} is signing autographs.', 'No! It’s {answer}. The Chief has to sit down.'];
export const DEBATE_ENDS = {
  won: 'Three cheers for {name}! {right} out of 5! That’s about {votes} capital votes for you.',
  lost: 'Only {right} out of 5. The capital’s going with {rival}: that’s about {votes} votes. Not one answer from {them} all night, but SUCH confidence.',
} as const;
