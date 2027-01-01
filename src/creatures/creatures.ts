import type { ElementType } from './elements';

/**
 * A kind of creature: what every Dragon, Sharky, or Rhino has in common.
 * Individual creatures the player owns are `Creature`s (see creature.ts).
 *
 * To add a creature, copy one of the entries below, give it a new id, and
 * list four move ids from moves.ts. The tests will catch typos.
 */
export interface CreatureSpecies {
  /** Stable unique id, also used for save data. */
  id: string;
  name: string;
  type: ElementType;
  /** A hybrid's other type (the Council's five): it fights with both, and nothing is strong or weak against it. */
  secondType?: ElementType;
  /** Ids of the moves this creature knows. See moves.ts. */
  moveIds: readonly string[];
  /** Level a new creature of this kind starts at. Level is also its max health. */
  startingLevel: number;
  /** Attack skill a new creature of this kind starts with. */
  startingAttack: number;
}

/** Every creature in the game, aligned with CREATURES_LIST.md. */
export const CREATURES: readonly CreatureSpecies[] = [
  {
    id: 'dragon',
    name: 'Dragon',
    type: 'fire',
    moveIds: ['baby-nuke', 'flamethrower', 'fire-slice', 'ember-fang'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'sharky',
    name: 'Sharky',
    type: 'water',
    moveIds: ['tsunami', 'bubble-bazooka', 'rip-current', 'sudz'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'rhino',
    name: 'Rhino',
    type: 'earth',
    moveIds: ['earthquake', 'horn-charge', 'pebble-barrage', 'turf-stomp'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'falcon',
    name: 'Falcon',
    type: 'air',
    moveIds: ['tornado', 'speed-punch', 'claws', 'bite'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'cinderfox',
    name: 'Cinderfox',
    type: 'fire',
    moveIds: ['pyro-eruption', 'spark-whisker', 'scale-swipe', 'hot-coal-toss'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'plesiosnap',
    name: 'Plesiosnap',
    type: 'water',
    moveIds: ['deluge-wave', 'shell-jet', 'brine-snap', 'mist-spray'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'stegobear',
    name: 'Stegobear',
    type: 'earth',
    moveIds: ['landslide-roar', 'thagomizer-swing', 'mud-maul', 'gravel-paw'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'quetzalowl',
    name: 'Quetzalowl',
    type: 'air',
    moveIds: ['gale-vortex', 'silent-gust', 'beak-pierce', 'feather-dart'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'magmantis',
    name: 'Magmantis',
    type: 'fire',
    moveIds: ['wildfire-blast', 'boiling-spray', 'scythe-spark', 'warm-gust'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'narwhalrus',
    name: 'Narwhalrus',
    type: 'water',
    moveIds: ['glacial-surge', 'tusk-jab', 'blubber-bellyflop', 'cold-splash'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'ankylodillo',
    name: 'Ankylodillo',
    type: 'earth',
    moveIds: ['tectonic-quake', 'club-tail', 'dirt-dig', 'armor-butt'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'pterohawk',
    name: 'Pterohawk',
    type: 'air',
    moveIds: ['cyclone-twister', 'crest-snap', 'wind-puff', 'talon-rake'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'pyroraptor',
    name: 'Pyroraptor',
    type: 'fire',
    moveIds: ['magma-blast', 'flame-claw', 'ember-hop', 'tail-flick'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'mantarayx',
    name: 'Mantarayx',
    type: 'water',
    moveIds: ['tidal-surge', 'ripple-flap', 'bubble-pulse', 'whip-tail'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'mastowolf',
    name: 'Mastowolf',
    type: 'earth',
    moveIds: ['fissure-tremor', 'tusk-swipe', 'loam-bite', 'dust-howl'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'zephyrbird',
    name: 'Zephyrbird',
    type: 'air',
    moveIds: ['whirlwind-gust', 'needle-beak', 'hover-buzz', 'breeze-wing'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'flarebadger',
    name: 'Flarebadger',
    type: 'fire',
    moveIds: ['inferno-blast', 'fierce-scratch', 'ember-snarl', 'cinder-bite'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'mosacroc',
    name: 'Mosacroc',
    type: 'water',
    moveIds: ['surge-wave', 'death-roll', 'tail-lash', 'water-jet'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'terragator',
    name: 'Terragator',
    type: 'earth',
    moveIds: ['quake-slam', 'silt-swipe', 'swamp-stomp', 'pebble-toss'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'stratoswift',
    name: 'Stratoswift',
    type: 'air',
    moveIds: ['tempest-gust', 'tail-rudder-whip', 'gust-dart', 'wing-flick'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'vulcanstag',
    name: 'Vulcanstag',
    type: 'fire',
    moveIds: ['pyre-blast', 'antler-spark', 'ember-hoof', 'heat-haze'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'hydroctopus',
    name: 'Hydroctopus',
    type: 'water',
    moveIds: ['deluge-surge', 'ink-jet', 'armoured-jaw', 'tentacle-slap'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'cragboar',
    name: 'Cragboar',
    type: 'earth',
    moveIds: ['fault-tremor', 'tusk-dig', 'dirt-grapple', 'pebble-butt'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'aerocondor',
    name: 'Aerocondor',
    type: 'air',
    moveIds: ['gale-twister', 'wingbeat-gust', 'hook-beak', 'thermal-glide'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'ashlynx',
    name: 'Ashlynx',
    type: 'fire',
    moveIds: ['magma-eruption', 'ear-tuft-slash', 'saber-spark', 'warm-purr-blast'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'pelagiseal',
    name: 'Pelagiseal',
    type: 'water',
    moveIds: ['tidal-wave', 'spiral-saw-bite', 'flipper-slap', 'brine-spray'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'stonepangolin',
    name: 'Stonepangolin',
    type: 'earth',
    moveIds: ['quake-blast', 'scale-roll', 'loam-claw', 'shell-thump'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'cyclomoth',
    name: 'Cyclomoth',
    type: 'air',
    moveIds: ['whirlwind-vortex', 'wing-scale-gust', 'mandible-snap', 'flutter-draft'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'embercrow',
    name: 'Embercrow',
    type: 'fire',
    moveIds: ['wildfire-surge', 'long-claw-spark', 'cinder-cackle', 'hot-beak-peck'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'aquacrab',
    name: 'Aquacrab',
    type: 'water',
    moveIds: ['deluge-wave-30', 'pincer-snap', 'brine-bubble', 'tail-sting'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'terrabison',
    name: 'Terrabison',
    type: 'earth',
    moveIds: ['landslide-quake', 'shoulder-charge', 'dirt-kick', 'hoof-thud'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'zephyrhawk',
    name: 'Zephyrhawk',
    type: 'air',
    moveIds: ['gale-gust', 'four-wing-glide', 'swift-talon', 'wind-chirp'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'pyrowasp',
    name: 'Pyrowasp',
    type: 'fire',
    moveIds: ['magma-blast-33', 'sail-fin-spark', 'flame-sting', 'ember-buzz'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'hydrodolphin',
    name: 'Hydrodolphin',
    type: 'water',
    moveIds: ['tidal-surge-34', 'sonar-pulse', 'fin-slash', 'splash-leap'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'cragmole',
    name: 'Cragmole',
    type: 'earth',
    moveIds: ['fault-tremor-35', 'star-snout-dig', 'tail-club-smash', 'gravel-burrow'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'aerobat',
    name: 'Aerobat',
    type: 'air',
    moveIds: ['cyclone-twister-36', 'crest-sail-gust', 'echo-screech', 'leathery-wing'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'flarebear',
    name: 'Flarebear',
    type: 'fire',
    moveIds: ['wildfire-blast-37', 'sun-chest-glow', 'ember-coil', 'hot-claw-swipe'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'pelagipenguin',
    name: 'Pelagipenguin',
    type: 'water',
    moveIds: ['deluge-surge-38', 'flipper-paddle', 'serpent-bite', 'frosty-splash'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'stonecamel',
    name: 'Stonecamel',
    type: 'earth',
    moveIds: ['quake-tremor', 'antler-butt', 'sand-spit', 'dune-stomp'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'stratojay',
    name: 'Stratojay',
    type: 'air',
    moveIds: ['whirlwind-gust-40', 'crest-fan-breeze', 'mimic-squawk', 'gust-peck'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'vulcanram',
    name: 'Vulcanram',
    type: 'fire',
    moveIds: ['inferno-blast-41', 'horn-clash', 'ember-headbutt', 'spark-snort'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'hydroaxolotl',
    name: 'Hydroaxolotl',
    type: 'water',
    moveIds: ['surge-wave-42', 'boomerang-head-swipe', 'gill-bubble', 'tail-flick-42'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'terratortoise',
    name: 'Terratortoise',
    type: 'earth',
    moveIds: ['quake-blast-43', 'shell-slam', 'dirt-claw', 'gravel-stomp'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'zephyralbatross',
    name: 'Zephyralbatross',
    type: 'air',
    moveIds: ['tempest-twister', 'wide-wing-gust', 'keel-beak-snap', 'sea-breeze-glide'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'emberkomodo',
    name: 'Emberkomodo',
    type: 'fire',
    moveIds: ['pyre-eruption-45', 'serrated-flame-bite', 'cinder-tail', 'hot-breath'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'pelagicorca',
    name: 'Pelagicorca',
    type: 'water',
    moveIds: ['deluge-wave-46', 'breach-slam', 'hydro-chirp', 'fin-whip'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'cragwombat',
    name: 'Cragwombat',
    type: 'earth',
    moveIds: ['landslide-tremor', 'cube-butt-slam', 'knuckle-walk-crush', 'dirt-scuff'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'cyclofalcon',
    name: 'Cyclofalcon',
    type: 'air',
    moveIds: ['cyclone-gust', 'frost-wind-talon', 'feathered-dart', 'sky-dive-snap'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'magmascorpion',
    name: 'Magmascorpion',
    type: 'fire',
    moveIds: ['wildfire-surge-49', 'flame-pincer', 'ember-stinger', 'cinder-skitter'],
    startingLevel: 5,
    startingAttack: 5,
  },
  {
    id: 'hydroleviathan',
    name: 'Hydroleviathan',
    type: 'water',
    moveIds: ['deluge-surge-50', 'whale-song-pulse', 'leviathan-bite-50', 'tidal-tail-slap'],
    startingLevel: 5,
    startingAttack: 5,
  },
];

/**
 * The Legendaries (the user, 2026-12-22): exactly one of each in the whole
 * game, for the player alone. Kept apart from CREATURES, which is where wild
 * creatures, catchers and breeders pick from, so no second one can appear.
 * Their level is the story's (firstLegendary.ts, partnership.ts).
 */
export const LEGENDARIES: readonly CreatureSpecies[] = [
  {
    id: 'volcanoth',
    name: 'Volcanoth',
    type: 'fire',
    moveIds: ['world-ender-flare', 'caldera-crush', 'molten-roar', 'cinderstorm'],
    startingLevel: 50,
    startingAttack: 50,
  },
  {
    id: 'abyssaur',
    name: 'Abyssaur',
    type: 'water',
    moveIds: ['drowning-moon', 'trench-jaws', 'pressure-roar', 'black-tide'],
    startingLevel: 50,
    startingAttack: 50,
  },
  {
    id: 'titanolith',
    name: 'Titanolith',
    type: 'earth',
    moveIds: ['continental-shrug', 'bedrock-bite', 'boulder-yawn', 'mountain-drop'],
    startingLevel: 50,
    startingAttack: 50,
  },
  {
    id: 'tempestrix',
    name: 'Tempestrix',
    type: 'air',
    moveIds: ['sky-splitter', 'hurricane-talons', 'thunder-shriek', 'eye-of-the-storm'],
    startingLevel: 50,
    startingAttack: 50,
  },
];

/**
 * The Presidential Council's five hybrids (the user, 2026-12-23): each two
 * creatures merged, with moves and types from both. Only the story's battle
 * uses them (story/hybrids.ts), so like the Legendaries they're kept apart
 * from CREATURES. They come out in this order.
 */
export const HYBRIDS: readonly CreatureSpecies[] = [
  // Aquacrab + Flarebear
  { id: 'bearnacle', name: 'Bearnacle', type: 'fire', secondType: 'water', moveIds: ['sun-chest-glow', 'hot-claw-swipe', 'pincer-snap', 'brine-bubble'], startingLevel: 50, startingAttack: 50 },
  // Mosacroc + Stonecamel
  { id: 'crocamel', name: 'Crocamel', type: 'earth', secondType: 'water', moveIds: ['death-roll', 'tail-lash', 'sand-spit', 'dune-stomp'], startingLevel: 50, startingAttack: 50 },
  // Dragon + Rhino
  { id: 'coop', name: 'Coop', type: 'earth', secondType: 'fire', moveIds: ['flamethrower', 'ember-fang', 'horn-charge', 'turf-stomp'], startingLevel: 50, startingAttack: 50 },
  // Sharky + Rhino
  { id: 'jaggededge', name: 'JaggedEdge', type: 'water', secondType: 'earth', moveIds: ['bubble-bazooka', 'rip-current', 'horn-charge', 'pebble-barrage'], startingLevel: 50, startingAttack: 50 },
  // Sharky + Dragon
  { id: 'tigron', name: 'Tigron', type: 'water', secondType: 'fire', moveIds: ['bubble-bazooka', 'rip-current', 'flamethrower', 'fire-slice'], startingLevel: 50, startingAttack: 50 },
];

/**
 * Only in the story's last fight (story/grays.ts; the user, 2026-12-30): the
 * vampires' sixth hybrid, and the Little Greys, who fight for themselves.
 */
export const FINALISTS: readonly CreatureSpecies[] = [
  // Magmascorpion + Mastowolf
  { id: 'stingwolf', name: 'Stingwolf', type: 'fire', secondType: 'earth', moveIds: ['flame-pincer', 'ember-stinger', 'tusk-swipe', 'loam-bite'], startingLevel: 50, startingAttack: 50 },
  { id: 'little-grey', name: 'Little Grey', type: 'air', moveIds: ['glowing-finger', 'crop-circle', 'tractor-beam', 'saucer-spin'], startingLevel: 50, startingAttack: 50 },
];

/** Whether a kind of creature is a Legendary: it can't be sold, or turned out of a kennel. */
export function isLegendary(speciesId: string): boolean {
  return LEGENDARIES.some((c) => c.id === speciesId);
}

/** The creatures the player can choose from at the start of the game. */
export const STARTER_IDS: readonly string[] = ['dragon', 'sharky', 'rhino'];

/** Looks up a creature by id. Throws if it doesn't exist, which means a typo in the data. */
export function getSpecies(id: string): CreatureSpecies {
  const species = CREATURES.find((c) => c.id === id) ?? LEGENDARIES.find((c) => c.id === id) ?? HYBRIDS.find((c) => c.id === id) ?? FINALISTS.find((c) => c.id === id);
  if (!species) throw new Error(`Unknown creature: ${id}`);
  return species;
}