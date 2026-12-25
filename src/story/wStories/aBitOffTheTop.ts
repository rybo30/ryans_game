import type { WStory } from '../wStory';
import { does, end, fights, limps, owner, person, say, tries } from './writing';

/** Someone falls out with the barber over a haircut (the user's premise, 2026-12-25). */
export const A_BIT_OFF_THE_TOP: WStory = {
  id: 'a-bit-off-the-top',
  lead: 'customer',
  roles: {
    barber: ['owner:barber'],
    customer: ['worker', 'unemployed', 'shop-owner', 'politician'],
    passerby: ['worker', 'unemployed', 'shop-owner'],
    fan: ['unemployed', 'worker', 'catcher'],
  },
  beats: [
    // 1. High (until the mirror).
    {
      id: 'the-mirror',
      setting: ['barber'],
      cast: [owner('barber', 0), person('customer', 2)],
      lines: [
        say('barber', 'And... DONE! My finest work!'),
        say('customer', 'I feel like a new person! Have you got a mirror?'),
        say('barber', 'Do you NEED a mirror?'),
        say('customer', '...Why is one side longer?'),
        say('barber', 'That’s the side I finished.'),
        say('customer', 'I asked for a TRIM!'),
        say('barber', 'You asked for a trim. I heard a CHALLENGE.'),
        say('customer', 'There’s a hole in it! I can feel WEATHER!'),
      ],
      ask: '{customer} and {barber} both turn to you. “What do YOU think?”',
      options: [
        does('love', 'Say it’s magnificent', end('said-magnificent', [say('customer', 'Really? You’d wear it?'), say('barber', 'Nobody said THAT.')], { feelings: [['barber', 'player', 15], ['customer', 'player', 5]] })),
        does('hate', 'Say you’ve seen better hair on soap', end('said-soap', [say('customer', 'THANK you! I’m not paying for this!'), say('barber', 'You wouldn’t know art if it cut your ear! Which it nearly did!')], { feelings: [['barber', 'player', -15], ['customer', 'player', 10]] })),
        tries('scissors', 'Pick up the scissors and even it up', 0.3, end('evened-it', [say('customer', 'It’s... it’s nearly the same both sides!'), say('barber', 'You’ve RUINED it. It looks NORMAL. No, wait. A bit’s fallen off.')], { feelings: [['customer', 'player', 15], ['barber', 'player', -10]] }), end('made-it-worse', [say('customer', 'Why have you gone quiet? Why have you BOTH gone quiet?'), say('barber', 'I’ve never seen that before. And I’ve seen things.')], { feelings: [['customer', 'player', -10], ['barber', 'player', 10]] })),
      ],
      ignored: end('ignored', [say('customer', 'I’m going to live in a hat.'), say('barber', 'Hats are extra!')]),
      blasted: { barber: 'My MIRRORS!', customer: 'Did that even it up?' },
    },
    // 2. Down: out in public.
    {
      id: 'in-public',
      setting: ['street'],
      cast: [person('customer', -1), person('passerby', 2)],
      lines: [
        say('customer', 'Nobody look at me. Everybody just look at the ground.'),
        say('passerby', 'Is that a hat?'),
        say('customer', 'It’s my HEAD.'),
        say('passerby', 'Does it hurt?'),
        say('customer', 'This is the one who said it was MAGNIFICENT!', { if: 'said-magnificent' }),
        say('customer', 'And THIS is the one who picked up the scissors!', { if: 'made-it-worse' }),
        say('passerby', 'I’m sorry for your loss.'),
        say('customer', 'I’ve got a wedding on Saturday. It’s MINE.'),
      ],
      ask: '{customer} is trying to hide behind a lamp post. The hair isn’t fitting.',
      options: [
        does('own', 'Tell {customer} to say it’s on purpose', end('on-purpose', [say('customer', 'On purpose? *deep breath* It’s called THE REGRET. It’s very new.'), say('passerby', '...Where can I get one?')], { feelings: [['customer', 'player', 20]] })),
        does('leaves', 'Put some leaves in it', end('added-leaves', [say('customer', 'What are you doing? Is that a TWIG?'), say('passerby', 'Oh, it’s FASHION! I thought it was an accident!')], { feelings: [['customer', 'player', 5]] })),
        does('laugh', 'Laugh. You can’t help it', end('laughed', [say('customer', 'Go on! Laugh! Get it out!'), say('passerby', 'I’m not laughing. I think it’s brave. I think I want one.')], { feelings: [['customer', 'player', -15]] })),
      ],
      ignored: end('ignored', [say('customer', 'I’m moving to a cave.')], {}, 'Word has it {customer} got married in a bucket. It was a lovely bucket.'),
      blasted: { customer: 'Not the FRINGE!', passerby: 'Is THAT the fashion now?' },
    },
    // 3. Up: everybody wants one.
    {
      id: 'the-craze',
      setting: ['cafe', 'street'],
      cast: [person('customer', -1), person('fan', 1), person('passerby', 3)],
      lines: [
        say('fan', 'It’s YOU! It’s the HAIR!'),
        say('customer', 'You’ve heard of my hair?'),
        say('fan', 'I cut mine in the dark to match! With a SPOON!'),
        say('passerby', 'I fell asleep near a goat!'),
        say('customer', 'I’m a style icon. I’m a STYLE ICON. Mum said this would never happen.'),
        say('fan', 'Sign my ear! It’s where the hair used to be!'),
      ],
      ask: 'It’s the biggest thing to happen to hair since hats. {customer} asks what to do with all this fame.',
      options: [
        does('merch', 'Sell the clippings', end('sold-clippings', [say('fan', 'I’ll take the big bit! Is that a twig? I’ll take the TWIG!'), say('customer', 'Here, you have a share. I’ve got so much head left!')], { pays: [{ from: 'fan', to: 'player', coins: 5 }], feelings: [['customer', 'player', 10]] }, '{fan} paid you {paid} coins for a bag of hair.')),
        does('credit', 'Say the barber deserves some credit', end('credited-barber', [say('customer', 'The barber? The barber CRIED on me!'), say('fan', 'There’s a BARBER? There’s a GENIUS behind the genius?')], { feelings: [['customer', 'player', -5]] })),
        does('getone', 'Ask for one yourself', end('got-the-cut', [say('customer', 'Hold still. There. No. Hold stiller.'), say('fan', 'I’m going to faint. There are TWO of them.')], { feelings: [['customer', 'player', 15], ['fan', 'player', 10]] })),
      ],
      ignored: end('ignored', [say('customer', 'One at a time! You can ALL touch it!')], {}, 'Word has it {customer} opened a fan club, and then had to close it, because of the smell.'),
      blasted: { customer: 'My PUBLIC!', fan: 'It’s even BETTER now!', passerby: 'Worth it!' },
    },
    // 4. Lowest: whose haircut is it?
    {
      id: 'the-lawsuit',
      setting: ['barber'],
      cast: [owner('barber', 0), person('customer', 2), person('fan', -2)],
      lines: [
        say('barber', 'That’s MY haircut! I want it back!'),
        say('customer', 'It’s on my HEAD!'),
        say('barber', 'The head’s yours. The HAIR is a Barber Original.'),
        say('barber', 'Even this one said I deserve the credit!', { if: 'credited-barber' }),
        say('barber', 'You’ve been selling my OFFCUTS!', { if: 'sold-clippings' }),
        say('fan', 'I don’t care who made it. I heard it was an ACCIDENT.'),
        say('customer', 'Who told you that?'),
        say('fan', 'It’s only fashion if you MEANT it. I feel sick. I used a SPOON.'),
        say('customer', 'It’s over. I’m just somebody with bad hair again.'),
      ],
      ask: '{barber} is reaching for the clippers. {customer} doesn’t even flinch.',
      options: [
        fights('fight', 'Defend the haircut', '{barber}', [{ speciesId: 'stratoswift', levelShare: 0.8 }], end('defended-hair', [say('barber', 'All right! Keep it! It was going out of style anyway!'), say('customer', 'Nobody’s ever fought for my hair before.')], { feelings: [['customer', 'player', 20], ['barber', 'player', -10]] }, undefined, limps('barber')), end('lost-hair', [say('barber', 'HA! *bzzzt*'), say('customer', 'That was the good side!')], { feelings: [['customer', 'player', 5]] })),
        does('buy', 'Buy the rights to the haircut (15 coins)', end('bought-hair', [say('barber', 'Sold! You now own somebody else’s hair!'), say('customer', 'So I’m RENTING it?')], { pays: [{ from: 'player', to: 'barber', coins: 15 }], feelings: [['barber', 'player', 15], ['customer', 'player', 5]] }, 'You paid {barber} {paid} coins. You own a haircut. It isn’t yours.'), { needsCoins: 15 }),
        does('truth', 'Say accidents are the best part', end('praised-accident', [say('fan', 'So... my spoon was art too?'), say('customer', 'Everyone meet me in the street. I’ve got something to say about hair.')], { feelings: [['customer', 'player', 15], ['fan', 'player', 10]] })),
      ],
      ignored: end('ignored', [say('barber', 'Bald. The only honest haircut.'), say('customer', 'I can feel ALL the weather.')], {}, 'Word has it {customer} is bald now, and says it’s very peaceful.'),
      blasted: { barber: 'My CLIPPERS!', customer: 'Just take it ALL off!', fan: 'Even the explosion was an accident!' },
    },
    // 5. High: the wedding hair.
    {
      id: 'the-big-day',
      setting: ['street'],
      cast: [person('customer', 0), person('barber', 2), person('fan', -2)],
      lines: [
        say('customer', 'It’s my wedding today. And this is what I’ve got.'),
        say('fan', 'We all came. With our terrible hair.'),
        say('barber', 'I can’t stop looking at it. It’s the worst thing I ever did.'),
        say('barber', 'I’ve never had a customer come BACK before.'),
        say('customer', 'You were the only one who listened to my holiday story.'),
        say('barber', 'The goat! On the BOAT! I think about it every day!'),
        say('customer', 'So. One last haircut?'),
      ],
      ask: '{barber} holds out the scissors to you, handle first. “You decide.”',
      options: [
        does('leave', 'Leave it exactly as it is', end('left-it', [say('customer', 'You’re right. It’s me. It’s lopsided and it’s ME.'), say('barber', 'I’m not crying. It’s hair. I’ve got hair in my eye.')], { feelings: [['customer', 'player', 25], ['barber', 'player', 20], ['customer', 'barber', 30]], items: { revive: 1 } }, 'You were the best hair at the wedding. {customer} gave you a revive.')),
        does('all', 'Everybody gets one. Even the barber', end('all-got-one', [say('barber', 'Do it. Do it before I think.'), say('fan', 'We look like a field after a storm!'), say('customer', 'Best. Wedding. EVER.')], { feelings: [['customer', 'player', 20], ['barber', 'player', 15], ['fan', 'player', 15], ['customer', 'barber', 20]], items: { medicine: 2 } }, 'You were given 2 medicine, for the ears.')),
        does('shave', 'Shave it off and sell it to {fan}', end('shaved-it', [say('fan', 'I’ll treasure it! I’ll WEAR it!'), say('customer', 'It’s cold. It’s my wedding, and it’s so cold.')], { pays: [{ from: 'fan', to: 'player', coins: 10 }], feelings: [['customer', 'player', -30], ['fan', 'player', 15]], notoriety: 3 }, '{fan} paid you {paid} coins for somebody else’s hair.')),
      ],
      ignored: end('ignored', [say('customer', 'Just... a trim.'), say('barber', 'I heard a CHALLENGE!')], { feelings: [['customer', 'barber', 15]] }, 'Word has it the wedding photos are all from one side.'),
      blasted: { customer: 'On my WEDDING DAY!', barber: 'Now THAT’S a blow-dry!', fan: 'Again! AGAIN!' },
    },
  ],
};
