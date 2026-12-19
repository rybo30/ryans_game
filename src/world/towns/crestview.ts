/**
 * Crestview: a well-off suburb north of Tin Street, and a busy market town
 * for the farms around it. A street of big homes, the High Street of six
 * shops, more homes, and gardens with a pond and two small homestead
 * fields, with a homestead (a small farm) in the western one, and a
 * warehouse where the eastern pond was, which moves food from the farms to
 * the shops. The road south to Tin Street leaves through the gap in the
 * bottom edge.
 *
 * Each character is one tile; every row must be the same length. See
 * docs/EDITING_TOWNS.md for the characters and the rules every town follows.
 * Positions inside the town (x, y) count from 0 at its top-left corner.
 */
import { townProfile } from '../townTypes';
import type { Town } from '../worldMap';
import { FOOD_PRICE } from '../../config/economy';

export const CRESTVIEW: Town = {
  id: 'crestview',
  name: 'Crestview',
  // The road south to Tin Street (its main road), and the road east along the High Street's back street.
  gates: [
    { side: 'south', x: 28, y: 31 },
    { side: 'east', x: 57, y: 17 },
  ],
  type: 'suburban',
  // Richer than most suburbs: dearer shops, people with savings, plenty of work, no gang yet.
  profile: townProfile('suburban', {
    residentsPerHome: [1, 2],
    savings: [150, 900],
    ownerSavings: [300, 1200],
    basePrice: [FOOD_PRICE.basePrice, FOOD_PRICE.basePrice],
    startsWithWorkerPercent: 70,
    emptyStorefronts: 1,
    // The empty storefront opens as an underground fighting pit (Chapter 2 of the story starts there; docs/STORYLINE.md).
    startingPits: 1,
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
    'T=========================================================',
    'T=========================================================',
    'T..,........,........,......==..,........,........,......T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.#######..#######..#######.==.#######..#######..#######.T',
    'T.###h###..###h###..###h###.==.###h###..###h###..###h###.T',
    'T....=........=........=....==....=........=........=....T',
    'T========================================================T',
    'T========================================================T',
    'T#c##..~~~~~..##b##fffffff..==..ffffffffff..####w####.,..T',
    'T####.~~~~~~~.#####fffffff..==..ffffffffff..#########.,..T',
    'T####..~~~~~..#####fffffff..==..ffffffffff..#########.,..T',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTT==TTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
};
