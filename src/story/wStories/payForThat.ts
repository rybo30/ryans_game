import type { WStory } from '../wStory';
import { does, end, fights, limps, owner, person, runs, say, tries } from './writing';

/** Somebody runs out of a clothes shop with the owner right behind them (the user's premise, 2026-12-25). */
export const PAY_FOR_THAT: WStory = {
  id: 'pay-for-that',
  lead: 'runner',
  roles: {
    keeper: ['owner:clothing', 'owner:luxury', 'owner:shop'],
    runner: ['unemployed', 'worker', 'catcher'],
    onlooker: ['worker', 'unemployed', 'shop-owner'],
    thief: ['unemployed', 'worker', 'catcher'],
  },
  beats: [
    // 1. High: the getaway.
    {
      id: 'stop-thief',
      setting: ['clothing', 'luxury'],
      cast: [person('runner', 2), owner('keeper', 0)],
      lines: [
        say('keeper', 'HEY! You have to PAY for that!'),
        say('runner', 'I’m just trying it on! OUTDOORS!'),
        say('keeper', 'You’ve still got the HANGER in it!'),
        say('runner', 'It’s good for my POSTURE!'),
        say('keeper', 'The label says how much it COSTS!'),
        say('runner', 'I thought that was my SIZE!'),
        say('keeper', 'I can’t run in these shoes! They’re for LOOKING at!'),
        say('runner', 'I’ve never felt so alive! Or so well DRESSED!'),
      ],
      ask: '{runner} is halfway up the street in a stolen coat. {keeper} has already got a stitch.',
      options: [
        does('pay', 'Pay for the coat (15 coins)', end('paid-for-coat', [say('keeper', 'Finally! A customer who stands STILL!'), say('runner', 'You paid? For ME? But now it isn’t even stolen!')], { pays: [{ from: 'player', to: 'keeper', coins: 15 }], feelings: [['runner', 'player', 25], ['keeper', 'player', 20]] }, 'You paid {keeper} {paid} coins for somebody else’s coat.'), { needsCoins: 15 }),
        tries('trip', 'Stick a foot out', 0.5, end('tripped-runner', [say('runner', 'Oof! The coat’s fine! I landed on ME!'), say('keeper', 'Got you! No. I’ve got a sleeve. Just the SLEEVE!')], { feelings: [['runner', 'player', -10], ['keeper', 'player', 15]] }, undefined, runs('runner')), end('tripped-keeper', [say('keeper', 'Oof! Whose FOOT was that?'), say('runner', 'Thank you, stranger!')], { feelings: [['runner', 'player', 15], ['keeper', 'player', -15]] }, undefined, runs('runner'))),
        does('misdirect', 'Point {keeper} the wrong way', end('misdirected-keeper', [say('keeper', 'That way? But I can SEE the... no, you look honest. That way!'), say('runner', '*salutes with a hanger*')], { feelings: [['runner', 'player', 20]], notoriety: 3 }, undefined, runs('keeper'))),
      ],
      ignored: end('ignored', [say('keeper', 'And don’t come BACK! Unless it’s with the COAT!')], {}, undefined, runs('runner')),
      blasted: { runner: 'Mind the COAT!', keeper: 'That’s DRY CLEAN ONLY!' },
    },
    // 2. Down: why.
    {
      id: 'not-a-coat',
      setting: ['street'],
      cast: [person('runner', 0), person('onlooker', 2)],
      lines: [
        say('runner', 'I’ve got a job interview. My first in a year. I needed to look the part.'),
        say('onlooker', 'What part? Which part is THAT?'),
        say('runner', 'It’s a COAT.'),
        say('onlooker', 'It’s a tent. It’s got a little window.'),
        say('runner', '...I thought that was a pocket.'),
        say('runner', 'You paid for this. You paid for a TENT.', { if: 'paid-for-coat' }),
        say('runner', 'I threw away my only good jumper. To make room for the tent.'),
        say('runner', 'I can’t even be a thief properly.'),
      ],
      ask: '{runner} sits down. The tent sits down slightly later.',
      options: [
        does('belt', 'Show {runner} how to belt it', end('belted-it', [say('runner', 'Oh! Oh, that’s... I’ve got a WAIST!'), say('onlooker', 'It’s giving “explorer”. It’s giving “prepared”.')], { feelings: [['runner', 'player', 20]] })),
        does('confidence', 'Say nobody notices clothes anyway', end('gave-confidence', [say('onlooker', 'I noticed. From three streets away.'), say('runner', 'But you REMEMBERED me. That’s what you want in an interview!')], { feelings: [['runner', 'player', 15]] })),
        does('honest', 'Agree that it’s a tent', end('agreed-tent', [say('runner', 'It’s a tent. All right. Then I’ll be the best-dressed TENT they’ve ever met.'), say('onlooker', 'That’s the spirit. Mind the guy ropes.')], { feelings: [['runner', 'player', 5]] })),
      ],
      ignored: end('ignored', [say('runner', 'I’ll just live in it, then.')], {}, 'Word has it {runner} lives in the coat now. It has two rooms.'),
      blasted: { runner: 'It’s not even FIREPROOF!', onlooker: 'You can’t do that to a TENT!' },
    },
    // 3. Up: hired!
    {
      id: 'hired',
      setting: ['cafe', 'street'],
      cast: [person('runner', -1), person('keeper', 1)],
      lines: [
        say('runner', 'I GOT THE JOB! I start straight away!'),
        say('keeper', 'Best interview I’ve ever done! Such STYLE!'),
        say('runner', '*whispers* It’s the same shop. It’s the SAME SHOP.'),
        say('keeper', 'Have we met? You look familiar.'),
        say('runner', 'I’ve just got one of those coats.'),
        say('keeper', 'I’ve got one just like it! Well, I HAD one.'),
        say('runner', '*whispers* I’ve got a name badge. I’ve got a STOOL. Please don’t say anything.'),
      ],
      ask: '{keeper} is proudly shaking hands with the coat thief. {runner} is giving you a very long look.',
      options: [
        does('vouch', 'Say {runner} is the best there is', end('vouched-for-runner', [say('keeper', 'A reference, too! This just gets better!'), say('runner', 'I’m going to be SO good at this. I’m going to pay it all back.')], { feelings: [['runner', 'player', 20], ['keeper', 'player', 5]] })),
        does('hint', 'Admire the coat. Loudly', end('hinted-at-coat', [say('keeper', 'It IS nice. I had one with a little window. Just like... hm.'), say('runner', 'HA HA! LOOK AT THE TIME! I DON’T OWN A CLOCK!')], { feelings: [['runner', 'player', -10], ['keeper', 'player', 5]] })),
        does('discount', 'Ask {runner} for a staff discount', end('asked-discount', [say('runner', 'You’re BLACKMAILING me?'), say('keeper', 'You’re NETWORKING already! What a find!')], { pays: [{ from: 'runner', to: 'player', coins: 5 }], feelings: [['runner', 'player', -15]], notoriety: 3 }, '{runner} gave you {paid} coins of “staff discount”.')),
      ],
      ignored: end('ignored', [say('keeper', 'Your first job is to catch the coat thief!'), say('runner', 'I’ll... keep an eye out.')], {}, 'Word has it {runner} has been employee of the month ever since, and still sweats every time somebody says “coat”.'),
      blasted: { runner: 'On my first DAY!', keeper: 'I’ll need that in a smaller size!' },
    },
    // 4. Lowest: the drawing.
    {
      id: 'the-wanted-poster',
      setting: ['clothing', 'luxury'],
      cast: [owner('keeper', 0), person('runner', 2)],
      lines: [
        say('keeper', 'I’ve drawn the thief! From memory! Put this in the window.'),
        say('runner', 'It’s just a drawing of a coat.'),
        say('keeper', 'I never saw the face. But I’ll never forget that little window.'),
        say('keeper', 'Your friend here said something funny about it. About your coat.', { if: 'hinted-at-coat' }),
        say('runner', 'I... yes. It’s a common... yes.'),
        say('keeper', '{runner}. Why does yours have a HANGER in it?'),
        say('runner', '...It’s good for my posture.'),
        say('keeper', 'I gave you a STOOL.'),
      ],
      ask: '{keeper} looks at the drawing, then the coat, then the drawing. {runner} has gone very quiet.',
      options: [
        fights('fight', 'Hold {keeper} off while {runner} explains', '{keeper}', [{ speciesId: 'aerobat', levelShare: 0.8 }], end('bought-time', [say('keeper', 'Fine! I’m listening! Lying down, but LISTENING!'), say('runner', 'I needed it to get a job. I didn’t know it’d be THIS one. I’m sorry.')], { feelings: [['runner', 'player', 20], ['keeper', 'player', -15]] }, undefined, limps('keeper')), end('no-time', [say('keeper', 'I’ve got a WINDOW DISPLAY in there with more sense than you two!'), say('runner', 'I’m sorry. About the coat. And the stool. I’m sorry about the stool most.')], { feelings: [['runner', 'player', 10]] })),
        does('confess', 'Tell {runner} to own up', end('owned-up', [say('runner', 'It was me. I’m the coat. I was going to pay it back out of my wages.'), say('keeper', 'I haven’t PAID you any wages.'), say('runner', 'That was the flaw in it.')], { feelings: [['runner', 'player', 10], ['keeper', 'player', 10]] })),
        does('you', 'Say that YOU stole it', end('took-the-blame', [say('keeper', 'YOU? But the coat’s on... why would you...'), say('runner', 'Don’t. Don’t do that for me. It was me. It was always me.')], { notoriety: 5, feelings: [['runner', 'player', 30], ['keeper', 'player', 5]] })),
      ],
      ignored: end('ignored', [say('keeper', 'Leave the badge on the counter.'), say('runner', 'Can I keep the stool?')], { feelings: [['runner', 'keeper', -20]] }, 'Word has it {runner} posted the coat back, with a note. {keeper} has read it four times.'),
      blasted: { keeper: 'My DRAWING!', runner: 'Saved by the BANG!' },
    },
    // 5. High: hey, you have to pay for that!
    {
      id: 'full-circle',
      setting: ['clothing', 'luxury'],
      cast: [person('thief', 3), person('runner', 1), owner('keeper', 0)],
      lines: [
        say('keeper', 'I should call the police. I had such high hopes for you.'),
        say('runner', 'I know. I’ll just hang this up, and... HEY!'),
        say('thief', 'I’m just trying them on! OUTDOORS!'),
        say('runner', 'HEY! You have to PAY for that!'),
        say('thief', 'I thought the price was my SIZE!'),
        say('runner', 'That’s MY line! Get BACK here! Those are DRY CLEAN ONLY!'),
        say('keeper', 'Look at that. Look at them GO.'),
      ],
      ask: '{runner} has caught {thief} by the trousers. Which are the stolen ones. Everybody looks at you.',
      options: [
        does('job', 'Tell {keeper} that’s who you want on the door', end('kept-the-job', [say('keeper', 'It takes one to catch one. The stool’s yours.'), say('runner', 'I’ll never steal again! I don’t need to! I get ten percent OFF!'), say('thief', 'Are you hiring?')], { feelings: [['runner', 'player', 30], ['keeper', 'player', 15], ['runner', 'keeper', 30]], items: { revive: 1 } }, '{runner} gave you a revive out of the lost property.')),
        does('payall', 'Pay for everybody’s clothes (30 coins)', end('paid-for-all', [say('thief', 'You’d buy me trousers? You don’t even KNOW me!'), say('runner', 'This one does that. You get used to it. You don’t, actually.'), say('keeper', 'Best day’s trade I’ve ever had!')], { pays: [{ from: 'player', to: 'keeper', coins: 30 }], feelings: [['runner', 'player', 30], ['thief', 'player', 30], ['keeper', 'player', 25], ['runner', 'keeper', 20]] }, 'You paid {keeper} {paid} coins. Everybody is dressed.'), { needsCoins: 30 }),
        does('rob', 'Fill your pockets while they’re all outside', end('robbed-the-shop', [say('runner', 'HEY! You have to PAY for that!'), say('keeper', 'Not YOU as well!'), say('thief', 'That was going to be MY move!')], { pays: [{ from: 'keeper', to: 'player', coins: 25 }], notoriety: 15, feelings: [['runner', 'player', -40], ['keeper', 'player', -30], ['runner', 'keeper', 20]] }, 'You got {paid} coins out of the till, and heard {runner} chasing you for half a mile.')),
      ],
      ignored: end('ignored', [say('keeper', 'Same time tomorrow, {runner}?'), say('runner', 'I’ll bring my own hanger.')], { feelings: [['runner', 'keeper', 25]] }, 'Word has it {runner} got the job back, and nobody has stolen a thing since.'),
      blasted: { thief: 'I only wanted TROUSERS!', runner: 'You have to pay for THAT too!', keeper: 'Everything must GO! Not like THAT!' },
    },
  ],
};
