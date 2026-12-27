/**
 * The gender of the townsfolk, for how their hair is drawn (the user,
 * 2026-12-27). Worked out from their first name, so nothing is saved and
 * everyone in an older game has one too. Names anybody might have are
 * shared out by id, half of them non-binary. No Phaser code here.
 */

import type { Gender } from '../player/character';

const WOMEN = new Set([
  'Ada', 'Bea', 'Cora', 'Dot', 'Edda', 'Flo', 'Hattie', 'Ione', 'June', 'Lena', 'Mae', 'Nell', 'Opal', 'Pearl', 'Rosa', 'Tess', 'Ulla', 'Yara',
  // Hand-written people (simulation/people.ts).
  'Marta', 'Ivy', 'Tamsin',
]);
const MEN = new Set([
  'Bram', 'Cal', 'Eli', 'Finn', 'Gus', 'Hal', 'Lew', 'Milo', 'Ned', 'Otto', 'Rex', 'Sid', 'Tom', 'Vic', 'Wes', 'Zeke',
  'Dale', 'Edmund', 'Abel', 'Lonnie', 'Knuckles',
]);

/** Someone's gender. `share` is a stable whole number for them, for a name that could be anyone's (Kit, Quinn, Jory...). */
export function genderOf(name: string, share: number): Gender {
  const first = name.split(' ')[0];
  if (WOMEN.has(first)) return 'woman';
  if (MEN.has(first)) return 'man';
  return (['non-binary', 'woman', 'non-binary', 'man'] as const)[share % 4];
}
