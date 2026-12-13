/**
 * Tin Street: a poor farming hamlet, ringed by fields, that grows food for
 * Crestview and the towns beyond. Marta keeps the corner shop, and the Tin
 * Street Crew works the village. Two shops beside the main road stand
 * empty (2026-12-13): room for the player's first business in Chapter 1.
 * The barn out in the north-east field is the farm that works them. The road north to Crestview leaves through
 * the gap in the top edge; farm tracks run east and south through the fields.
 *
 * Each character is one tile; every row must be the same length. See
 * docs/EDITING_TOWNS.md for the characters and the rules every town follows.
 * Positions inside the town (x, y) count from 0 at its top-left corner.
 */
import { townProfile } from '../townTypes';
import type { Town } from '../worldMap';
import { FOOD_PRICE } from '../../config/economy';

export const TIN_STREET: Town = {
  id: 'tin-street',
  name: 'Tin Street',
  // A farm town has one road out: north to Crestview.
  gates: [{ side: 'north', x: 18, y: 0 }],
  type: 'rural',
  // Poorer than most farm towns: crowded homes, little money, no jobs going, and a gang already at work.
  profile: townProfile('rural', {
    residentsPerHome: [3, 3],
    savings: [0, 60],
    ownerSavings: [0, 100],
    basePrice: [FOOD_PRICE.basePrice, FOOD_PRICE.basePrice],
    startsWithWorkerPercent: 0,
    startingGangs: 1,
    // The two shops by the main road start empty, for the player's first business (Chapter 1, 2026-12-13).
    emptyStorefronts: 2,
  }),
  rows: [
    'TTTTTTTTTTTTTTTTTT==TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    'Tfffffffffffffffff==fffffffffffffffffff....................T',
    'Tfffffffffffffffff==fffffffffffffTTTTff..fffffffffffffffff.T',
    'Tfff.........TT...==...########..TTTT....fffffffffffffffff.T',
    'Tfff######...TT...==...########..TTTT....fffffffffffffffff.T',
    'Tfff######........==...########........,.fffffffffffffffff.T',
    'Tfff######........==...########..........fffffffffffffffff.T',
    'Tfff######........==...########.....#####ffffffff#######ff.T',
    'Tfff##h###.....,..==...###s####.....#####ffffffff#######ff,T',
    'Tfff..=....#####,.==......=.........#####ffffffff#######ff.T',
    'Tfff,.=....#####..==......=.........##s##ffffffff###b###ff.T',
    'Tfff..=....##c##..==......=...........=....................T',
    'T========================================================..T',
    'T========================================================..T',
    'Tfff......T.......==.....=......##s##......................T',
    'Tfff..........,...==.....=....T.#####....ffffffff.ffffffff.T',
    'Tfff..~~~~~.......==...##h##....#####....ffffffff.ffffffff.T',
    'Tfff.~~~~~~~......==...#####....#####....ffffffff.ffffffff.T',
    'Tfff.~~~~~~~......==...#####....TTTTT....ffffffff.ffffffff.T',
    'Tfff.~~~~~~~.TT...==...#####....TTTTT....ffffffff.ffffffff.T',
    'Tfff.~~~~~~~.TT...==............TTTTT..,.ffffffff.ffffffff.T',
    'Tfff.~~~~~~~......==.........,..TTTTT....ffffffff.ffffffff.T',
    'Tfff..~~~~~.......==..,.........TTTTT....ffffffff.ffffffff.T',
    'Tfff..............==.....................ffffffff.ffffffff.T',
    'Tfff..............==.....................ffffffff.ffffffff.T',
    'T.........,.......==..........,..........ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff,ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff.==.ffffffffffffffffff..ffffffff.ffffffff.T',
    'T.fffffffffffffff....ffffffffffffffffff..ffffffff.ffffffff.T',
    'T..........................................................T',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
};
