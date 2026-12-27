import type { WStory } from '../wStory';
import { does, end, fights, limps, person, runs, say, tries } from './writing';

/**
 * The player walks in on an assassin at work, and picks a side (the user, 2026-12-27). It's a real assassin, a real
 * target and a real client: at the end the target can really be killed (`kills`), and the client really gets the lot.
 */
export const WRONG_PLACE_WRONG_TIME: WStory = {
  id: 'wrong-place-wrong-time',
  lead: 'killer',
  roles: {
    killer: ['gang-member'],
    target: ['shop-owner', 'worker'],
    client: ['shop-owner', 'worker', 'unemployed'],
  },
  beats: [
    // 1. High: the player strolls into a murder.
    {
      id: 'the-long-coat',
      setting: ['street'],
      cast: [person('killer', 1), person('target', -1)],
      lines: [
        say('target', 'Lovely day! I like your coat. It’s very... full.'),
        say('killer', 'Thank you. It’s just me in here.'),
        say('target', 'It growled.'),
        say('killer', 'I skipped lunch.'),
        say('target', 'It’s got a TAIL.'),
        say('killer', 'It’s from Paris. Could you turn round and admire that wall?'),
        say('target', 'Ooh, what a nice wall!'),
        say('killer', 'Isn’t it. Hold still.'),
      ],
      ask: '{target} is admiring a wall. Behind them, {killer} is slowly unbuttoning a coat with a creature in it. Nobody else has seen.',
      options: [
        does('shout', 'Shout “LOOK OUT!”', end('shouted', [say('target', 'Look out for WHAT? Where? Is it the wall?'), say('killer', 'You! You SAW me! Nobody’s supposed to SEE me!')], { feelings: [['target', 'player', 20], ['killer', 'player', -10]] }, undefined, runs('killer', 'target'))),
        does('hold', 'Offer to hold the coat', end('held-the-coat', [say('killer', 'Would you? It keeps biting the lining.'), say('target', 'Is that a CREATURE? I’m late! I’m late for something!')], { feelings: [['killer', 'player', 15], ['target', 'player', -10]], notoriety: 5 }, 'Your notoriety went up a little.', runs('target'))),
        does('lamp', 'Pretend to be a lamp post', end('lamp-post', [say('target', 'Was that lamp post always there?'), say('killer', 'It’s BREATHING. We’ve got a witness. I’ve never had a witness!')], {}, undefined, runs('target'))),
      ],
      ignored: end('ignored', [say('target', 'Well, I’ve seen the wall now. Bye!'), say('killer', 'Wait! There’s... another wall!')]),
      blasted: { killer: 'My COAT!', target: 'The WALL! It was so NICE!' },
    },
    // 2. Down: witnesses are a problem.
    {
      id: 'the-witness',
      setting: ['tavern', 'street'],
      cast: [person('killer', 1), person('client', -1)],
      names: ['target'],
      lines: [
        say('client', 'I paid for ONE dead {target}. How many have I got?'),
        say('killer', 'At the moment? None. We’re running at none.'),
        say('killer', 'There was a witness.'),
        say('client', 'Then do the witness as well!'),
        say('killer', 'That’s extra. That’s a whole separate form.'),
        say('killer', 'They held my coat, though. They were very polite.', { if: 'held-the-coat' }),
        say('killer', 'They SHOUTED at me.', { if: 'shouted' }),
        say('killer', 'It was a very good lamp post.', { if: 'lamp-post' }),
        say('client', 'What did this witness look like?'),
        say('killer', 'Like... that. Exactly like THAT.'),
      ],
      ask: '{killer} and {client} are both looking at you.',
      options: [
        fights('fight', '“You’ll never take me alive”', '{killer}', [{ speciesId: 'vulcanstag', levelShare: 0.85 }, { speciesId: 'pterohawk', levelShare: 0.8 }], end('beat-the-killer', [say('killer', 'I only wanted to TALK! There’s a leaflet!'), say('client', 'I’m paying for THIS?')], { feelings: [['killer', 'player', -5], ['client', 'killer', -10]] }, undefined, limps('killer')), end('lost-to-killer', [say('killer', 'I could finish you off. But it’s nearly five, and I don’t do overtime.')], { feelings: [['killer', 'player', 5]] })),
        does('hush', 'Say you saw nothing, for a price', end('took-hush-money', [say('killer', 'Here. It’s my bus money. I’ll have to walk home from murders now.'), say('client', 'That was MY money first.')], { pays: [{ from: 'killer', to: 'player', coins: 25 }], feelings: [['killer', 'player', 5]] }, 'You were paid {paid} coins to have seen nothing.')),
        does('why', 'Ask what {target} ever did', end('asked-why', [say('client', 'They waved at me. I waved back. They were waving at somebody BEHIND me.'), say('killer', 'That’s... is that IT? I’ve been practising all WEEK.')], { feelings: [['killer', 'player', 10], ['killer', 'client', -10]] })),
      ],
      ignored: end('ignored', [say('killer', 'They’ve gone all quiet. I think that’s a yes.'), say('client', 'A yes to WHAT?')], {}, 'Word has it an assassin gave up on a job because the paperwork for the witness was too long.'),
      blasted: { killer: 'That’s going on the FORM!', client: 'I’ll have YOU done next!' },
    },
    // 3. Up: the assassin has got to know the target.
    {
      id: 'the-nice-lunch',
      setting: ['cafe', 'street'],
      cast: [person('killer', 1), person('target', -1)],
      lines: [
        say('target', 'We’ve had lunch three times now! {killer} keeps turning up wherever I go!'),
        say('killer', 'It’s called research.'),
        say('target', 'Nobody’s ever asked what time I go to bed before. Or which window.'),
        say('killer', 'I made a little map. It’s got your favourite bench on it.'),
        say('target', 'That’s the kindest thing anybody has ever done!'),
        say('killer', 'I know. I feel awful. I’ve bought a birthday card. The birthday’s in MARCH.'),
        say('target', 'Will you come to my party?'),
        say('killer', '...I’d love to come to your party.'),
      ],
      ask: '{killer} is supposed to kill {target}, and has just agreed to bring the crisps.',
      options: [
        does('friends', 'Tell {killer} it’s all right to have friends', end('said-friends', [say('killer', 'I had a friend once. Then somebody paid me.'), say('target', 'You’re so FUNNY! Isn’t {killer} funny?')], { feelings: [['killer', 'target', 25], ['killer', 'player', 10]] })),
        does('job', 'Remind {killer} there’s a job to do', end('said-job', [say('killer', 'You’re right. I’m a professional. A professional who’s bringing crisps.'), say('target', 'What job? Are you two in a BAND?')], { feelings: [['killer', 'player', 10], ['target', 'player', -5]], notoriety: 3 })),
        does('tell', 'Tell {target} the truth', end('told-target', [say('target', 'An assassin? {killer}? Don’t be silly. {killer} cried at a DUCK.'), say('killer', 'It was a very small duck.')], { feelings: [['target', 'player', 10], ['killer', 'player', -5]], items: { medicine: 1 } }, '{target} thinks you’re not well, and gave you a medicine.')),
      ],
      ignored: end('ignored', [say('killer', 'Do you like cheese and onion?'), say('target', 'I LOVE cheese and onion!')], { feelings: [['killer', 'target', 20]] }, 'Word has it an assassin went to their own target’s party, and won the raffle.'),
      blasted: { killer: 'NOT the crisps!', target: 'Is this the BAND?' },
    },
    // 4. Lowest: the client wants what they paid for.
    {
      id: 'the-deadline',
      setting: ['tavern', 'street'],
      cast: [person('client', -1), person('killer', 1)],
      names: ['target'],
      lines: [
        say('client', 'I saw you. At a PARTY. In a HAT.'),
        say('killer', 'It was undercover work.'),
        say('client', 'You did the CONGA with {target}!'),
        say('killer', 'It was undercover conga.'),
        say('client', 'Tonight. Or I pay somebody else, and I pay them for TWO.'),
        say('killer', 'Two? Who’s the other... oh. Oh, it’s me.'),
        say('killer', 'I’m the best at my job I’ve ever been, and I’ve never wanted to do it less.'),
      ],
      ask: '{killer} still has the party hat on. The elastic has gone.',
      options: [
        fights('fight', 'Tell {client} it’s off', '{client}', [{ speciesId: 'stonecamel', levelShare: 0.85 }, { speciesId: 'flarebear', levelShare: 0.85 }], end('beat-the-client', [say('client', 'I’ll be writing to your BOSS about this!'), say('killer', 'You did that for me? I don’t even know which side you’re ON.')], { feelings: [['killer', 'player', 15], ['client', 'player', -20]] }, undefined, limps('client')), end('lost-to-client', [say('client', 'Tonight. And take that hat OFF.'), say('killer', 'I’ll keep it in my pocket.')], { feelings: [['client', 'player', -10], ['killer', 'player', 5]] })),
        does('agree', 'Agree that a deal’s a deal', end('deal-is-a-deal', [say('client', 'Thank you! At last! Somebody with STANDARDS!'), say('killer', 'I’ll go and find my other coat.')], { feelings: [['client', 'player', 15], ['killer', 'player', -5]] })),
        tries('refund', 'Suggest a refund', 0.5, end('got-a-refund', [say('client', 'Fine! Give it back! I’ll buy a HEDGE instead, and never see {target} again!'), say('killer', 'A hedge. All this time. We could have got you a HEDGE.')], { pays: [{ from: 'killer', to: 'client', coins: 30 }], feelings: [['killer', 'player', 15]] }), end('no-refund', [say('client', 'I don’t want my money back. I want {target} to stop WAVING.')], { feelings: [['client', 'player', -5]] })),
      ],
      ignored: end('ignored', [say('client', 'Tonight!'), say('killer', 'Tonight. After the washing up.')], {}, 'Word has it an assassin has left town in a party hat, and that two people are very relieved.', runs('killer')),
      blasted: { client: 'Do that to THEM, not ME!', killer: 'My party HAT!' },
    },
    // 5. High: the wall again.
    {
      id: 'the-wall-again',
      setting: ['street'],
      cast: [person('killer', 1), person('target', -1), person('client', 4)],
      lines: [
        say('target', 'You brought me back to our wall!'),
        say('killer', 'I did. Could you... turn round and admire it?'),
        say('client', 'Get ON with it. I’ve got a cake in the oven.', { unless: 'got-a-refund' }),
        say('client', 'I only came to see how the hedge money was doing.', { if: 'got-a-refund' }),
        say('target', 'I’ll shut my eyes! Is it a surprise?'),
        say('killer', 'It’s... yes. It’s quite a big surprise.'),
        say('killer', 'You. Witness. You’ve seen all of it. Tell me what to do.'),
      ],
      ask: '{target} has their eyes shut and is smiling. {killer} has one button left to undo. It’s up to you.',
      options: [
        does('spare', '“Put the coat down”', end('spared', [say('killer', 'I’m out. I’m going to be a florist. {target}, you can open your eyes.'), say('target', 'A PLANT POT! It’s just what I wanted!'), say('client', 'I’ve been robbed. I’ve been robbed of a MURDER.')], { feelings: [['target', 'player', 40], ['killer', 'player', 25], ['killer', 'target', 30], ['client', 'player', -30]], items: { revive: 1 } }, '{target} is alive, and has no idea why you’re crying. They gave you a revive.')),
        does('client', 'Point out who’s paying for it', end('named-client', [say('target', '{client}? But I WAVE at you! Every DAY!'), say('client', 'Everyone’s looking. Why is everyone LOOKING?'), say('killer', 'You know what? It DOES feel better out in the open.')], { disgraces: [['client', 40], ['killer', 10]], feelings: [['target', 'player', 35], ['target', 'client', -60], ['client', 'player', -40]] }, 'The whole street knows what {client} paid for. {target} has started waving with one finger.', runs('client'))),
        does('nod', 'Nod', end('nodded', [say('killer', 'Sorry. You were my favourite one.'), say('client', 'Finally! ...It’s very quiet without the waving, isn’t it.'), say('killer', 'I’m keeping the hat.')], { kills: { target: 'target', hirer: 'client', by: 'killer' }, pays: [{ from: 'client', to: 'player', coins: 40 }], notoriety: 30, feelings: [['killer', 'player', 10], ['client', 'player', 20]] }, '{target} is gone, and {client} has everything they owned. You were given {paid} coins for being so understanding.', { exits: { target: 'ghost' } }), { if: '@can-be-killed' }),
      ],
      ignored: end('ignored', [say('killer', 'They’ve gone. I’ve got to decide things by MYSELF?'), say('target', 'Can I open my eyes yet?')], { feelings: [['killer', 'target', 20]] }, 'Word has it an assassin stood behind somebody for an hour, and then gave them a plant.'),
      blasted: { killer: 'WHOSE side are you ON?', target: 'It IS a surprise!', client: 'My CAKE!' },
    },
  ],
};
