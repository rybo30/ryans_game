/** What the race for President costs (Chapter 10): the same number behind the rival's bids and the campaign's prices. */

import { tenTimes } from '../config/realAmerica';
import type { StoryState } from './storyState';

export const WEALTH_KEY = 'ch10-wealth';
/** The most the rival pays for a backer: this percentage of what the player had when the race began, and never less than `least`. */
export const RACE_MONEY = { limitPercent: 10, least: 60 } as const;
tenTimes(RACE_MONEY, 'least');

export const usualLimit = (story: StoryState): number => Math.max(RACE_MONEY.least, (Number(story.choices[WEALTH_KEY] ?? 0) * RACE_MONEY.limitPercent) / 100);
