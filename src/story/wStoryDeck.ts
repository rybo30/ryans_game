/**
 * The W-shaped subplots themselves (wStory.ts). To add one: write its five beats here and put it in W_STORIES.
 *
 * Text works as in subplotDeck.ts: a part's key in braces is the name of whoever plays it. A line or option with `if` is
 * only there when an earlier beat ended that way, and with `unless` only when none did. How a beat ends if the player
 * leaves it alone (`ignored`) ends the whole story, so its notice says what became of everyone.
 */

import type { WStory } from './wStory';

/** What a sofa, and a contract, cost to settle. */
const SOFA = 20;
const CONTRACT = 30;

const THE_ONE_THAT_GOT_AWAY: WStory = {
  id: 'the-one-that-got-away',
  lead: 'catcher',
  roles: {
    catcher: ['catcher', 'unemployed', 'worker', 'shop-owner'],
    neighbour: ['worker', 'shop-owner', 'unemployed'],
    loser: ['worker', 'catcher', 'unemployed', 'shop-owner'],
    gangster: ['gang-member', 'unemployed', 'worker'],
  },
  beats: [
    // 1. High: a creature is caught.
    {
      id: 'the-catch',
      setting: ['reserve'],
      cast: [
        { key: 'wild', kind: 'creature', at: { x: 1, y: 0 } },
        { key: 'catcher', kind: 'real', at: { x: -1, y: 0 } },
      ],
      lines: [
        { who: 'catcher', text: 'Here, {creature}, {creature}, {creature}...' },
        { who: 'wild', text: '*growls*' },
        { who: 'catcher', text: 'The book says to look bigger than it. *stands on tiptoes*' },
        { who: 'wild', text: '*looks bigger back*' },
        { who: 'catcher', text: 'Would you like a sandwich? It’s egg.' },
        { who: 'wild', text: '*eats the sandwich, and some of the sleeve*' },
        { who: 'catcher', text: 'That was my good shirt! Has anyone got chapter two of this book?' },
        { who: 'catcher', text: "I told my mum I'd have six of these by teatime." },
      ],
      ask: '{catcher} has a wild {creature} cornered. Or the other way round.',
      options: [
        {
          id: 'help',
          label: 'Help {catcher} catch it',
          needsFighter: true,
          then: () => ({
            fight: {
              won: {
                id: 'helped-catch',
                lines: [
                  { who: 'catcher', text: "It's having a lie-down! Quick, the bag! We did it! I did it! Mostly you!" },
                  { who: 'catcher', text: 'Take these. I packed for injuries. I assumed they’d be mine.' },
                ],
                effects: { items: { medicine: 2, revive: 1 }, feelings: [['catcher', 'player', 15]] },
                exits: { wild: 'vanish' },
                notice: '{catcher} gave you 2 medicine and a revive.',
              },
              lost: {
                id: 'help-failed',
                lines: [
                  { who: 'wild', text: '*climbs into the bag after the sandwiches*' },
                  { who: 'catcher', text: 'It caught ITSELF! That’s got to be worth extra!' },
                ],
                effects: { feelings: [['catcher', 'player', 5]] },
                exits: { wild: 'vanish' },
              },
            },
          }),
        },
        {
          id: 'take',
          label: 'Catch it for yourself',
          needsFighter: true,
          then: () => ({
            fight: {
              canCatch: true,
              caught: {
                id: 'took-the-catch',
                over: true,
                lines: [
                  { who: 'catcher', text: 'But... I saw it first. I gave it my SANDWICH.' },
                  { who: 'catcher', text: "Fine. I'm going into accounting." },
                ],
                effects: { notoriety: 3, feelings: [['catcher', 'player', -15]] },
                exits: { wild: 'vanish' },
              },
              won: {
                id: 'knocked-it-out',
                lines: [{ who: 'catcher', text: "You've knocked it out! It'll fit in the bag like this! Was that... were you HELPING?" }],
                exits: { wild: 'vanish' },
              },
              lost: {
                id: 'take-failed',
                lines: [
                  { who: 'wild', text: '*sits on {catcher}’s bag*' },
                  { who: 'catcher', text: 'It chose ME! Ha! It’s on my foot! Ow!' },
                ],
                exits: { wild: 'vanish' },
              },
            },
          }),
        },
        {
          id: 'steal',
          label: "Pinch {catcher}'s bag while nobody's looking",
          then: () => ({
            ending: {
              id: 'stole-the-bag',
              lines: [
                { who: 'catcher', text: 'Right. Where did I put my... HEY! THIEF!' },
                { who: 'wild', text: '*looks impressed*' },
                { who: 'catcher', text: 'At least YOU stayed. Do you want to come home with me? I’ve got more egg.' },
              ],
              effects: { items: { 'fire-food': 1, 'water-food': 1, 'earth-food': 1, 'air-food': 1 }, notoriety: 8, feelings: [['catcher', 'player', -20]] },
              notice: 'You took 4 creature foods. Your notoriety went up.',
            },
          }),
        },
      ],
      ignored: {
        id: 'ignored',
        lines: [
          { who: 'wild', text: '*wanders off with the book*' },
          { who: 'catcher', text: 'It’s got the BOOK! How will I know what to do about it getting the book?!' },
        ],
        exits: { wild: 'run', catcher: 'run' },
      },
      blasted: { catcher: 'The book did NOT mention this! Ow!', wild: '*yelps*' },
    },

    // 2. Down: it eats the neighbour's sofa.
    {
      id: 'the-sofa',
      setting: ['street'],
      cast: [
        { key: 'catcher', kind: 'real', at: { x: -1, y: 0 } },
        { key: 'wild', kind: 'creature', at: { x: -2, y: 0 } },
        { key: 'neighbour', kind: 'real', at: { x: 2, y: 0 } },
      ],
      lines: [
        { who: 'catcher', text: 'It’s settling in really well!' },
        { who: 'neighbour', text: 'It has eaten my SOFA.' },
        { who: 'catcher', text: 'Not all of it. You’ve still got a cushion.' },
        { who: 'wild', text: '*burps*' },
        { who: 'catcher', text: 'You’ve still got the memories.' },
        { who: 'catcher', text: 'Oh look, it’s the BAG THIEF. This day keeps getting better.', if: 'stole-the-bag' },
        { who: 'catcher', text: 'There’s my catching partner! Tell {neighbour} how gentle it is!', if: 'helped-catch' },
        { who: 'neighbour', text: `That was a family sofa! My family SAT on it! I want ${SOFA} coins!` },
        { who: 'catcher', text: 'I’ve got four. And half a sandwich.' },
      ],
      ask: '{neighbour} wants paying for a sofa. The {creature} is looking at the armchair.',
      options: [
        {
          id: 'pay',
          label: `Pay for the sofa (${SOFA} coins)`,
          needsCoins: SOFA,
          then: () => ({
            ending: {
              id: 'paid-for-sofa',
              lines: [
                { who: 'neighbour', text: 'Well! At least SOMEBODY round here has manners.' },
                { who: 'catcher', text: 'I’ll pay you back! I’ve got a plan! It’s a terrible plan!' },
              ],
              effects: { pays: [{ from: 'player', to: 'neighbour', coins: SOFA }], feelings: [['neighbour', 'player', 15], ['catcher', 'player', 15]] },
              notice: 'You paid {neighbour} {paid} coins for the sofa.',
            },
          }),
        },
        {
          id: 'excuse',
          label: 'Explain that the sofa started it',
          then: (luck) => ({
            ending:
              luck < 0.5
                ? {
                    id: 'sofa-started-it',
                    lines: [
                      { who: 'neighbour', text: 'It DID always look at people funny. Fine. Half price.' },
                      { who: 'catcher', text: 'Half of what I haven’t got! Brilliant! I’ll go and win it!' },
                    ],
                    effects: { feelings: [['catcher', 'player', 10]] },
                  }
                : {
                    id: 'sofa-was-innocent',
                    lines: [
                      { who: 'neighbour', text: 'That sofa never hurt ANYONE!' },
                      { who: 'catcher', text: 'You’re not helping. I’ll have to go and WIN the money.' },
                    ],
                    effects: { feelings: [['neighbour', 'player', -5]] },
                  },
          }),
        },
        {
          id: 'blame',
          label: 'Take {neighbour}’s side',
          then: () => ({
            ending: {
              id: 'sided-with-neighbour',
              lines: [
                { who: 'neighbour', text: 'THANK you. Empty your pockets, {catcher}.' },
                { who: 'catcher', text: 'That was my hat money! Fine. I’ll win the rest. Somehow.' },
              ],
              effects: { pays: [{ from: 'catcher', to: 'neighbour', coins: 5 }], feelings: [['neighbour', 'player', 10], ['catcher', 'player', -10], ['catcher', 'neighbour', -15]] },
            },
          }),
        },
      ],
      ignored: {
        id: 'ignored',
        lines: [
          { who: 'wild', text: '*sits down. It is exactly the shape of a sofa.*' },
          { who: 'neighbour', text: '...Actually, that’s quite comfy.' },
        ],
        effects: { keeps: 'neighbour' },
        notice: 'Word has it {neighbour} kept the {creature}. It’s the sofa now.',
      },
      blasted: { catcher: 'We were TALKING!', neighbour: 'First the sofa, now THIS?', wild: '*yelps*' },
    },

    // 3. Up: it wins a fight, by sitting down.
    {
      id: 'the-champion',
      setting: ['pit', 'street'],
      cast: [
        { key: 'catcher', kind: 'real', at: { x: -2, y: 0 } },
        { key: 'wild', kind: 'creature', at: { x: -1, y: 0 } },
        { key: 'loser', kind: 'real', at: { x: 2, y: 0 } },
      ],
      lines: [
        { who: 'catcher', text: 'We’ve entered a fight! To pay you back for the sofa!', if: 'paid-for-sofa' },
        { who: 'catcher', text: 'We’ve entered a fight! To pay for the sofa!', unless: 'paid-for-sofa' },
        { who: 'loser', text: 'My champion has never lost.' },
        { who: 'catcher', text: 'Mine’s never fought. Is that bad?' },
        { who: 'wild', text: '*sits on the champion*' },
        { who: 'loser', text: 'It just... SAT on my champion.' },
        { who: 'catcher', text: 'WE WON! BY SITTING!' },
        { who: 'loser', text: 'Sitting isn’t even a MOVE! I want a rematch!' },
        { who: 'catcher', text: 'I’m going to be famous. I’m going to need a bigger hat.' },
      ],
      ask: '{loser} wants a rematch. {catcher} is busy designing a hat.',
      options: [
        {
          id: 'rematch',
          label: 'Take on the rematch yourself',
          needsFighter: true,
          then: () => ({
            fight: {
              against: '{loser}',
              foes: [{ speciesId: 'stegobear', levelShare: 0.85 }],
              won: {
                id: 'won-rematch',
                lines: [
                  { who: 'loser', text: 'Beaten twice in one day. Once by a BOTTOM.' },
                  { who: 'catcher', text: 'We’re a TEAM! Have some of my winnings! They’re mostly medicine!' },
                ],
                effects: { items: { medicine: 2 }, feelings: [['catcher', 'player', 15]] },
                notice: '{catcher} gave you 2 medicine.',
              },
              lost: {
                id: 'lost-rematch',
                lines: [
                  { who: 'loser', text: 'HA! One all!' },
                  { who: 'catcher', text: 'You should have tried sitting.' },
                ],
                effects: { feelings: [['catcher', 'player', 5]] },
              },
            },
          }),
        },
        {
          id: 'hype',
          label: 'Tell everyone a champion is born',
          then: () => ({
            ending: {
              id: 'hyped',
              lines: [
                { who: 'catcher', text: 'They’re chanting! Is that my name? It’s NEARLY my name!' },
                { who: 'loser', text: 'You shouldn’t shout about it. You never know who’s listening.' },
              ],
              effects: { feelings: [['catcher', 'player', 15], ['loser', 'player', -5]] },
            },
          }),
        },
        {
          id: 'warn',
          label: 'Tell {catcher} to quit while winning',
          then: () => ({
            ending: {
              id: 'warned',
              lines: [
                { who: 'catcher', text: 'Quit? NOW? A nice stranger just asked for my autograph!' },
                { who: 'loser', text: 'On a very long piece of paper.' },
              ],
              effects: { feelings: [['loser', 'player', 5]] },
            },
          }),
        },
      ],
      ignored: {
        id: 'ignored',
        lines: [{ who: 'catcher', text: 'You know what? We’re retiring. Undefeated. One and nil.' }],
        effects: { keeps: 'catcher' },
        notice: 'Word has it {catcher} and the {creature} retired as champions, and won’t stop mentioning it.',
      },
      blasted: { catcher: 'My HAT DESIGNS!', loser: 'Is NOBODY going to fight properly today?', wild: '*yelps*' },
    },

    // 4. Lowest: a gang owns it, on paper.
    {
      id: 'the-contract',
      setting: ['tavern', 'street'],
      cast: [
        { key: 'catcher', kind: 'real', at: { x: -1, y: 0 } },
        { key: 'wild', kind: 'creature', at: { x: -2, y: 0 } },
        { key: 'gangster', kind: 'real', at: { x: 2, y: 0 } },
      ],
      lines: [
        { who: 'gangster', text: 'You signed. The {creature} is ours.' },
        { who: 'catcher', text: 'You said it was an AUTOGRAPH!' },
        { who: 'gangster', text: 'It was. At the bottom of a contract.' },
        { who: 'gangster', text: 'The whole town’s heard about your champion. Somebody’s got a big mouth.', if: 'hyped' },
        { who: 'catcher', text: 'You TOLD me to quit while I was winning. I was thinking about hats.', if: 'warned' },
        { who: 'wild', text: '*hides behind {catcher}. Most of it doesn’t fit.*' },
        { who: 'catcher', text: 'It’s scared of the dark. It only likes egg. You wouldn’t know how to look after it.' },
        { who: 'gangster', text: 'We’re not going to look after it.' },
        { who: 'catcher', text: 'I wish I’d never caught it. No, I don’t. That’s the worst part.' },
      ],
      ask: '{gangster} has a contract for the {creature}. {catcher} has half a sandwich and no plan.',
      options: [
        {
          id: 'fight',
          label: 'Stand up to {gangster}',
          needsFighter: true,
          then: () => ({
            fight: {
              against: '{gangster}',
              foes: [
                { speciesId: 'pyrowasp', levelShare: 0.8 },
                { speciesId: 'mastowolf', levelShare: 0.85 },
              ],
              won: {
                id: 'beat-gangster',
                lines: [
                  { who: 'gangster', text: 'This isn’t over! It’s still in WRITING!' },
                  { who: 'catcher', text: 'They’ll keep coming, won’t they? I’m taking it back to the reserve. To think.' },
                ],
                effects: { feelings: [['catcher', 'player', 20], ['gangster', 'player', -15]], notoriety: 3 },
                exits: { gangster: 'limp' },
                notice: '{catcher} is taking the {creature} out to a reserve. Any reserve will do, if you want to see how it ends.',
              },
              lost: {
                id: 'lost-to-gangster',
                lines: [
                  { who: 'gangster', text: 'Say your goodbyes. I’ll come and collect it.' },
                  { who: 'catcher', text: 'You tried. Come on, {creature}. One last walk in the reserve.' },
                ],
                effects: { feelings: [['catcher', 'player', 10]] },
                notice: '{catcher} is taking the {creature} out to a reserve. Any reserve will do, if you want to see how it ends.',
              },
            },
          }),
        },
        {
          id: 'buy',
          label: `Buy the contract (${CONTRACT} coins)`,
          needsCoins: CONTRACT,
          then: () => ({
            ending: {
              id: 'bought-contract',
              lines: [
                { who: 'gangster', text: 'Pleasure. Of course, that’s only page one.' },
                { who: 'catcher', text: 'There’s a page TWO? I’m taking it back to the reserve. To think.' },
              ],
              effects: { pays: [{ from: 'player', to: 'gangster', coins: CONTRACT }], feelings: [['catcher', 'player', 20], ['gangster', 'player', 5]] },
              notice: 'You paid {gangster} {paid} coins. {catcher} is taking the {creature} out to a reserve: any reserve will do.',
            },
          }),
        },
        {
          id: 'eat',
          label: 'Put the contract in the sandwich',
          then: () => ({
            ending: {
              id: 'ate-contract',
              lines: [
                { who: 'wild', text: '*eats the contract*' },
                { who: 'gangster', text: 'That was the ONLY COPY! I’ll be back! With a LAMINATOR!' },
                { who: 'catcher', text: 'Genius! Quick, {creature}, back to the reserve, before it’s laminated!' },
              ],
              effects: { feelings: [['catcher', 'player', 15], ['gangster', 'player', -10]] },
              notice: '{catcher} is taking the {creature} out to a reserve. Any reserve will do, if you want to see how it ends.',
            },
          }),
        },
      ],
      ignored: {
        id: 'ignored',
        lines: [
          { who: 'gangster', text: 'Come on, you. Into the van.' },
          { who: 'catcher', text: 'It likes the crusts cut off! ...It likes the crusts cut off.' },
        ],
        effects: { keeps: 'gangster' },
        notice: 'Word has it {gangster} took the {creature}. It has already eaten the van’s seats.',
      },
      blasted: { catcher: 'Not the sandwich!', gangster: 'That is NOT in the contract!', wild: '*yelps*' },
    },

    // 5. High: where it began.
    {
      id: 'the-goodbye',
      setting: ['reserve'],
      cast: [
        { key: 'catcher', kind: 'real', at: { x: -1, y: 0 } },
        { key: 'wild', kind: 'creature', at: { x: 0, y: 0 } },
        { key: 'gangster', kind: 'real', at: { x: 3, y: 0 } },
      ],
      lines: [
        { who: 'catcher', text: 'We met somewhere like this. You ate my sandwich. And my sleeve.' },
        { who: 'wild', text: '*leans on {catcher}*' },
        { who: 'gangster', text: 'Very touching. I’ve brought page two.', if: 'bought-contract' },
        { who: 'gangster', text: 'Very touching. I’ve brought a laminator.', if: 'ate-contract' },
        { who: 'gangster', text: 'I’m not here to fight. Not after last time. I’m just asking, loudly.', if: 'beat-gangster' },
        { who: 'gangster', text: 'Time’s up. Hand it over.', if: 'lost-to-gangster' },
        { who: 'catcher', text: 'It could go free. Or it could come home. I don’t know what’s right.' },
        { who: 'catcher', text: 'There’s no chapter for this.' },
        { who: 'wild', text: '*looks at you*' },
      ],
      ask: 'Everyone is looking at you. Even the {creature}.',
      options: [
        {
          id: 'keep',
          label: 'Tell {catcher} to take it home',
          then: () => ({
            ending: {
              id: 'kept',
              lines: [
                { who: 'catcher', text: 'Home it is! I’ll get a bigger house! And no sofas!' },
                { who: 'gangster', text: 'Fine. Keep it. *sniff* It’s dusty out here, that’s all.' },
              ],
              effects: { keeps: 'catcher', feelings: [['catcher', 'player', 25], ['gangster', 'player', -5]], items: { revive: 1 } },
              notice: '{catcher} kept the {creature}, and gave you a revive.',
            },
          }),
        },
        {
          id: 'free',
          label: 'Tell {catcher} to let it go',
          then: () => ({
            ending: {
              id: 'freed',
              lines: [
                { who: 'catcher', text: 'Go on, then. Go and be enormous.' },
                { who: 'wild', text: '*goes. Comes back. Takes the last sandwich. Goes.*' },
                { who: 'gangster', text: 'I’ve got page two and nobody to read it to.' },
              ],
              effects: { feelings: [['catcher', 'player', 20]], items: { medicine: 2 } },
              exits: { wild: 'run' },
              notice: 'The {creature} is free. {catcher} gave you 2 medicine.',
            },
          }),
        },
        {
          id: 'take',
          label: 'Offer to look after it yourself',
          needsFighter: true,
          then: () => ({
            fight: {
              canCatch: true,
              caught: {
                id: 'adopted',
                lines: [
                  { who: 'catcher', text: 'It picked you. Egg, no crusts. And leave a light on.' },
                  { who: 'gangster', text: 'I’m not crying. YOU’RE crying.' },
                ],
                effects: { feelings: [['catcher', 'player', 10]] },
                exits: { wild: 'vanish' },
              },
              won: {
                id: 'too-rough',
                lines: [{ who: 'catcher', text: 'That’s not looking after it! That’s the OPPOSITE! Come on, you, we’re going home.' }],
                effects: { keeps: 'catcher', feelings: [['catcher', 'player', -10]] },
                notice: '{catcher} took the {creature} home.',
              },
              lost: {
                id: 'would-not-go',
                lines: [{ who: 'catcher', text: 'It doesn’t want to go! It wants ME! Nobody’s ever wanted me and a sandwich!' }],
                effects: { keeps: 'catcher', feelings: [['catcher', 'player', 10]] },
                notice: '{catcher} took the {creature} home.',
              },
            },
          }),
        },
        {
          id: 'sell',
          label: 'Hand it to {gangster}, for a cut',
          then: () => ({
            ending: {
              id: 'sold-out',
              lines: [
                { who: 'gangster', text: 'Smart. Here’s your share.' },
                { who: 'catcher', text: 'I told it you were nice.' },
              ],
              effects: { keeps: 'gangster', pays: [{ from: 'gangster', to: 'player', coins: 25 }], feelings: [['catcher', 'player', -40], ['gangster', 'player', 15]], notoriety: 8 },
              notice: '{gangster} paid you {paid} coins. You feel terrible.',
            },
          }),
        },
      ],
      ignored: {
        id: 'ignored',
        lines: [
          { who: 'catcher', text: 'Run! Go on! I’ll hold them off with the BOOK!' },
          { who: 'gangster', text: 'Ow! It’s a hardback!' },
        ],
        exits: { wild: 'run' },
        notice: '{catcher} let the {creature} go. The book did the rest.',
      },
      blasted: { catcher: 'We were having a MOMENT!', gangster: 'My laminator!', wild: '*yelps*' },
    },
  ],
};

/** Every W-shaped subplot there is. */
export const W_STORIES: readonly WStory[] = [THE_ONE_THAT_GOT_AWAY];
