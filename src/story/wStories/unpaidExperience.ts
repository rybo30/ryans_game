import type { WStory } from '../wStory';
import { does, end, fights, limps, owner, person, runs, say, tries } from './writing';

/**
 * A farmer or mine owner's secret to record profits: nobody's paid, and the gate's locked (the user's premise,
 * 2026-12-25). The joke is always on the boss and those who look away, never on the people locked in.
 */
export const UNPAID_EXPERIENCE: WStory = {
  id: 'unpaid-experience',
  lead: 'hand',
  roles: {
    boss: ['owner:farm', 'owner:mine'],
    hand: ['worksFor:boss', 'unemployed', 'worker'],
    friend: ['worksFor:boss', 'unemployed', 'worker'],
    officer: ['officer'],
  },
  beats: [
    // 1. High: record profits!
    {
      id: 'record-profits',
      setting: ['farm', 'mine'],
      cast: [owner('boss', 0), person('hand', 2)],
      lines: [
        say('boss', 'Best profits in the county! Third month running!'),
        say('boss', 'People ask me for my secret. I tell them: passion.'),
        say('hand', 'It’s a padlock.'),
        say('boss', 'Passion, and a TEAM that never wants to leave!'),
        say('hand', 'Can’t. We can’t leave. Because of the padlock.'),
        say('boss', '{hand} is on our Unpaid Experience programme!'),
        say('hand', 'I came to ask for directions. In the spring.'),
        say('boss', 'Ha ha! Such a sense of humour! Back to work.'),
      ],
      ask: '{boss} is beaming. {hand} is mouthing the word “HELP” at you.',
      options: [
        does('ask', 'Ask {hand} what’s really going on', end('asked-hand', [say('hand', 'Nobody here’s been paid. Ever. I’m getting out tonight. Look for me in town.'), say('boss', 'What are we whispering about? Is it PASSION?')], { feelings: [['hand', 'player', 15]] }, '{hand} is planning to get away. Look out for them in town.')),
        does('accuse', 'Ask {boss} to see the wage bill', end('asked-boss', [say('boss', 'Wage... bill? Is that one of the new hands?'), say('hand', 'Now’s my chance. *edges towards the fence*')], { feelings: [['hand', 'player', 10], ['boss', 'player', -10]] }, 'While {boss} looked up “wage”, {hand} got over the fence. Look out for them in town.')),
        does('hush', 'Accept a little something to forget it', end('took-hush-money', [say('boss', 'I knew you were a business person! Here. You saw passion.'), say('hand', 'I saw THAT.')], { pays: [{ from: 'boss', to: 'player', coins: 10 }], feelings: [['hand', 'player', -20], ['boss', 'player', 10]], notoriety: 5 }, '{boss} gave you {paid} coins to have seen nothing.')),
      ],
      ignored: end('ignored', [say('boss', 'Lovely chatting! Mind the fence, it’s electric. For the... foxes.')], {}, undefined),
      blasted: { boss: 'My padlock! I mean, my PASSION!', hand: 'Do the GATE next!' },
    },
    // 2. Down: out, but not away.
    {
      id: 'over-the-fence',
      setting: ['street'],
      cast: [person('hand', -1), person('boss', 2)],
      lines: [
        say('hand', 'I’m out! I’m free! I’m... being followed.'),
        say('boss', 'THERE you are! You forgot to clock out!'),
        say('hand', 'There ISN’T a clock! You said time was “a mindset”!'),
        say('hand', 'And YOU took money to look away! I saw you!', { if: 'took-hush-money' }),
        say('hand', 'You asked me what was going on. Nobody ever asks. Please help.', { if: 'asked-hand' }),
        say('boss', 'You owe me for the bed! And the soup! And the leaving!'),
        say('hand', 'The bed was a shelf! The soup was WARM!'),
        say('hand', 'There are still people in there. I’m not going without them.'),
      ],
      ask: '{boss} wants {hand} back behind the fence, and has brought a net.',
      options: [
        fights('fight', 'Get between them', '{boss}', [{ speciesId: 'cragwombat', levelShare: 0.8 }], end('beat-boss', [say('boss', 'This is going in your REFERENCE!'), say('hand', 'Thank you! I’m going straight to the police!')], { feelings: [['hand', 'player', 20], ['boss', 'player', -20]] }, undefined, limps('boss')), end('lost-to-boss', [say('hand', 'Run for it! I’ll find a police officer!'), say('boss', 'Come BACK! There’s a team-building day!')], { feelings: [['hand', 'player', 10]] }, undefined, runs('hand'))),
        tries('point', 'Tell {boss} they went the other way', 0.6, end('sent-boss-wrong', [say('boss', 'But they’re standing right... that way? Thank you!'), say('hand', 'That should NOT have worked. I’m off to the police!')], { feelings: [['hand', 'player', 15]] }, undefined, runs('boss')), end('boss-not-fooled', [say('boss', 'I can SEE them. I’m greedy, not blind.'), say('hand', 'Then you’ll see THIS! *runs for the police*')], { feelings: [['hand', 'player', 10]] }, undefined, runs('hand'))),
        does('settle', 'Pay {boss} for the soup (10 coins)', end('paid-for-soup', [say('boss', 'Finally! Somebody who respects soup!'), say('hand', 'You PAID? For that SOUP? Fine. I’m going to the police.')], { pays: [{ from: 'player', to: 'boss', coins: 10 }], feelings: [['hand', 'player', 10], ['boss', 'player', 5]] }, 'You paid {boss} {paid} coins for some old soup.'), { needsCoins: 10 }),
      ],
      ignored: end('ignored', [say('boss', 'Come on. We’ll say no more about it. Or anything. Ever.'), say('hand', 'The soup wasn’t even SOUP!')], { feelings: [['hand', 'player', -15]] }, 'Word has it {hand} is back behind the fence. {boss} has bought a second padlock.'),
      blasted: { boss: 'I’ll be docking somebody’s wages! Somebody’s!', hand: 'I’ve only been free for ten MINUTES!' },
    },
    // 3. Up: the law is on their side!
    {
      id: 'the-law',
      setting: ['street'],
      cast: [person('hand', -1), person('officer', 1)],
      lines: [
        say('hand', 'Locked in! No pay! For MONTHS!'),
        say('officer', 'That’s an outrage! That’s against at least two laws!'),
        say('hand', 'You believe me?'),
        say('officer', 'I’m writing it down. In PEN.'),
        say('hand', 'Pen! Did you hear that? PEN!'),
        say('officer', 'We’ll have that gate open by teatime. You have my word.'),
        say('hand', 'I’ve never had anybody’s word before! What do I do with it?'),
      ],
      ask: '{officer} is ready to raid the place, just as soon as this pen works.',
      options: [
        does('witness', 'Tell {officer} what you saw', end('gave-evidence', [say('officer', 'A witness! With a face! This is the best case I’ve ever had!'), say('hand', 'We’ve won! It’s over! Nothing can go wrong now!')], { feelings: [['hand', 'player', 15], ['officer', 'player', 5]] })),
        does('hurry', 'Tell {officer} to go right now', end('hurried-officer', [say('officer', 'I just need a form. And a stamp. And a quiet word with the owner.'), say('hand', 'A quiet word? Why quiet?')], { feelings: [['hand', 'player', 10]] })),
        does('cynic', 'Warn {hand} not to celebrate yet', end('warned-hand', [say('hand', 'It’s in PEN, though.'), say('officer', 'It’s in pen.')], { feelings: [['hand', 'player', 5]] })),
      ],
      ignored: end('ignored', [say('officer', 'Right! Justice! After lunch.'), say('hand', 'It’s been a long lunch.')], {}, 'Word has it {officer} is still at lunch. {hand} has started a petition.'),
      blasted: { officer: 'I’m writing THAT down too!', hand: 'We were WINNING!' },
    },
    // 4. Lowest: the law's been bought lunch.
    {
      id: 'the-paperwork',
      setting: ['tavern', 'street'],
      cast: [person('officer', 1), person('boss', 2), person('hand', -2)],
      lines: [
        say('boss', 'Another drink, officer? It’s on the workers.'),
        say('officer', 'About your case, {hand}. There’s been a mix-up with the paperwork.'),
        say('hand', 'What mix-up?'),
        say('officer', 'It got mixed up in an envelope. With a lot of money. I can’t find it now.'),
        say('officer', 'And your witness seems to have been imagined.', { if: 'gave-evidence' }),
        say('hand', 'You WARNED me. I said “it’s in pen”.', { if: 'warned-hand' }),
        say('boss', 'They’re not workers now. They’re FAMILY. You don’t pay family.'),
        say('hand', 'My friends are still in there. I told them you were coming.'),
        say('hand', 'I told them it was in PEN.'),
      ],
      ask: '{boss} is jangling the keys to the gate. {officer} is admiring the ceiling.',
      options: [
        fights('fight', 'Take the keys off {boss}', '{boss}', [{ speciesId: 'cragwombat', levelShare: 0.8 }, { speciesId: 'mastowolf', levelShare: 0.85 }], end('won-keys', [say('boss', 'My keys! My beautiful free labour!'), say('hand', 'To the gate! Come ON!')], { feelings: [['hand', 'player', 20], ['boss', 'player', -20]], notoriety: 3 }, 'You’ve got the keys. Meet {hand} at {boss}’s place in {boss.town}.', limps('boss')), end('lost-keys', [say('boss', 'Ha! Family wins again!'), say('hand', 'I don’t need keys. I’ve got a really big spoon. Meet me at the gate.')], { feelings: [['hand', 'player', 10]] }, '{hand} is going back for the others. Meet them at {boss}’s place in {boss.town}.')),
        does('swipe', 'Swipe the keys while they’re toasting', end('swiped-keys', [say('boss', 'To family! *clink* ...Did that clink sound light to you?'), say('hand', '*whispers* You are my favourite person who has ever lived. To the gate!')], { feelings: [['hand', 'player', 20]], notoriety: 5 }, 'You’ve got the keys. Meet {hand} at {boss}’s place in {boss.town}.')),
        does('shame', 'Announce it to the whole street', end('shamed-them', [say('officer', 'Keep your voice down! People can hear! With their EARS!'), say('hand', 'Everyone knows now. They’re all coming to the gate. Come on!')], { disgraces: [['boss', 15], ['officer', 10]], feelings: [['hand', 'player', 15], ['boss', 'player', -15], ['officer', 'player', -10]] }, 'The whole town’s heard. Meet {hand} at {boss}’s place in {boss.town}.')),
      ],
      ignored: end('ignored', [say('officer', 'Case closed. Lovely ceiling.'), say('hand', 'I’m going back for them on my own, then.')], { feelings: [['hand', 'player', -10]] }, 'Word has it {hand} got two people out through a window. The boss has bought blinds.'),
      blasted: { officer: 'I didn’t see that! I don’t see ANYTHING!', boss: 'Not the keys!', hand: 'Fair enough, honestly!' },
    },
    // 5. High: the gate.
    {
      id: 'the-gate',
      setting: ['farm', 'mine'],
      cast: [owner('boss', 0), person('hand', -2), person('friend', 2)],
      lines: [
        say('friend', '{hand}! You came BACK!'),
        say('hand', 'I said I would. I brought somebody.'),
        say('boss', 'This is trespassing! And you’re LATE for work!'),
        say('hand', 'We’ve got your keys.', { if: 'won-keys' }),
        say('hand', 'Looking for these? *jingle*', { if: 'swiped-keys' }),
        say('hand', 'I’ve got a spoon and I’m not afraid to dig.', { if: 'lost-keys' }),
        say('hand', 'Half the town’s coming up that road.', { if: 'shamed-them' }),
        say('boss', 'Let’s not be hasty! I can offer you all... a second soup!'),
        say('friend', 'We’d like to go home now.'),
      ],
      ask: 'The gate, the boss, and everyone waiting to see what you do.',
      options: [
        does('open', 'Open the gate', end('opened-gate', [say('friend', 'Is that... is that a ROAD? I’d forgotten about roads!'), say('hand', 'Go on. Everybody. Go home.'), say('boss', 'Who’s going to do the WORK?!'), say('hand', 'There’s a spoon by the door.')], { disgraces: [['boss', 25]], feelings: [['hand', 'player', 30], ['friend', 'player', 25], ['boss', 'player', -30]], items: { revive: 1 } }, 'Everybody’s out. {hand} gave you a revive, and won’t ever forget this.')),
        does('wages', 'Make {boss} pay them first', end('paid-wages', [say('boss', 'PAY them? With MONEY? But that’s where I keep my profits!'), say('friend', 'I’m going to buy a chair. And SIT in it.'), say('hand', 'And the gate stays open.')], { pays: [{ from: 'boss', to: 'hand', coins: 40 }, { from: 'boss', to: 'friend', coins: 40 }], disgraces: [['boss', 15]], feelings: [['hand', 'player', 30], ['friend', 'player', 30], ['boss', 'player', -30]] }, '{boss} paid out {paid} coins in back wages, crying the whole time.')),
        does('cut', 'Shut the gate, and ask {boss} for a cut', end('sold-them-out', [say('boss', 'I KNEW you had passion!'), say('hand', 'I told them you were one of the good ones.')], { pays: [{ from: 'boss', to: 'player', coins: 50 }], notoriety: 25, feelings: [['hand', 'player', -60], ['friend', 'player', -60], ['boss', 'player', 20]] }, '{boss} gave you {paid} coins. Nobody will look at you.')),
      ],
      ignored: end('ignored', [say('hand', 'On three. One. Two. DIG!'), say('boss', 'My FENCE!')], { disgraces: [['boss', 15]] }, 'Word has it {hand} got everyone out with a spoon. It’s in a museum now.'),
      blasted: { boss: 'My profits!', hand: 'You got the GATE! Everybody RUN!', friend: 'Freedom is very LOUD!' },
    },
  ],
};
