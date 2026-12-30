/**
 * The dialogue for Chapter 9's last part (docs/STORYLINE.md): the Council's
 * five hybrids, and what follows. Claude's first draft, for Ryan to rewrite:
 * change any line here and it changes in the game. Placeholders in the
 * scenes: `{name}`, `{rival}`.
 */

import type { Chapter9Line } from './chapter9Lines';

/** Said the first time, straight after "All five." The hint about the glow is in here. */
export const PETS_OUT: readonly Chapter9Line[] = [
  { speaker: 'player', text: "What ARE those? Why are they GLOWING?" },
  { speaker: 'quill', text: 'Two creatures in one! Nothing is strong against them, and that glow soaks up nearly everything.' },
  { speaker: 'grasp', text: "You'll know the last three. Everybody starts out with one of those. We thought: why not two at once?" },
  { speaker: 'thorne', text: "Do shut that window, Montague. There's a draught, and it makes them FLICKER." },
  { speaker: 'sneed', text: 'Philippa. We do NOT mention the draught.' },
];
/** Said straight after those, if the men in suits kept a creature of the player's (ranchPrice.ts): it's part of `{hybrid}`. */
export const ONE_IS_YOURS: readonly Chapter9Line[] = [
  { speaker: 'frost', text: 'That one had a little help from a friend of yours. Two very tidy men brought it in.' },
  { speaker: 'player', text: "...{creature}? {creature}, is that YOU in there?" },
  { speaker: 'quill', text: "There's only a bit of it in {hybrid}. About a third. It's the part that keeps looking at you." },
];
/** Before the battle, while that one is still standing. */
export const FAMILIAR_EYES = "{hybrid} has {creature}'s eyes. It looks sorry.";
/** Said first of all once the five are beaten. */
export const CLIMBS_OUT: readonly Chapter9Line[] = [
  { speaker: 'quill', text: "And something's climbing OUT of {hybrid}! That isn't in the manual!" },
  { speaker: 'player', text: '{creature}! You came BACK!' },
  { speaker: 'quill', text: 'It may have picked up a habit or two. I would keep it away from curtains.' },
];
/** Shown as the chapter ends. */
export const BACK_AGAIN = '{creature} is back {where}: level {level}{learned}. It hums a little in the dark.';
/** Said when the player comes back for another go. */
export const PETS_AGAIN: readonly Chapter9Line[] = [
  { speaker: 'frost', text: "Oh, it's you again. We'd only just got them settled." },
  { speaker: 'quill', text: 'And is that window shut? ...Good. Good.' },
];

/** Said before the player's first creature comes out, if the researcher is there: their creature fights, but there's no picking up the fallen. */
export const OUT_OF_PLASTERS = 'Captain Ironside needed every last plaster, so {researcher} only has the Aquacrab to help with!';

/** What Tuppence says as she gets the player out after losing. */
export const PETS_LOST =
  "Tuppence drags you out by the ankles. \"I saw it, love! That glow FLICKERED when the door blew open! It wants a good GUST!\" Her flask heals your creatures. Any hybrid you've beaten stays beaten.";
export const TRY_AGAIN = "The Council will be there when you're ready. An Air creature's move blows a hybrid's glow out, and then anything can hurt it.";

export const ENDS_CHAPTER_9 = "That ends Chapter 9. The Council is out, the cloud is still coming, and it's you against your rival for President. Chapter 10: the Police Chief is setting up an election desk right outside.";

/** The Council is beaten, and the Police Chief calls an election: the end of the chapter. */
export const COUNCIL_BEATEN: readonly Chapter9Line[] = [
  { speaker: 'quill', text: "My life's work! They're just... sitting there. They look HAPPY." },
  { speaker: 'chief', text: 'Nobody move! I heard ALL of it! Captain Ironside let me listen through the door!' },
  { speaker: 'chief', text: "Poisoning whole towns? For CURTAINS? You're all under arrest!" },
  { speaker: 'sneed', text: "You can't arrest us. We're the government!" },
  { speaker: 'chief', text: "Not any more. There'll have to be an emergency election. For PRESIDENT." },
  { speaker: 'player', text: 'And whoever wins can switch on the machine, and stop the cloud!' },
  { speaker: 'rival', text: "CAN. Not WILL. A cheap town is a cheap town, {name}. I'm standing, and I've already got the badges." },
  { speaker: 'player', text: "Then I'M standing too!" },
  { speaker: 'rival', text: "Against ME? Oh, {name}. See you at the polls." },
];
