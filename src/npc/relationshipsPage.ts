/**
 * The relationships screen (R; the user, 2026-12-29): who hates the player
 * most and why, who likes them most, and which NPCs hate each other. It says
 * who'd be ruthless and rich enough to send an assassin, never whether they
 * have. The scene draws the lines. No Phaser code.
 */

import { ASSASSIN_RULES, feeFor, mightHire } from '../simulation/assassins';
import { isPlayer, PLAYER_ID } from '../simulation/people';
import { cashFor } from '../simulation/playerActions';
import type { Cause, Reason } from '../simulation/reasons';
import type { WorldState } from '../simulation/world';
import { TOWNS } from '../world/worldMap';
import type { StatsPanel } from './townStatsPanel';

export const RELATIONSHIPS_SHOWN = { haters: 10, fans: 5, feuds: 10, reasons: 2 } as const;
/** NPCs who feel this way about each other, or worse, are worth a line. */
const FEUD_FROM = -20;
const LOATHES_FROM = -60;

/** The words for the one who did it and the one it was done to. */
interface Words {
  who: string;
  them: string;
  their: string;
  theirs: string;
}
const NAMED = (name: string) => ({ who: name, them: name, their: `${name}’s`, theirs: `${name}’s` });
const YOU = { who: 'You', them: 'you', their: 'your', theirs: 'yours' };
const THEY = { who: 'They', them: 'them', their: 'their', theirs: 'theirs' };

const SAYS: Record<Cause, (w: Words) => string> = {
  fired: (w) => `${w.who} fired ${w.them}`,
  'pay-cut': (w) => `${w.who} cut ${w.their} pay`,
  'rent-rise': (w) => `${w.who} put ${w.their} rent up`,
  robbed: (w) => `${w.who} robbed ${w.their} business`,
  extorted: (w) => `${w.who} squeezed ${w.them} for money`,
  'demanded-job': (w) => `${w.who} threatened ${w.them} for a job`,
  'demanded-cut': (w) => `${w.who} demanded a cut of ${w.their} business`,
  'forced-sale': (w) => `${w.who} forced ${w.them} to sell up`,
  wrecked: (w) => `${w.who} wrecked ${w.their} business`,
  'leaned-on': (w) => `${w.who} leaned on ${w.them} for a vote`,
  'sent-assassin': (w) => `${w.who} sent an assassin after ${w.them}`,
  'spoilt-killing': (w) => `${w.who} spoilt ${w.their} plan to have somebody killed`,
  'never-did-it': (w) => `${w.who} took ${w.their} money for a killing and never did it`,
  'killed-friend': (w) => `${w.who} killed a friend of ${w.theirs}`,
  'paid-for-friend': (w) => `${w.who} had a friend of ${w.theirs} killed`,
  'would-not-say': (w) => `${w.who} wouldn’t say who had a friend of ${w.theirs} killed`,
  'gave-name': (w) => `${w.who} gave ${w.their} name away over a killing`,
  toppled: (w) => `${w.who} tried to take ${w.their} gang`,
  opposed: (w) => `${w.who} turned on ${w.their} gang boss`,
  crossed: (w) => `${w.who} went against ${w.them} in the campaign`,
  'fell-out': (w) => `${w.who} fell out with ${w.them} over some trouble in town`,
  'saved-life': (w) => `${w.who} saved ${w.their} life`,
  'told-who': (w) => `${w.who} told ${w.them} who had a friend of ${w.theirs} killed`,
  backed: (w) => `${w.who} backed ${w.them} for gang boss`,
  'gave-business': (w) => `${w.who} gave ${w.them} a business`,
  helped: (w) => `${w.who} helped ${w.them} out in the campaign`,
  'pulled-together': (w) => `${w.who} got ${w.them} through some trouble in town`,
  'fair-pay': (w) => `${w.who} paid ${w.them} fairly`,
  'spoke-well': (w) => `${w.who} did well in ${w.their} town's debate`,
  'spoke-badly': (w) => `${w.who} made a mess of ${w.their} town's debate`,
};

function reasonWords(world: WorldState, a: string, b: string, reason: Reason): string {
  const words = (id: string) => (isPlayer(id) ? YOU : isPlayer(a) || isPlayer(b) ? THEY : NAMED(world.people[id].name));
  const { them, their, theirs } = words(reason.by === a ? b : a);
  const said = SAYS[reason.what]({ who: words(reason.by).who, them, their, theirs });
  if (reason.what === 'fair-pay') return `${said} for ${reason.times} ${reason.times === 1 ? 'day' : 'days'}`;
  return reason.times === 1 ? `${said} (day ${reason.day})` : `${said} ${reason.times === 2 ? 'twice' : `${reason.times} times`} (last on day ${reason.day})`;
}

/** Why two people feel the way they do: the biggest reasons, and anything the game was too young to remember. */
export function whyLine(world: WorldState, key: string, score: number): string {
  const [a, b] = key.split('|');
  const why = (world.reasons?.[key] ?? []).filter((r) => Math.sign(r.points) === Math.sign(score));
  const [old, more] = score < 0 ? ['an old grudge', 'an older grudge'] : ['an old friendship', 'older kindnesses'];
  if (why.length === 0) return `${old.charAt(0).toUpperCase()}${old.slice(1)}.`;
  const known = why.reduce((sum, r) => sum + Math.abs(r.points), 0);
  return `${[...why.slice(0, RELATIONSHIPS_SHOWN.reasons).map((r) => reasonWords(world, a, b, r)), ...(known < Math.abs(score) ? [more] : [])].map((said, i) => (i > 0 ? said.replace(/^(You|They)\b/, (w) => w.toLowerCase()) : said)).join(', and ')}.`;
}

const verb = (score: number) => (score <= LOATHES_FROM ? 'loathes' : score <= ASSASSIN_RULES.hatred ? 'hates' : 'dislikes');
const NEVER = 'Nobody at all. Give it time.';

export function relationshipsPage(world: WorldState, townId: string | null): StatsPanel {
  const pairs = Object.entries(world.relationships ?? {})
    .map(([key, score]) => ({ key, score, ids: key.split('|') }))
    .filter(({ ids }) => ids.every((id) => world.people[id]))
    .sort((x, y) => x.score - y.score || x.key.localeCompare(y.key));
  const other = (ids: readonly string[]) => ids.find((id) => !isPlayer(id))!;
  const mine = pairs.filter(({ ids }) => ids.includes(PLAYER_ID));
  const place = (id: string) => TOWNS[world.people[id].townId]?.name ?? 'nowhere in particular';
  const haters = mine.filter(({ score }) => score < 0);
  const fans = mine.filter(({ score }) => score > 0).reverse();
  const fee = haters.length > 0 ? feeFor(world, PLAYER_ID) : 0;
  const dangerous = (id: string, score: number) => score <= ASSASSIN_RULES.hatred && mightHire(world, id) && cashFor(world, id) >= fee;
  const threats = haters.filter(({ ids, score }) => dangerous(other(ids), score)).length;
  const inTown = (ids: readonly string[]) => ids.some((id) => world.people[id].townId === townId);
  const feuds = pairs.filter(({ ids, score }) => score <= FEUD_FROM && !ids.includes(PLAYER_ID)).sort((x, y) => Number(inTown(y.ids)) - Number(inTown(x.ids)));
  const safeUntil = Math.max(world.assassins?.safeUntil[PLAYER_ID] ?? 0, ASSASSIN_RULES.playerNotBeforeDay);
  return {
    summary: [
      `${haters.length} ${haters.length === 1 ? 'person has' : 'people have'} something against you, and ${fans.length} ${fans.length === 1 ? 'likes' : 'like'} you.`,
      threats === 0 ? 'Nobody hates you enough, and has the money and the nerve, to send an assassin.' : `${threats} ${threats === 1 ? 'person' : 'people'} could send an assassin (in red).${safeUntil > world.day ? ` No gang will take the job before day ${safeUntil}.` : ''}`,
    ],
    sections: [
      {
        title: 'Who hates you most',
        lines: haters.length === 0 ? [NEVER] : haters.slice(0, RELATIONSHIPS_SHOWN.haters).map(({ key, ids, score }) => {
          const id = other(ids);
          return `${dangerous(id, score) ? '!! ' : ''}${world.people[id].name} (${place(id)}) ${verb(score)} you, ${-score} out of 100. ${whyLine(world, key, score)}${dangerous(id, score) ? ' Could send an assassin.' : ''}`;
        }),
      },
      {
        title: 'Who likes you most',
        lines: fans.length === 0 ? [NEVER] : fans.slice(0, RELATIONSHIPS_SHOWN.fans).map(({ key, ids, score }) => `${world.people[other(ids)].name} (${place(other(ids))}) ${score >= -LOATHES_FROM ? 'loves' : 'likes'} you, ${score} out of 100. ${whyLine(world, key, score)}`),
      },
      {
        title: 'Who hates each other',
        lines: feuds.length === 0 ? ['Everybody’s getting on. It won’t last.'] : feuds.slice(0, RELATIONSHIPS_SHOWN.feuds).map(({ key, ids: [a, b], score }) => {
          const where = place(a) === place(b) ? `both ${place(a)}` : `${place(a)} and ${place(b)}`;
          return `${world.people[a].name} and ${world.people[b].name} (${where}), ${-score} out of 100. ${whyLine(world, key, score)}`;
        }),
      },
    ],
  };
}
