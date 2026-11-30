/**
 * Hand-authored test map for Phase 1.
 *
 * Each character is one tile. Edit the rows to change the map; every row
 * must be the same length.
 *
 *   .  grass        ,  flowers
 *   =  path         T  tree   (blocks movement)
 *   ~  water        #  wall   (blocks movement)
 *   _  scorched     %  rubble (what destroyed tiles become)
 */
export const TEST_MAP: readonly string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'T.................==...................T',
  'T.................==.............TTTT..T',
  'T............TT...==...########..TTTT..T',
  'T...######...TT...==...########..TTTT..T',
  'T...######........==...########........T',
  'T...######........==...########........T',
  'T...######........==...########........T',
  'T...##=###.....,..==...###=####........T',
  'T.....=.........,.==......=........,...T',
  'T..,,.=...........==......=.........,..T',
  'T.....=...........==......=............T',
  'T======================================T',
  'T======================================T',
  'T.........T.......==.....=.............T',
  'T.,...........,...==.....=....T........T',
  'T.....~~~~~.......==...##=##...........T',
  'T....~~~~~~~......==...#####...........T',
  'T....~~~~~~~......==...#####....TTTTT..T',
  'T....~~~~~~~.TT...==...#####....TTTTT..T',
  'T....~~~~~~~.TT...==............TTTTT..T',
  'T....~~~~~~~......==.........,..TTTTT..T',
  'T.....~~~~~.......==..,.........TTTTT..T',
  'T.................==...................T',
  'T.................==...................T',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',];

/** Identifies this map in save files. */
export const TEST_MAP_ID = 'test-map';

/** Where the player appears, in tile coordinates. */
export const TEST_MAP_SPAWN = { x: 19, y: 13 } as const;
