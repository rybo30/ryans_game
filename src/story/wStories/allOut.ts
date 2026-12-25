import type { WStory } from '../wStory';
import { does, end, fights, limps, owner, person, say } from './writing';

const PLACES = ['tavern', 'cafe', 'clothing', 'barber', 'shop', 'factory', 'mine', 'farm'] as const;

/**
 * Workers fed up with low wages walk out (the user's premise, 2026-12-25). It's real: the business takes nothing and they
 * earn nothing until the owner gives in or has held out five days, and the wages change to match (simulation/disputes.ts).
 */
export const ALL_OUT: WStory = {
  id: 'all-out',
  lead: 'worker',
  roles: {
    owner: ['owner:tavern', 'owner:cafe', 'owner:clothing', 'owner:barber', 'owner:shop', 'owner:factory', 'owner:mine', 'owner:farm'],
    worker: ['worksFor:owner'],
    scab: ['unemployed', 'worker'],
  },
  beats: [
    {
      id: 'the-raise',
      setting: PLACES,
      disputable: 'strike',
      cast: [owner('owner', 0), person('worker', 2)],
      lines: [
        say('worker', 'About that raise.'),
        say('owner', 'I’ve raised your chair! Two inches!'),
        say('worker', 'I haven’t GOT a chair.'),
        say('owner', 'And now it’s two inches higher!'),
        say('worker', 'You said there’d be a bonus.'),
        say('owner', 'There WAS! I gave you a wave! Nobody else got a wave!'),
        say('worker', 'I can’t eat a WAVE.'),
        say('owner', 'Not with THAT attitude.'),
      ],
      ask: '{worker} has the face of somebody doing sums. {owner} waves at you.',
      options: [
        does('worker', 'Tell {worker} they deserve better', end('backed-worker', [say('worker', 'I DO, don’t I? I’ve been here so long I’ve got a favourite FLOORBOARD.'), say('owner', 'That floorboard’s company property.')], { feelings: [['worker', 'player', 20], ['owner', 'player', -10]] })),
        does('owner', 'Wave back', end('waved-back', [say('owner', 'See? THAT’S how you take a bonus!'), say('worker', 'Right. That’s it. That’s the last WAVE.')], { feelings: [['owner', 'player', 15], ['worker', 'player', -5]] })),
        does('books', 'Ask to see the profits', end('asked-profits', [say('owner', 'What profits? This? This is a DIFFERENT hat I bought.'), say('worker', 'That’s FOUR hats this week.')], { feelings: [['worker', 'player', 15], ['owner', 'player', -5]] })),
      ],
      ignored: end('ignored', [say('worker', 'I’ll just... wave at the baker, then, shall I?')]),
      blasted: { owner: 'That’s coming out of your WAGES!', worker: 'What WAGES?' },
    },
    {
      id: 'walkout',
      waitsFor: '@can-strike',
      setting: ['street'],
      cast: [person('worker', 0), person('owner', 3)],
      lines: [
        say('worker', 'I’m going on strike!'),
        say('owner', 'You can’t strike! Who’ll do the WORK?'),
        say('worker', 'That’s... that’s how it WORKS.'),
        say('owner', 'I’ll do it myself! How hard can it be?'),
        say('worker', 'Do you know where the ON switch is?'),
        say('owner', 'There’s a SWITCH?'),
        say('worker', 'I’ve never done this before. My knees are knocking. Is that normal?'),
      ],
      ask: '{worker} has one foot off the premises. No pay from here on. It’s now or never.',
      options: [
        does('strike', 'Shout “EVERYBODY OUT!”', end('called-strike', [say('worker', 'EVERYBODY OUT! That felt AMAZING!'), say('owner', 'Come back! I’ll give you TWO waves!')], { dispute: 'strike', feelings: [['worker', 'player', 25], ['owner', 'player', -15]] }, 'The strike is on. No work gets done until {owner} gives in, or holds out for five days.')),
        does('fund', 'Start a strike fund (10 coins)', end('started-fund', [say('worker', 'For ME? I can strike on a full STOMACH!'), say('owner', 'That’s CHEATING!')], { dispute: 'strike', pays: [{ from: 'player', to: 'worker', coins: 10 }], feelings: [['worker', 'player', 35], ['owner', 'player', -15]] }, 'You put {paid} coins in the strike fund. Nothing gets done until {owner} gives in, or holds out for five days.'), { needsCoins: 10 }),
        does('switch', 'Show {owner} the switch', end('showed-switch', [say('owner', '*click* It’s ALIVE! It’s doing something! It’s doing it to my SLEEVE!'), say('worker', 'I’ll be outside.')], { dispute: 'strike', feelings: [['owner', 'player', 10], ['worker', 'player', -5]] }, 'The strike is on. No work gets done until {owner} gives in, or holds out for five days.')),
      ],
      ignored: end('ignored', [say('worker', 'I’m doing it. I’m OUT. Oh, it’s cold.')], { dispute: 'strike' }, 'The strike went ahead without you. Nothing’s getting done at {owner}’s until somebody cracks.'),
      blasted: { worker: 'We didn’t VOTE for that!', owner: 'I’ll never find the switch NOW!' },
    },
    {
      id: 'picket',
      skipIf: '@settled',
      setting: PLACES,
      cast: [owner('owner', 0), person('worker', 2), person('scab', 4)],
      lines: [
        say('owner', 'I’ve hired somebody NEW! {scab}! Get in there!'),
        say('scab', 'What’s the pay?'),
        say('owner', 'There’s a wave.'),
        say('scab', '...I’m with the picket line.'),
        say('worker', 'WELCOME! There’s soup!'),
        say('owner', 'There’s SOUP?'),
        say('worker', 'Not for you!'),
        say('owner', 'I glued myself to the counter this morning. I’ve been here for HOURS.'),
      ],
      ask: 'The picket line’s twice as long as it was, and it smells wonderful. {owner} can’t get over to it.',
      options: [
        does('sing', 'Lead a song', end('led-song', [say('scab', '♪ You can’t eat a WAAAVE! ♪'), say('worker', '♪ No, you can’t eat a WAVE! ♪ I’ve got GOOSEBUMPS!')], { feelings: [['worker', 'player', 20], ['scab', 'player', 20]] })),
        does('unglue', 'Unstick {owner}', end('unstuck-owner', [say('owner', 'Thank you. That’s the nicest anybody’s been to me all week.'), say('worker', 'You could’ve left the SLEEVE.')], { feelings: [['owner', 'player', 25], ['worker', 'player', -5]] })),
        does('soup', 'Take {owner} some soup', end('took-soup', [say('owner', 'It’s so GOOD. Who made this?'), say('worker', 'I did. On what you pay me.'), say('owner', '...There’s no meat in it.'), say('worker', 'No.')], { feelings: [['owner', 'player', 15], ['worker', 'player', 15], ['owner', 'worker', 10]] })),
      ],
      ignored: end('ignored', [say('worker', 'One more verse! From the TOP!')], {}, 'Word has it the picket line has a choir now, and {owner} has been humming along.'),
      blasted: { owner: 'I’m STILL stuck!', worker: 'The SOUP!', scab: 'It’s my first DAY!' },
    },
    {
      id: 'cold-soup',
      skipIf: '@settled',
      setting: ['street'],
      cast: [person('worker', -1), person('owner', 2)],
      lines: [
        say('worker', 'The soup’s run out. And the rent’s due.'),
        say('worker', 'My little one asked why I’m home so much. I said it’s a holiday.'),
        say('owner', 'I sold the hats.'),
        say('worker', 'All of them?'),
        say('owner', 'I tried to do your job for a day. ONE day. My back went. Then my front.'),
        say('owner', 'If I pay more, I might go under. If I don’t, I’ve got nobody.'),
        say('worker', 'If I go back for the same, I’ll never look you in the eye again.'),
      ],
      ask: 'Neither of them is shouting any more. That’s what makes it awful.',
      options: [
        does('givein', 'Tell {owner} to pay up', end('talked-into-raise', [say('owner', 'A real one. Not a wave. An actual RAISE.'), say('worker', '...Can I still have the wave?')], { settles: 'gave-in', feelings: [['worker', 'player', 30], ['owner', 'player', 5], ['owner', 'worker', 20]] }, '{owner} has given in. Wages are up.')),
        does('goback', 'Tell {worker} to go back', end('sent-back', [say('worker', 'For less? After all that?'), say('owner', 'It’s nothing personal. That’s the trouble, isn’t it?')], { settles: 'held-out', feelings: [['worker', 'player', -35], ['owner', 'player', 20]] }, 'The strike has collapsed. {owner} has cut wages.')),
        fights('fight', 'Make {owner}’s mind up', '{owner}', [{ speciesId: 'rhino', levelShare: 0.8 }, { speciesId: 'terratortoise', levelShare: 0.8 }], end('fought-for-wages', [say('owner', 'I’ll PAY! I’ll pay! My back’s gone AGAIN!'), say('worker', 'I didn’t ask you to do that. But... thank you.')], { settles: 'gave-in', feelings: [['worker', 'player', 20], ['owner', 'player', -25]], notoriety: 5 }, '{owner} has given in. Wages are up.', limps('owner')), end('lost-over-wages', [say('owner', 'I can still win SOMETHING, then.'), say('worker', 'We’ll just have to see who cracks.')], { feelings: [['worker', 'player', 10], ['owner', 'player', -10]] })),
        does('wait', 'Sit with them for a bit', end('sat-with-them', [say('worker', 'You don’t have to say anything.'), say('owner', 'It’s nice, this. We never sat down before.')], { feelings: [['worker', 'player', 15], ['owner', 'player', 15], ['owner', 'worker', 10]] }, 'It’s down to who cracks first. Look out for them when it’s over.')),
      ],
      ignored: end('ignored', [say('worker', 'Another day, then.'), say('owner', 'Another day.')], {}, 'Word has it the strike will go on until {owner} cracks, or five days are up.'),
      blasted: { worker: 'As if today wasn’t BAD enough!', owner: 'My FRONT!' },
    },
    {
      id: 'back-to-work',
      setting: PLACES,
      waitsFor: '@settled',
      cast: [owner('owner', 0), person('worker', 2)],
      lines: [
        say('worker', 'I got PAID! Look! It’s heavy! It makes a NOISE!', { if: '@gave-in' }),
        say('owner', 'And I haven’t gone under! I’ve gone SIDEWAYS!', { if: '@gave-in' }),
        say('worker', 'So that’s that, then. Less than before.', { if: '@held-out' }),
        say('owner', 'I won. I went home and told nobody.', { if: '@held-out' }),
        say('owner', 'I found something out. While you were gone.'),
        say('owner', 'That floorboard squeaks when you’re happy. It didn’t squeak all week.'),
        say('worker', 'You noticed my floorboard?'),
        say('owner', 'I’ve bought you something. It’s a chair.'),
      ],
      ask: '{owner} has put the chair by the floorboard. It’s two inches too high. {worker} looks at you.',
      options: [
        does('sit', 'Tell {worker} to try it', end('sat-in-chair', [say('worker', 'It’s ridiculous. I can see over the ROOF. I love it.'), say('owner', '*squeak* There it is!')], { feelings: [['worker', 'player', 25], ['owner', 'player', 25], ['owner', 'worker', 35]], items: { revive: 1 } }, '{worker} gave you a revive. It was taped under the chair.')),
        does('share', 'Tell {owner} to share the takings, too', end('shared-takings', [say('owner', 'SHARE? Like... PARTNERS?'), say('worker', 'Just the one hat’s worth.'), say('owner', 'That’s very fair. I had awful hats.')], { pays: [{ from: 'owner', to: 'worker', coins: 20 }], feelings: [['worker', 'player', 35], ['owner', 'player', 10], ['owner', 'worker', 20]], items: { medicine: 2 } }, '{owner} shared out {paid} coins. {worker} gave you 2 medicine.')),
        does('bill', 'Send them both a bill for your time', end('billed-them', [say('worker', 'You charged us? For CARING?'), say('owner', 'I’ve got to say, I admire it.')], { pays: [{ from: 'owner', to: 'player', coins: 10 }, { from: 'worker', to: 'player', coins: 5 }], feelings: [['worker', 'player', -30], ['owner', 'player', 5]] }, 'You were paid {paid} coins in industrial relations fees.')),
      ],
      ignored: end('ignored', [say('worker', 'It’s a good chair.'), say('owner', 'It’s a good floorboard.')], { feelings: [['owner', 'worker', 20]] }, 'Word has it {worker} runs the place on Tuesdays, and {owner} makes the soup.'),
      blasted: { worker: 'My CHAIR! I’ve had it for ONE MINUTE!', owner: 'Everybody OUT!' },
    },
  ],
};
