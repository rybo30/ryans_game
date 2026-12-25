import type { WStory } from '../wStory';
import { does, end, fights, limps, person, runs, say, tries } from './writing';

/** Two police officers fall out over who keeps the bribe (the user's premise, 2026-12-25). */
export const THE_ENVELOPE: WStory = {
  id: 'the-envelope',
  lead: 'officer',
  roles: {
    officer: ['officer'],
    partner: ['officer'],
    briber: ['gang-member', 'shop-owner'],
    inspector: ['politician'],
    pauper: ['unemployed', 'worker'],
  },
  beats: [
    // 1. High: a lovely fat envelope.
    {
      id: 'finders-keepers',
      setting: ['street'],
      cast: [person('officer', -1), person('partner', 1)],
      lines: [
        say('officer', 'Look at it. Feel how HEAVY it is.'),
        say('partner', 'Our best bribe yet! I’m so proud of us!'),
        say('officer', 'Us? It was handed to ME.'),
        say('partner', 'It was handed in my DIRECTION!'),
        say('officer', 'I did the looking away!'),
        say('partner', 'I looked away FIRST! You were still blinking!'),
        say('officer', 'I’ve got a boat to pay for!'),
        say('partner', 'We live nowhere near WATER!'),
      ],
      ask: '{officer} and {partner} each have hold of one end of an envelope. They’d like a neutral third party.',
      options: [
        does('split', 'Suggest they split it', end('split-bribe', [say('partner', 'Half each? Like some kind of FAIR person?'), say('officer', 'Fine. But I’m keeping the envelope. It’s a good envelope.')], { pays: [{ from: 'officer', to: 'partner', coins: 5 }], feelings: [['officer', 'player', 5], ['partner', 'player', 10]] })),
        does('evidence', 'Point out that it’s evidence of a crime', end('called-it-evidence', [say('officer', 'Evidence? Of WHAT crime?'), say('partner', '...Oh, OURS. Oh no. Quick, put it in your sock.')], { feelings: [['officer', 'player', -5]] })),
        does('snatch', 'Take a handling fee while they argue', end('took-a-fee', [say('officer', 'It feels lighter. Does it feel lighter?'), say('partner', 'YOU’VE been at it!'), say('officer', 'YOU’VE been at it!')], { pays: [{ from: 'officer', to: 'player', coins: 10 }], notoriety: 8, feelings: [['officer', 'partner', -10]] }, 'You helped yourself to {paid} coins. Your notoriety went up.')),
      ],
      ignored: end('ignored', [say('officer', 'Rock, paper, handcuffs?'), say('partner', 'You ALWAYS pick handcuffs.')]),
      blasted: { officer: 'You’re under... OW!', partner: 'The envelope! Save the ENVELOPE!' },
    },
    // 2. Down: the customer wants a refund.
    {
      id: 'the-refund',
      setting: ['tavern', 'street'],
      cast: [person('briber', 2), person('officer', -1), person('partner', -2, 1)],
      lines: [
        say('briber', 'I’d like my money back.'),
        say('officer', 'It’s a BRIBE. There’s no receipt.'),
        say('briber', 'I paid you to look away. You ARGUED. In the STREET. Everyone looked!'),
        say('partner', 'That was mostly {officer}.'),
        say('briber', 'I got a parking ticket, too. During the crime!'),
        say('partner', '...I’ve got targets.'),
        say('briber', 'I’m telling EVERYONE. One star.'),
        say('officer', 'Not a REVIEW! This is all your fault, {partner}!'),
      ],
      ask: 'An unhappy customer, and two officers with nothing left in the envelope.',
      options: [
        fights('fight', 'See {briber} off', '{briber}', [{ speciesId: 'pyrowasp', levelShare: 0.8 }], end('saw-off-briber', [say('briber', 'TWO stars! For the entertainment!'), say('officer', 'You’d have made a terrible officer. You actually DID something.')], { feelings: [['officer', 'player', 15], ['partner', 'player', 10], ['briber', 'player', -15]] }, undefined, limps('briber')), end('lost-to-briber', [say('briber', 'That’s for the parking ticket!'), say('partner', 'Should we have helped?'), say('officer', 'We were looking away.')], { feelings: [['officer', 'player', 5]] })),
        does('refund', 'Tell the officers to pay up', end('got-refund', [say('officer', 'A refund. For a bribe. I’ve never been so ashamed.'), say('briber', 'Pleasure doing crime with you.')], { pays: [{ from: 'officer', to: 'briber', coins: 10 }], feelings: [['briber', 'player', 15], ['officer', 'player', -10]] })),
        does('voucher', 'Suggest a voucher', end('gave-voucher', [say('partner', 'Good for one free crime. Not valid on Sundays.'), say('briber', 'Ooh. Can I give it as a gift?')], { feelings: [['briber', 'player', 10], ['partner', 'player', 10], ['officer', 'player', 5]] })),
      ],
      ignored: end('ignored', [say('briber', 'I’m taking my crime ELSEWHERE.'), say('officer', 'Wait! We do a loyalty card!')], {}, 'Word has it the officers blame each other, and now patrol opposite sides of every street.'),
      blasted: { briber: 'I’d like a refund for THAT too!', officer: 'Assaulting an... ow... an officer!', partner: 'I saw nothing! I can’t see ANYTHING!' },
    },
    // 3. Up: they go into business properly.
    {
      id: 'the-rota',
      setting: ['street'],
      cast: [person('officer', -1), person('partner', 1), person('briber', 3)],
      lines: [
        say('officer', 'We’ve made up! We talked it through!'),
        say('partner', 'We’ve got a ROTA! I’m bribed on Tuesdays!'),
        say('officer', 'There’s a queue. An orderly queue. For CORRUPTION.'),
        say('briber', 'It’s honestly the best service in town.'),
        say('briber', 'I used my voucher! It was MAGICAL!', { if: 'gave-voucher' }),
        say('partner', 'We’ve never been closer. We finish each other’s...'),
        say('officer', '...sentences. We REDUCE them. Ten percent off!'),
        say('partner', 'I bought you something. It’s an oar.'),
      ],
      ask: 'Crime is up, crime-fighting is down, and {officer} is holding an oar and trying not to cry.',
      options: [
        does('congratulate', 'Congratulate them', end('congratulated', [say('officer', 'You’ve been here from the start! You’re like a godparent to this bribe!'), say('partner', 'Have a medicine. It fell off an evidence shelf.')], { items: { medicine: 1 }, feelings: [['officer', 'player', 10], ['partner', 'player', 10]] }, '{partner} gave you a medicine.')),
        does('slogan', 'Suggest they put up a sign', end('put-up-sign', [say('partner', '“HONEST BRIBES, FAIR PRICES.” It’s perfect!'), say('officer', 'Put it up high, where EVERYONE can see it!')], { feelings: [['officer', 'player', 10], ['partner', 'player', 15]] })),
        does('scold', 'Tell them this is still very wrong', end('scolded', [say('officer', 'Wrong? We’ve got a ROTA.'), say('partner', 'Wrong things don’t have rotas. Everyone knows that.')], { feelings: [['officer', 'player', -5]] })),
      ],
      ignored: end('ignored', [say('partner', 'Next, please!')], {}, 'Word has it the officers won an award for customer service. They’d bribed the judges.'),
      blasted: { officer: 'My OAR!', partner: 'Not on a TUESDAY!', briber: 'Three stars!' },
    },
    // 4. Lowest: someone important has heard.
    {
      id: 'the-inspection',
      setting: ['street'],
      cast: [person('inspector', 2), person('officer', -1), person('partner', -2, 1)],
      lines: [
        say('inspector', 'I hear there’s bribery in this police force.'),
        say('officer', 'I’m shocked. Look at my shocked face.'),
        say('inspector', 'There’s a SIGN.', { if: 'put-up-sign' }),
        say('inspector', 'There’s a ROTA.', { unless: 'put-up-sign' }),
        say('inspector', 'It’s a disgrace. Months of it! And where’s MY share?'),
        say('partner', 'It was {officer}! All of it! {officer} has a BOAT!'),
        say('officer', 'You... you bought me the OAR.'),
        say('inspector', 'One of you hands over everything by tomorrow, or one of you takes the blame.'),
        say('officer', 'I thought we were partners.'),
      ],
      ask: '{inspector} wants a share or a scapegoat. The oar is on the ground.',
      options: [
        fights('fight', 'Send {inspector} packing', '{inspector}', [{ speciesId: 'aerobat', levelShare: 0.8 }, { speciesId: 'mosacroc', levelShare: 0.85 }], end('sent-packing', [say('inspector', 'I’ll be back! With a COMMITTEE!'), say('officer', 'Why did you help US? We’re AWFUL.')], { feelings: [['officer', 'player', 15], ['inspector', 'player', -20]], notoriety: 3 }, undefined, limps('inspector')), end('lost-to-inspector', [say('inspector', 'By tomorrow. All of it.'), say('officer', 'There’s only one thing left to do. I just don’t know what it is.')], { feelings: [['officer', 'player', 5]] })),
        does('oar', 'Pick up the oar and give it to {partner}', end('returned-oar', [say('partner', 'I saved up for this. With my own bribes.'), say('officer', 'It’s the nicest thing anybody ever stole for me.')], { feelings: [['officer', 'player', 15], ['partner', 'player', 15], ['officer', 'partner', 20]] })),
        does('blame', 'Say it was all {partner}', end('blamed-partner', [say('partner', 'ME? I only did TUESDAYS!'), say('officer', 'Leave it. No. I can’t let {partner} take this alone.')], { disgraces: [['partner', 10]], feelings: [['partner', 'player', -20]] })),
      ],
      ignored: end('ignored', [say('inspector', 'I’ll take it all, then. And the oar.')], { pays: [{ from: 'officer', to: 'inspector', coins: 20 }] }, 'Word has it {inspector} runs the rota now. Prices have gone up.'),
      blasted: { inspector: 'Do you know who I AM?', officer: 'The BOAT FUND!', partner: 'We confess! We CONFESS!' },
    },
    // 5. High: what to do with the envelope.
    {
      id: 'the-last-envelope',
      setting: ['street'],
      cast: [person('officer', -1), person('partner', 1), person('pauper', 3)],
      lines: [
        say('officer', 'This is all of it. Every bribe. It’s a very full envelope.'),
        say('partner', 'I don’t even want my Tuesdays any more.'),
        say('pauper', 'Excuse me. I’ve lost my purse. Can the police help?'),
        say('officer', 'Help? ...With police work?'),
        say('partner', 'We could TRY. Do you remember how it goes?'),
        say('officer', 'I think there’s a notebook.'),
        say('officer', 'You’ve been here since the start. What do we do with this?'),
      ],
      ask: 'One envelope, two officers, one lost purse.',
      options: [
        does('give', 'Give it to {pauper}', end('gave-it-away', [say('pauper', 'This isn’t my purse. My purse was EMPTY.'), say('partner', 'It’s your purse now.'), say('officer', 'I feel strange. Warm. Is this a stroke, or is it JUSTICE?')], { pays: [{ from: 'officer', to: 'pauper', coins: 25 }, { from: 'partner', to: 'pauper', coins: 25 }], feelings: [['pauper', 'player', 25], ['officer', 'player', 20], ['partner', 'player', 20], ['officer', 'partner', 25]] }, '{pauper} went home with {paid} coins. Nobody looked away.')),
        does('boat', 'Buy the boat. Together', end('bought-boat', [say('officer', 'We still don’t live near WATER.'), say('partner', 'We’ve got an oar. We’ll get there.'), say('pauper', 'So is that a no about the purse?')], { feelings: [['officer', 'player', 25], ['partner', 'player', 25], ['officer', 'partner', 40], ['pauper', 'player', -10]], items: { revive: 1 } }, 'The boat is called “The Envelope”. {partner} gave you a revive.')),
        tries('grab', 'Grab the envelope and run', 0.6, end('grabbed-it', [say('officer', 'STOP! POLICE! ...Oh, that felt GOOD.'), say('partner', 'We’re doing it! We’re CHASING somebody!')], { pays: [{ from: 'officer', to: 'player', coins: 25 }], notoriety: 20, feelings: [['officer', 'player', -25], ['partner', 'player', -25], ['officer', 'partner', 15]] }, 'You got away with {paid} coins. At least it’s brought them together.'), end('fumbled-it', [say('partner', 'I caught somebody! I’ve never CAUGHT anybody!'), say('officer', 'Let them go. This is the happiest day of our lives.')], { notoriety: 10, feelings: [['officer', 'partner', 25]] }, 'They let you off. They were too proud to be angry.')),
      ],
      ignored: end('ignored', [say('partner', 'Let’s find that purse.'), say('officer', 'I’ll bring the oar.')], { feelings: [['officer', 'partner', 20]] }, 'Word has it they found the purse. It took four days and a boat.', runs('officer')),
      blasted: { officer: 'We’d just turned GOOD!', partner: 'It’s raining bribes!', pauper: 'I only wanted my PURSE!' },
    },
  ],
};
