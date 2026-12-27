/**
 * The W-shaped subplots (wStory.ts), one to a file in wStories/. To add one: write its five beats there and list it here.
 *
 * Text works as in subplotDeck.ts: a part's key in braces is the name of whoever plays it. A line or option with `if` is
 * only there when an earlier beat ended that way, and with `unless` only when none did. How a beat ends if the player
 * leaves it alone (`ignored`) ends the whole story, so its notice says what became of everyone.
 */

import type { WStory } from './wStory';
import { A_BIT_OFF_THE_TOP } from './wStories/aBitOffTheTop';
import { ACROSS_THE_LINES } from './wStories/acrossTheLines';
import { ALL_OUT } from './wStories/allOut';
import { BUSINESS_IS_BOOMING } from './wStories/businessIsBooming';
import { DAYLIGHT_ROBBERY } from './wStories/daylightRobbery';
import { JOINT_CUSTODY } from './wStories/jointCustody';
import { LOYALTY_SCHEME } from './wStories/loyaltyScheme';
import { LUNCH_MONEY } from './wStories/lunchMoney';
import { PAY_FOR_THAT } from './wStories/payForThat';
import { READ_ALL_ABOUT_IT } from './wStories/readAllAboutIt';
import { THE_ENVELOPE } from './wStories/theEnvelope';
import { THE_ONE_THAT_GOT_AWAY } from './wStories/theOneThatGotAway';
import { UNPAID_EXPERIENCE } from './wStories/unpaidExperience';
import { WRONG_PLACE_WRONG_TIME } from './wStories/wrongPlaceWrongTime';

/** Every W-shaped subplot there is. */
export const W_STORIES: readonly WStory[] = [
  THE_ONE_THAT_GOT_AWAY,
  UNPAID_EXPERIENCE,
  A_BIT_OFF_THE_TOP,
  THE_ENVELOPE,
  READ_ALL_ABOUT_IT,
  PAY_FOR_THAT,
  JOINT_CUSTODY,
  LUNCH_MONEY,
  DAYLIGHT_ROBBERY,
  ALL_OUT,
  WRONG_PLACE_WRONG_TIME,
  // Only in a town at war.
  LOYALTY_SCHEME,
  ACROSS_THE_LINES,
  BUSINESS_IS_BOOMING,
];
