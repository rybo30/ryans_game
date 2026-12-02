/**
 * Crestview: a well-off suburb north of Tin Street, and a busy market town
 * for the farms around it. A street of big homes, the High Street of six
 * shops, more homes, and gardens with two ponds and two small homestead
 * fields. The road south to Tin Street leaves through the gap in the bottom
 * edge.
 *
 * Each character is one tile; every row must be the same length. See
 * docs/EDITING_TOWNS.md for the characters and the rules every town follows.
 * Positions inside the town (x, y) count from 0 at its top-left corner.
 */
import { townProfile } from '../townTypes';
import type { Town } from '../worldMap';

export const CRESTVIEW: Town = {
  id: 'crestview',
  name: 'Crestview',
  // The gap in the bottom edge, where the road south to Tin Street starts.
  gate: { x: 28, y: 31 },
  type: 'suburban',
  // Richer than most suburbs: dearer shops, people with savings, plenty of work, no gang yet.
  profile: townProfile('suburban', {
    residentsPerHome: [1, 2],
    savings: [150, 900],
    ownerSavings: [300, 1200],
    basePrice: [10, 14],
    startsWithWorkerPercent: 70,
    emptyStorefronts: 1,
  }),
  rows: [
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'T.,..,..,..,..,..,..,..,..,.==..,..,..,..,..,..,..,..,...T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.###h###..###h###..###h###.==.###h###..###h###..###h###.T',
    'T....=........=........=....==....=........=........=....T',
    'T========================================================T',
    'T========================================================T',
    'T..T........T........T......==..T........T........T......T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.###s###..###s###..###s###.==.###s###..###s###..###s###.T',
    'T..,.=.,....,.=.,....,.=.,..==..,.=.,....,.=.,....,.=.,..T',
    'T========================================================T',
    'T========================================================T',
    'T..,........,........,......==..,........,........,......T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.###h###..###h###..###h###.==.###h###..###h###..###h###.T',
    'T....=........=........=....==....=........=........=....T',
    'T========================================================T',
    'T========================================================T',
    'T..,...~~~~~..ffffffffffff..==..ffffffffff...~~~~~....,..T',
    'T..,..~~~~~~~.ffffffffffff..==..ffffffffff..~~~~~~~...,..T',
    'T..,...~~~~~..ffffffffffff..==..ffffffffff...~~~~~....,..T',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTT==TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
};
