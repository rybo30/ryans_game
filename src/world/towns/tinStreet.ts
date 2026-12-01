/**
 * Tin Street: Marta's run-down neighbourhood, where the Tin Street Crew
 * works. The road north to Crestview leaves through the gap in the top edge.
 *
 * Each character is one tile; every row must be the same length. See
 * docs/EDITING_TOWNS.md for the characters and the rules every town follows.
 * Positions inside the town (x, y) count from 0 at its top-left corner.
 */
import type { Town } from '../worldMap';

export const TIN_STREET: Town = {
  id: 'tin-street',
  name: 'Tin Street',
  // The gap in the top edge, where the road north to Crestview starts.
  gate: { x: 18, y: 0 },
  // A poor neighbourhood: crowded homes, little money, a gang already at work.
  profile: {
    residentsPerHome: [3, 3],
    savings: [0, 60],
    ownerSavings: [0, 100],
    basePrice: [7, 9],
    startsWithWorkerPercent: 0,
    emptyStorefronts: 0,
    startingGangs: 1,
    membersPerStartingGang: 3,
  },
  rows: [
    'TTTTTTTTTTTTTTTTTT==TTTTTTTTTTTTTTTTTTTT',
    'T.................==...................T',
    'T.................==.............TTTT..T',
    'T............TT...==...########..TTTT..T',
    'T...######...TT...==...########..TTTT..T',
    'T...######........==...########........T',
    'T...######........==...########........T',
    'T...######........==...########........T',
    'T...##h###.....,..==...###s####........T',
    'T.....=.........,.==......=........,...T',
    'T..,,.=...........==......=.........,..T',
    'T.....=...........==......=............T',
    'T======================================T',
    'T======================================T',
    'T.........T.......==.....=.............T',
    'T.,...........,...==.....=....T........T',
    'T.....~~~~~.......==...##h##...........T',
    'T....~~~~~~~......==...#####...........T',
    'T....~~~~~~~......==...#####....TTTTT..T',
    'T....~~~~~~~.TT...==...#####....TTTTT..T',
    'T....~~~~~~~.TT...==............TTTTT..T',
    'T....~~~~~~~......==.........,..TTTTT..T',
    'T.....~~~~~.......==..,.........TTTTT..T',
    'T.................==...................T',
    'T.................==...................T',
    'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  ],
};
