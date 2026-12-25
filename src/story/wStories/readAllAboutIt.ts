import type { WStory } from '../wStory';
import { does, end, fights, limps, owner, person, say, tries } from './writing';

/** A newspaper prints something totally untrue about somebody (the user's premise, 2026-12-25). */
export const READ_ALL_ABOUT_IT: WStory = {
  id: 'read-all-about-it',
  lead: 'victim',
  roles: {
    editor: ['owner:press', 'owner:newsstand', 'owner:media'],
    victim: ['worker', 'unemployed', 'shop-owner', 'politician'],
    gossip: ['worker', 'unemployed', 'shop-owner'],
    admirer: ['unemployed', 'worker', 'catcher'],
  },
  beats: [
    // 1. High (for the newspaper).
    {
      id: 'front-page',
      setting: ['press', 'newsstand', 'media'],
      cast: [owner('editor', 0), person('victim', 2)],
      lines: [
        say('editor', 'Sold out! AGAIN! What a headline!'),
        say('victim', '“LOCAL PERSON MARRIES TURNIP.” That’s my PICTURE!'),
        say('editor', 'And you look radiant!'),
        say('victim', 'I have never married a turnip!'),
        say('editor', 'So you’re just living together?'),
        say('victim', 'It isn’t TRUE!'),
        say('editor', 'That’s why it sold out! We tried true once. We had to burn it for heat.'),
        say('victim', 'My MUM reads this! A HAT has been bought!'),
      ],
      ask: '{victim} wants it taken back. {editor} wants a quote for the evening edition.',
      options: [
        does('demand', 'Demand a correction', end('demanded-correction', [say('editor', 'Of course! Page ninety-four. Under the bin times.'), say('victim', 'There are only twelve PAGES!')], { feelings: [['victim', 'player', 15], ['editor', 'player', -5]] })),
        does('quote', 'Give {editor} a quote', end('gave-quote', [say('editor', '“They seemed so happy.” BEAUTIFUL. Here, for your trouble.'), say('victim', 'You’re making it WORSE!')], { pays: [{ from: 'editor', to: 'player', coins: 10 }], feelings: [['victim', 'player', -15], ['editor', 'player', 15]] }, '{editor} paid you {paid} coins for the quote.')),
        does('congratulate', 'Congratulate {victim}', end('congratulated-couple', [say('victim', 'There’s no COUPLE!'), say('editor', '“Bride and groom not speaking.” Oh, this writes ITSELF!')], { feelings: [['victim', 'player', -5], ['editor', 'player', 10]] })),
      ],
      ignored: end('ignored', [say('victim', 'I’m writing a LETTER!'), say('editor', 'We’ll print that you married it!')]),
      blasted: { editor: '“MANIAC ATTACKS FREE PRESS!” Hold the front page!', victim: 'Print THAT!' },
    },
    // 2. Down: everybody's read it.
    {
      id: 'the-gossip',
      setting: ['street'],
      cast: [person('victim', -1), person('gossip', 2)],
      lines: [
        say('gossip', 'Where’s your better half? In the cupboard?'),
        say('victim', 'It’s a LIE! They made it up!'),
        say('gossip', 'They can’t print it if it isn’t true. It’s the NEWS.'),
        say('gossip', 'And there was a quote! “They seemed so happy”!', { if: 'gave-quote' }),
        say('victim', 'I went to buy carrots. The greengrocer asked if it was an AFFAIR.'),
        say('gossip', 'I can’t have you round for dinner. We’re having soup.'),
        say('victim', 'I’ve lost my friends. I’ve lost my job interview. I’ve been sent a tiny BONNET.'),
      ],
      ask: '{gossip} has moved the shopping bag to the other side, protectively.',
      options: [
        does('defend', 'Swear that it’s all made up', end('swore-it-was-false', [say('gossip', 'That’s exactly what a friend of the turnip WOULD say.'), say('victim', 'Thank you for trying. You’re the only one who has.')], { feelings: [['victim', 'player', 20]] })),
        does('rumour', 'Start a worse rumour about {gossip}', end('spread-rumour', [say('gossip', 'I have NEVER kissed a parsnip! Who told you about the parsnip?'), say('victim', 'Oh, that felt good. Is this how newspapers feel ALL the time?')], { feelings: [['victim', 'player', 15], ['gossip', 'player', -20]], disgraces: [['gossip', 3]] })),
        does('embrace', 'Tell {victim} to enjoy the attention', end('enjoy-it', [say('victim', 'Enjoy it? ...It IS a nice bonnet.'), say('gossip', 'I knew it. I KNEW it. You can’t hide love like that.')], { feelings: [['victim', 'player', 5]] })),
      ],
      ignored: end('ignored', [say('victim', 'I’m going to live where nobody can read.')], {}, 'Word has it {victim} left town for a while. The paper says it was a honeymoon.'),
      blasted: { victim: 'That’s going to be in the PAPER!', gossip: 'The turnip’s behind this!' },
    },
    // 3. Up: fame.
    {
      id: 'the-celebrity',
      setting: ['cafe', 'street'],
      cast: [person('victim', -1), person('admirer', 1), person('gossip', 3)],
      lines: [
        say('admirer', 'It’s THEM! From the PAPER! Where’s the turnip?'),
        say('victim', 'It’s... resting.'),
        say('admirer', 'Your love story changed my LIFE! I finally spoke to my marrow!'),
        say('gossip', 'I’ve known them for YEARS. We’re best friends.'),
        say('victim', 'I got a free coffee. And a toaster. It’s engraved.'),
        say('admirer', 'They’re naming a SOUP after you! A respectful one!'),
        say('victim', 'I know it’s a lie. But it’s a lie with a TOASTER.'),
      ],
      ask: '{victim} is famous for something that never happened, and leans over: “Should I tell them?”',
      options: [
        does('honest', 'Yes. Tell the truth', end('urged-truth', [say('victim', 'Everyone! I never married a turnip!'), say('admirer', 'They’re SEPARATED! Oh, how AWFUL!')], { feelings: [['victim', 'player', 10]] })),
        does('milk', 'No! Get a bigger toaster!', end('milked-it', [say('victim', 'We’re very much in love! We like long walks! In a bag!'), say('admirer', '*sobs* I’m naming my children after you. BOTH of you.')], { feelings: [['victim', 'player', 15], ['admirer', 'player', 10]] })),
        does('agent', 'Offer to be their agent', end('became-agent', [say('victim', 'You’d take ten percent of a toaster?'), say('admirer', 'Can I pay to hold the bonnet?')], { pays: [{ from: 'admirer', to: 'player', coins: 5 }], feelings: [['victim', 'player', 5]] }, '{admirer} paid you {paid} coins to hold a bonnet.')),
      ],
      ignored: end('ignored', [say('victim', 'One picture each! Mind the bonnet!')], {}, 'Word has it {victim} bought a turnip, so as not to let anybody down.'),
      blasted: { victim: 'My TOASTER!', admirer: 'Protect the TURNIP!', gossip: 'We’re not THAT close!' },
    },
    // 4. Lowest: tomorrow's headline.
    {
      id: 'second-edition',
      setting: ['press', 'newsstand', 'media'],
      cast: [owner('editor', 0), person('victim', 2), person('admirer', -2)],
      lines: [
        say('editor', 'Fresh off the press! “TURNIP HEARTBREAK: IT’S OVER!”'),
        say('victim', 'WHAT?'),
        say('admirer', 'It says you left it. For a SWEDE.'),
        say('victim', 'I would NEVER! I mean, I never... there was no...'),
        say('admirer', 'It gave you its best YEARS! Give me back that bonnet!'),
        say('editor', 'You build them up on Monday, you knock them down on Tuesday. That’s journalism.'),
        say('victim', 'You said to enjoy it. I did. I LIKED being liked.', { if: 'enjoy-it' }),
        say('victim', 'I miss it. How can I miss it? There wasn’t even a turnip.'),
      ],
      ask: '{admirer} is taking back the toaster. {editor} is pricing up the truth.',
      options: [
        fights('fight', 'Stop the press. Physically', '{editor}', [{ speciesId: 'stegobear', levelShare: 0.85 }], end('stopped-press', [say('editor', 'All RIGHT! I’ll print whatever you like! In COLOUR!'), say('victim', 'Whatever we like? Meet me in the street. I need to think.')], { feelings: [['victim', 'player', 20], ['editor', 'player', -20]], notoriety: 3 }, undefined, limps('editor')), end('press-won', [say('editor', '“THUG LOSES TO JOURNALIST.” You’ve made page ONE!'), say('victim', 'Now we’re BOTH in it. Meet me in the street.')], { feelings: [['victim', 'player', 15]] })),
        does('buy', 'Buy tomorrow’s front page (25 coins)', end('bought-front-page', [say('editor', 'Twenty-five coins? For that, I’d print the TRUTH.'), say('victim', 'You bought me a whole page? Meet me in the street. I’ve got to get this right.')], { pays: [{ from: 'player', to: 'editor', coins: 25 }], feelings: [['victim', 'player', 25], ['editor', 'player', 10]] }, 'You paid {editor} {paid} coins for the front page.'), { needsCoins: 25 }),
        does('threat', 'Ask what {editor} married', end('turned-tables', [say('editor', 'Me? Nothing! Who told you about the cabbage?'), say('victim', 'A CABBAGE? Oh, I think somebody owes me a front page.')], { feelings: [['victim', 'player', 15], ['editor', 'player', -10]] })),
      ],
      ignored: end('ignored', [say('victim', 'I’d like to be nobody again, please.'), say('editor', 'Page six!')], {}, 'Word has it nobody remembers {victim} now. It was a slow Wednesday.'),
      blasted: { editor: 'My PRINTING!', victim: 'The one time I WANT it in the paper!', admirer: 'That was for the TURNIP!' },
    },
    // 5. High: what it should say.
    {
      id: 'the-truth',
      setting: ['street'],
      cast: [person('victim', 0), person('editor', 2), person('gossip', -2), person('admirer', -3, 1)],
      lines: [
        say('editor', 'Front page, tomorrow. It’s yours. What does it say?'),
        say('gossip', 'Is it about the swede?'),
        say('admirer', 'We’ve all come. We feel bad about the toaster.'),
        say('victim', 'You believed I’d marry a turnip. And then you came to look. And you stayed to talk.'),
        say('victim', 'Nobody ever stayed to talk before.'),
        say('editor', 'I’ll need it in under six words.'),
        say('victim', 'You’ve been here since the first headline. You choose.'),
      ],
      ask: 'The whole street is waiting for tomorrow’s news.',
      options: [
        does('truth', '“WE MADE IT UP. SORRY.”', end('printed-truth', [say('editor', 'It’s so... SHORT. It’s so CLEAN. Is this what they feel like?'), say('admirer', 'So you’re just a normal person?'), say('victim', 'Yes.'), say('admirer', '...Do you want your toaster back?')], { disgraces: [['editor', 10]], feelings: [['victim', 'player', 30], ['victim', 'gossip', 15], ['victim', 'admirer', 20]], items: { revive: 1 } }, 'It sold eleven copies. {victim} gave you a revive.')),
        does('wedding', '“TURNIP WEDDING: ALL WELCOME!”', end('held-wedding', [say('victim', 'If we’re doing it, we’re doing it PROPERLY.'), say('gossip', 'I’ve brought soup! It’s LEEK! It’s fine!'), say('admirer', 'I always cry at these.')], { feelings: [['victim', 'player', 25], ['admirer', 'player', 20], ['gossip', 'player', 10], ['editor', 'player', 15]], items: { medicine: 2 } }, 'It was a beautiful ceremony. You caught the bonnet, and 2 medicine.')),
        does('cabbage', '“EDITOR’S SECRET CABBAGE!”', end('exposed-editor', [say('editor', 'You can’t print THAT! It isn’t... it’s PRIVATE!'), say('victim', 'That’s why it’ll sell out.'), say('gossip', 'I KNEW it! I never trusted that coat!')], { disgraces: [['editor', 20]], feelings: [['victim', 'player', 20], ['editor', 'player', -30]] }, 'It sold out in an hour. {editor} is staying indoors.')),
        tries('sell', 'Sell the page to the highest bidder', 0.7, end('sold-page', [say('editor', '“TEN PERCENT OFF SOFAS.” A classic.'), say('victim', 'You sold my truth for a SOFA advert?')], { pays: [{ from: 'editor', to: 'player', coins: 20 }], feelings: [['victim', 'player', -35], ['editor', 'player', 20]] }, '{editor} paid you {paid} coins. {victim} walked home alone.'), end('no-bidders', [say('gossip', 'I’ve got four buttons.'), say('victim', 'I thought you were on my side.')], { feelings: [['victim', 'player', -25]] })),
      ],
      ignored: end('ignored', [say('victim', 'Just put: “HELLO.”'), say('editor', 'It’s... it’s actually quite good.')], { feelings: [['victim', 'editor', 10]] }, 'Word has it the headline was “HELLO”, and everybody said it back.'),
      blasted: { victim: 'Put THAT on the front page!', editor: 'I will! I WILL!', gossip: 'I’m telling EVERYONE!', admirer: 'The bonnet’s all right! Everyone, the bonnet’s ALL RIGHT!' },
    },
  ],
};
