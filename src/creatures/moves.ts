import type { ElementType } from './elements';

/**
 * A move a creature can use. Percentages are whole numbers (50 means 50%)
 * so damage math stays exact.
 */
export interface MoveDefinition {
  /** Stable unique id, used by creatures to list their moves. */
  id: string;
  name: string;
  type: ElementType;
  /** Chance the move hits, from 1 to 100. */
  accuracyPercent: number;
  /** How much of the attacker's attack skill becomes damage, from 1 to 100. */
  damagePercent: number;
  /** Whether the move can also be used out in the world, not just in battle. */
  usableOutsideBattle: boolean;
}

/** Every move in the game, aligned with CREATURES_LIST.md. */
export const MOVES: readonly MoveDefinition[] = [
  // Creature 1: Dragon (Fire)
  { id: 'baby-nuke', name: 'Baby Nuke', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'flamethrower', name: 'Flamethrower', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'fire-slice', name: 'Fire Slice', type: 'fire', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'ember-fang', name: 'Ember Fang', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'cinder-dash', name: 'Cinder Dash', type: 'fire', accuracyPercent: 95, damagePercent: 70, usableOutsideBattle: false },
  { id: 'magma-spit', name: 'Magma Spit', type: 'fire', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'tail-scorch', name: 'Tail Scorch', type: 'fire', accuracyPercent: 85, damagePercent: 90, usableOutsideBattle: false },
  { id: 'pyre-vortex', name: 'Pyre Vortex', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'solar-flare-rush', name: 'Solar Flare Rush', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'cataclysm-breath', name: 'Cataclysm Breath', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 2: Sharky (Water)
  { id: 'tsunami', name: 'Tsunami', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'bubble-bazooka', name: 'Bubble Bazooka', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'rip-current', name: 'Rip Current', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'sudz', name: 'Sudz', type: 'water', accuracyPercent: 100, damagePercent: 45, usableOutsideBattle: false },
  { id: 'hydro-jaw', name: 'Hydro Jaw', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'geyser-slam', name: 'Geyser Slam', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'abyssal-dive', name: 'Abyssal Dive', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'maelstrom-bite', name: 'Maelstrom Bite', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'trench-crush', name: 'Trench Crush', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'leviathan-surge', name: 'Leviathan Surge', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 3: Rhino (Earth)
  { id: 'earthquake', name: 'Earthquake', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'horn-charge', name: 'Horn Charge', type: 'earth', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'pebble-barrage', name: 'Pebble Barrage', type: 'earth', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'turf-stomp', name: 'Turf Stomp', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'boulder-roll', name: 'Boulder Roll', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'fault-line', name: 'Fault Line', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'basalt-gore', name: 'Basalt Gore', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tectonic-horn', name: 'Tectonic Horn', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'crater-stampede', name: 'Crater Stampede', type: 'earth', accuracyPercent: 70, damagePercent: 100, usableOutsideBattle: false },
  { id: 'pangaea-shatter', name: 'Pangaea Shatter', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 4: Falcon (Air)
  { id: 'tornado', name: 'Tornado', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'speed-punch', name: 'Speed Punch', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'claws', name: 'Claws', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'bite', name: 'Bite', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'air-slice', name: 'Air Slice', type: 'air', accuracyPercent: 95, damagePercent: 70, usableOutsideBattle: false },
  { id: 'sonic-dive', name: 'Sonic Dive', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'gale-talon', name: 'Gale Talon', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'jetstream-uppercut', name: 'Jetstream Uppercut', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'cyclone-wing', name: 'Cyclone Wing', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'skybreaker-tempest', name: 'Skybreaker Tempest', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 5: Cinderfox (Fire)
  { id: 'pyro-eruption', name: 'Pyro Eruption', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'spark-whisker', name: 'Spark Whisker', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'scale-swipe', name: 'Scale Swipe', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'hot-coal-toss', name: 'Hot Coal Toss', type: 'fire', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'flame-pounce', name: 'Flame Pounce', type: 'fire', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'ash-tornado', name: 'Ash Tornado', type: 'fire', accuracyPercent: 90, damagePercent: 80, usableOutsideBattle: false },
  { id: 'blazing-coils', name: 'Blazing Coils', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'hellfire-burrow', name: 'Hellfire Burrow', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'inferno-tailspin', name: 'Inferno Tailspin', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'supernova-pounce', name: 'Supernova Pounce', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 6: Plesiosnap (Water)
  { id: 'deluge-wave', name: 'Deluge Wave', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'shell-jet', name: 'Shell Jet', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'brine-snap', name: 'Brine Snap', type: 'water', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'mist-spray', name: 'Mist Spray', type: 'water', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'neck-whip', name: 'Neck Whip', type: 'water', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'whirlpool-bite', name: 'Whirlpool Bite', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'tidal-carapace', name: 'Tidal Carapace', type: 'water', accuracyPercent: 90, damagePercent: 90, usableOutsideBattle: false },
  { id: 'monsoon-crush', name: 'Monsoon Crush', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'deep-sea-geyser', name: 'Deep-Sea Geyser', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'ocean-trench-roar', name: 'Ocean Trench Roar', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 7: Stegobear (Earth)
  { id: 'landslide-roar', name: 'Landslide Roar', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'thagomizer-swing', name: 'Thagomizer Swing', type: 'earth', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'mud-maul', name: 'Mud Maul', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'gravel-paw', name: 'Gravel Paw', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'spine-slam', name: 'Spine Slam', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'bedrock-hug', name: 'Bedrock Hug', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'quake-paw', name: 'Quake Paw', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'plate-avalanche', name: 'Plate Avalanche', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'mammoth-tremor', name: 'Mammoth Tremor', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'continental-slam', name: 'Continental Slam', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 8: Quetzalowl (Air)
  { id: 'gale-vortex', name: 'Gale Vortex', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'silent-gust', name: 'Silent Gust', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'beak-pierce', name: 'Beak Pierce', type: 'air', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'feather-dart', name: 'Feather Dart', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'draft-swoop', name: 'Draft Swoop', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'whiplash-wing', name: 'Whiplash Wing', type: 'air', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'sky-talon-dive', name: 'Sky Talon Dive', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'stratosphere-strike', name: 'Stratosphere Strike', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'hurricane-screech', name: 'Hurricane Screech', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'apex-maelstrom', name: 'Apex Maelstrom', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 9: Magmantis (Fire)
  { id: 'wildfire-blast', name: 'Wildfire Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'boiling-spray', name: 'Boiling Spray', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'scythe-spark', name: 'Scythe Spark', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'warm-gust', name: 'Warm Gust', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'twin-ember-cut', name: 'Twin Ember Cut', type: 'fire', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'ignis-leap', name: 'Ignis Leap', type: 'fire', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'thermal-slash', name: 'Thermal Slash', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'furnace-guillotine', name: 'Furnace Guillotine', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'plasma-scythes', name: 'Plasma Scythes', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'scorched-earth-blitz', name: 'Scorched Earth Blitz', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 10: Narwhalrus (Water)
  { id: 'glacial-surge', name: 'Glacial Surge', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'tusk-jab', name: 'Tusk Jab', type: 'water', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'blubber-bellyflop', name: 'Blubber Bellyflop', type: 'water', accuracyPercent: 95, damagePercent: 55, usableOutsideBattle: false },
  { id: 'cold-splash', name: 'Cold Splash', type: 'water', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'ice-water-lance', name: 'Ice-Water Lance', type: 'water', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'arctic-roll', name: 'Arctic Roll', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'brine-geyser', name: 'Brine Geyser', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tusk-tempest', name: 'Tusk Tempest', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'subzero-tsunami', name: 'Subzero Tsunami', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'frozen-abyss', name: 'Frozen Abyss', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 11: Ankylodillo (Earth)
  { id: 'tectonic-quake', name: 'Tectonic Quake', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'club-tail', name: 'Club Tail', type: 'earth', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'dirt-dig', name: 'Dirt Dig', type: 'earth', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'armor-butt', name: 'Armor Butt', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'stone-spin', name: 'Stone Spin', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cavern-slam', name: 'Cavern Slam', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'ironclad-charge', name: 'Ironclad Charge', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'meteor-tail', name: 'Meteor Tail', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'granite-crush', name: 'Granite Crush', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'earthcore-impact', name: 'Earthcore Impact', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 12: Pterohawk (Air)
  { id: 'cyclone-twister', name: 'Cyclone Twister', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'crest-snap', name: 'Crest Snap', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'wind-puff', name: 'Wind Puff', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'talon-rake', name: 'Talon Rake', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'updraft-glider', name: 'Updraft Glider', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'sky-cutter', name: 'Sky Cutter', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'tempest-dive', name: 'Tempest Dive', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'razor-windstorm', name: 'Razor Windstorm', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'thundercloud-swoop', name: 'Thundercloud Swoop', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'heavensplitter', name: 'Heavensplitter', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 13: Pyroraptor (Fire)
  { id: 'magma-blast', name: 'Magma Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'flame-claw', name: 'Flame Claw', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'ember-hop', name: 'Ember Hop', type: 'fire', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'tail-flick', name: 'Tail Flick', type: 'fire', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'ash-ambush', name: 'Ash Ambush', type: 'fire', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'flare-leap', name: 'Flare Leap', type: 'fire', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'inferno-bite', name: 'Inferno Bite', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'volcanic-pack-rush', name: 'Volcanic Pack-Rush', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'cinder-shred', name: 'Cinder Shred', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'dragonfire-frenzy', name: 'Dragonfire Frenzy', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 14: Mantarayx (Water)
  { id: 'tidal-surge', name: 'Tidal Surge', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'ripple-flap', name: 'Ripple Flap', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'bubble-pulse', name: 'Bubble Pulse', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'whip-tail', name: 'Whip Tail', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'current-glide', name: 'Current Glide', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'hydro-shock', name: 'Hydro Shock', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'undertow-slam', name: 'Undertow Slam', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'abyssal-vortex', name: 'Abyssal Vortex', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'riptide-tempest', name: 'Riptide Tempest', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'pelagic-cataclysm', name: 'Pelagic Cataclysm', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 15: Mastowolf (Earth)
  { id: 'fissure-tremor', name: 'Fissure Tremor', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'tusk-swipe', name: 'Tusk Swipe', type: 'earth', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'loam-bite', name: 'Loam Bite', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'dust-howl', name: 'Dust Howl', type: 'earth', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'trunk-slam', name: 'Trunk Slam', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'pack-quake', name: 'pack Quake', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'boulder-fang', name: 'Boulder Fang', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'glacial-bedrock', name: 'Glacial Bedrock', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'mammoth-howlquake', name: 'Mammoth Howlquake', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'worldshaker-charge', name: 'Worldshaker Charge', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 16: Zephyrbird (Air)
  { id: 'whirlwind-gust', name: 'Whirlwind Gust', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'needle-beak', name: 'Needle Beak', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'hover-buzz', name: 'Hover Buzz', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'breeze-wing', name: 'Breeze Wing', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'zipping-slash', name: 'Zipping Slash', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'vortex-hover', name: 'Vortex Hover', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'air-lance', name: 'Air Lance', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'hyper-gale-thrust', name: 'Hyper-Gale Thrust', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-ripper-spin', name: 'Sky-Ripper Spin', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'stormfront-blitz', name: 'Stormfront Blitz', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 17: Flarebadger (Fire)
  { id: 'inferno-blast', name: 'Inferno Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'fierce-scratch', name: 'Fierce Scratch', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'ember-snarl', name: 'Ember Snarl', type: 'fire', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'cinder-bite', name: 'Cinder Bite', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'unyielding-flame', name: 'Unyielding Flame', type: 'fire', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'magma-maul', name: 'Magma Maul', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'scorch-claw', name: 'Scorch Claw', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'brimstone-rage', name: 'Brimstone Rage', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'molten-rampage', name: 'Molten Rampage', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'apocalyptic-roar', name: 'Apocalyptic Roar', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 18: Mosacroc (Water)
  { id: 'surge-wave', name: 'Surge Wave', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'death-roll', name: 'Death Roll', type: 'water', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'tail-lash', name: 'Tail Lash', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'water-jet', name: 'Water Jet', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'hydro-clamp', name: 'Hydro Clamp', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'swampland-surge', name: 'Swampland Surge', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'leviathan-bite-18', name: 'Leviathan Bite', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'abyssal-deathroll', name: 'Abyssal Deathroll', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'tidal-jawbreaker', name: 'Tidal Jawbreaker', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'oceanic-apex', name: 'Oceanic Apex', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 19: Terragator (Earth)
  { id: 'quake-slam', name: 'Quake Slam', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'silt-swipe', name: 'Silt Swipe', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'swamp-stomp', name: 'Swamp Stomp', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'pebble-toss', name: 'Pebble Toss', type: 'earth', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'clay-crush', name: 'Clay Crush', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'rubble-rake', name: 'Rubble Rake', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'bog-tremor', name: 'Bog Tremor', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'canyon-cleaver', name: 'Canyon Cleaver', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'earthshatter-maul', name: 'Earthshatter Maul', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'lithosphere-smash', name: 'Lithosphere Smash', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 20: Stratoswift (Air)
  { id: 'tempest-gust', name: 'Tempest Gust', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'tail-rudder-whip', name: 'Tail-Rudder Whip', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'gust-dart', name: 'Gust Dart', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'wing-flick', name: 'Wing Flick', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'slipstream-cut', name: 'Slipstream Cut', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'whirlwind-dive', name: 'Whirlwind Dive', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'gale-piercer', name: 'Gale Piercer', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'jet-wing-barrage', name: 'Jet-Wing Barrage', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'hurricane-spiral', name: 'Hurricane Spiral', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'stratosphere-vortex', name: 'Stratosphere Vortex', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 21: Vulcanstag (Fire)
  { id: 'pyre-blast', name: 'Pyre Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'antler-spark', name: 'Antler Spark', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'ember-hoof', name: 'Ember Hoof', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'heat-haze', name: 'Heat Haze', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'scorched-antler-charge', name: 'Scorched Antler Charge', type: 'fire', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cinder-stampede', name: 'Cinder Stampede', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'magma-rack', name: 'Magma Rack', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'wildfire-crown', name: 'Wildfire Crown', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'inferno-stag-rush', name: 'Inferno Stag-Rush', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'solar-antler-nova', name: 'Solar Antler Nova', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 22: Hydroctopus (Water)
  { id: 'deluge-surge', name: 'Deluge Surge', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'ink-jet', name: 'Ink Jet', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'armoured-jaw', name: 'Armoured Jaw', type: 'water', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'tentacle-slap', name: 'Tentacle Slap', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'brine-suction', name: 'Brine Suction', type: 'water', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'abyssal-lash', name: 'Abyssal Lash', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'hydro-guillotine', name: 'Hydro Guillotine', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'kraken-whirlpool', name: 'Kraken Whirlpool', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'trench-crusher', name: 'Trench Crusher', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'maelstrom-abyss', name: 'Maelstrom Abyss', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 23: Cragboar (Earth)
  { id: 'fault-tremor', name: 'Fault Tremor', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'tusk-dig', name: 'Tusk Dig', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'dirt-grapple', name: 'Dirt Grapple', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'pebble-butt', name: 'Pebble Butt', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'crag-tackle', name: 'Crag Tackle', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'rockslide-snort', name: 'Rockslide Snort', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'basalt-jaw', name: 'Basalt Jaw', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'seismic-gore', name: 'Seismic Gore', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'landslide-stampede', name: 'Landslide Stampede', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'tectonic-juggernaut', name: 'Tectonic Juggernaut', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 24: Aerocondor (Air)
  { id: 'gale-twister', name: 'Gale Twister', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'wingbeat-gust', name: 'Wingbeat Gust', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'hook-beak', name: 'Hook Beak', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'thermal-glide', name: 'Thermal Glide', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'canyon-draft', name: 'Canyon Draft', type: 'air', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'sky-lash-wing', name: 'Sky-Lash Wing', type: 'air', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'tempest-talon', name: 'Tempest Talon', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'hurricane-soar', name: 'Hurricane Soar', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'jetstream-crush', name: 'Jetstream Crush', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-king-tempest', name: 'Sky-King Tempest', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 25: Ashlynx (Fire)
  { id: 'magma-eruption', name: 'Magma Eruption', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'ear-tuft-slash', name: 'Ear-Tuft Slash', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'saber-spark', name: 'Saber Spark', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'warm-purr-blast', name: 'Warm Purr-Blast', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'cinder-pounce', name: 'Cinder Pounce', type: 'fire', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'flame-fang', name: 'Flame Fang', type: 'fire', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'pyro-leap', name: 'Pyro Leap', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'sabertooth-inferno', name: 'Sabertooth Inferno', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'molten-fang-rush', name: 'Molten Fang-Rush', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sunfire-predator', name: 'Sunfire Predator', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 26: Pelagiseal (Water)
  { id: 'tidal-wave', name: 'Tidal Wave', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'spiral-saw-bite', name: 'Spiral Saw-Bite', type: 'water', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'flipper-slap', name: 'Flipper Slap', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'brine-spray', name: 'Brine Spray', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'ice-water-torpedo', name: 'Ice-Water Torpedo', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'whirlpool-jaw', name: 'Whirlpool Jaw', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'deep-surge', name: 'Deep Surge', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'saw-tooth-maelstrom', name: 'Saw-Tooth Maelstrom', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'glacial-tsunami-26', name: 'Glacial Tsunami', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'abyssal-saw-surge', name: 'Abyssal Saw-Surge', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 27: Stonepangolin (Earth)
  { id: 'quake-blast', name: 'Quake Blast', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'scale-roll', name: 'Scale Roll', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'loam-claw', name: 'Loam Claw', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'shell-thump', name: 'Shell Thump', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'boulder-bowl', name: 'Boulder Bowl', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'fault-crush', name: 'Fault Crush', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'dome-slam', name: 'Dome Slam', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tectonic-roll', name: 'Tectonic Roll', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'granite-dome', name: 'Granite Dome', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'planet-crusher-roll', name: 'Planet-Crusher Roll', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 28: Cyclomoth (Air)
  { id: 'whirlwind-vortex', name: 'Whirlwind Vortex', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'wing-scale-gust', name: 'Wing-Scale Gust', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'mandible-snap', name: 'Mandible Snap', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'flutter-draft', name: 'Flutter Draft', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'four-wing-slash', name: 'Four-Wing Slash', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cyclone-flutter', name: 'Cyclone Flutter', type: 'air', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'gale-mandible', name: 'Gale Mandible', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tempest-wing-storm', name: 'Tempest Wing-Storm', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'vortex-swarm', name: 'Vortex Swarm', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-cyclone-fury', name: 'Sky-Cyclone Fury', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 29: Embercrow (Fire)
  { id: 'wildfire-surge', name: 'Wildfire Surge', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'long-claw-spark', name: 'Long-Claw Spark', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'cinder-cackle', name: 'Cinder Cackle', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'hot-beak-peck', name: 'Hot Beak Peck', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'ash-talon-cut', name: 'Ash Talon Cut', type: 'fire', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'flame-scythe', name: 'Flame Scythe', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'pyre-feather-slash', name: 'Pyre Feather Slash', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'inferno-scythe-claws', name: 'Inferno Scythe-Claws', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'blazing-murder', name: 'Blazing Murder', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'phoenix-scythe-nova', name: 'Phoenix Scythe-Nova', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 30: Aquacrab (Water)
  { id: 'deluge-wave-30', name: 'Deluge Wave', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'pincer-snap', name: 'Pincer Snap', type: 'water', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'brine-bubble', name: 'Brine Bubble', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'tail-sting', name: 'Tail Sting', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'hydro-claw-crush', name: 'Hydro Claw-Crush', type: 'water', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'tidal-pincer', name: 'Tidal Pincer', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'abyssal-sting', name: 'Abyssal Sting', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'maelstrom-pinch', name: 'Maelstrom Pinch', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'trench-scorpion', name: 'Trench Scorpion', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'leviathan-pincers', name: 'Leviathan Pincers', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 31: Terrabison (Earth)
  { id: 'landslide-quake', name: 'Landslide Quake', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'shoulder-charge', name: 'Shoulder Charge', type: 'earth', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'dirt-kick', name: 'Dirt Kick', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'hoof-thud', name: 'Hoof Thud', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'towering-slam', name: 'Towering Slam', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'fault-stampede', name: 'Fault Stampede', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'bedrock-gore', name: 'Bedrock Gore', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'seismic-herd-charge', name: 'Seismic Herd-Charge', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'mammoth-earth-ram', name: 'Mammoth Earth-Ram', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'colossus-quake', name: 'Colossus Quake', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 32: Zephyrhawk (Air)
  { id: 'gale-gust', name: 'Gale Gust', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'four-wing-glide', name: 'Four-Wing Glide', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'swift-talon', name: 'Swift Talon', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'wind-chirp', name: 'Wind Chirp', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'forest-dart', name: 'Forest Dart', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'vortex-swoop', name: 'Vortex Swoop', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'gale-strike', name: 'Gale Strike', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'cyclone-talon-dive', name: 'Cyclone Talon-Dive', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'hurricane-blitz', name: 'Hurricane Blitz', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-tempest-fury', name: 'Sky-Tempest Fury', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 33: Pyrowasp (Fire)
  { id: 'magma-blast-33', name: 'Magma Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'sail-fin-spark', name: 'Sail-Fin Spark', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'flame-sting', name: 'Flame Sting', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'ember-buzz', name: 'Ember Buzz', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'solar-sail-flare', name: 'Solar Sail Flare', type: 'fire', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cinder-sting', name: 'Cinder Sting', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'inferno-mandible', name: 'Inferno Mandible', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'brimstone-venom', name: 'Brimstone Venom', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'molten-sail-strike', name: 'Molten Sail-Strike', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'hellfire-sting-nova', name: 'Hellfire Sting-Nova', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 34: Hydrodolphin (Water)
  { id: 'tidal-surge-34', name: 'Tidal Surge', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'sonar-pulse', name: 'Sonar Pulse', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'fin-slash', name: 'Fin Slash', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'splash-leap', name: 'Splash Leap', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'hydro-torpedo', name: 'Hydro Torpedo', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'riptide-flip', name: 'Riptide Flip', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'abyssal-ram', name: 'Abyssal Ram', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tsunami-tail-slam', name: 'Tsunami Tail-Slam', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'deep-sea-sonic', name: 'Deep-Sea Sonic', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'oceanic-blitz', name: 'Oceanic Blitz', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 35: Cragmole (Earth)
  { id: 'fault-tremor-35', name: 'Fault Tremor', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'star-snout-dig', name: 'Star-Snout Dig', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'tail-club-smash', name: 'Tail-Club Smash', type: 'earth', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'gravel-burrow', name: 'Gravel Burrow', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'tunnel-ambush', name: 'Tunnel Ambush', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'bedrock-slam', name: 'Bedrock Slam', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'quake-club', name: 'Quake Club', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'seismic-burrow-up', name: 'Seismic Burrow-Up', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'granite-club-crush', name: 'Granite Club-Crush', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'subterranean-quake', name: 'Subterranean Quake', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 36: Aerobat (Air)
  { id: 'cyclone-twister-36', name: 'Cyclone Twister', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'crest-sail-gust', name: 'Crest-Sail Gust', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'echo-screech', name: 'Echo Screech', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'leathery-wing', name: 'Leathery Wing', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'night-gale-swoop', name: 'Night-Gale Swoop', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'vortex-fang', name: 'Vortex Fang', type: 'air', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'sky-sail-dive', name: 'Sky-Sail Dive', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'hurricane-sonic-wave', name: 'Hurricane Sonic-Wave', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'tempest-wing-wrap', name: 'Tempest Wing-Wrap', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'eclipse-cyclone', name: 'Eclipse Cyclone', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 37: Flarebear (Fire)
  { id: 'wildfire-blast-37', name: 'Wildfire Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'sun-chest-glow', name: 'Sun-Chest Glow', type: 'fire', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'ember-coil', name: 'Ember Coil', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'hot-claw-swipe', name: 'Hot Claw Swipe', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'magma-constriction', name: 'Magma Constriction', type: 'fire', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cinder-maul', name: 'Cinder Maul', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'inferno-crush', name: 'Inferno Crush', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'volcanic-coil-crush', name: 'Volcanic Coil-Crush', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'molten-bear-hug', name: 'Molten Bear-Hug', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'pyroclysm-coils', name: 'Pyroclysm Coils', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 38: Pelagipenguin (Water)
  { id: 'deluge-surge-38', name: 'Deluge Surge', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'flipper-paddle', name: 'Flipper Paddle', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'serpent-bite', name: 'Serpent Bite', type: 'water', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'frosty-splash', name: 'Frosty Splash', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'deep-dive-torpedo', name: 'Deep-Dive Torpedo', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'whirlpool-coil', name: 'Whirlpool Coil', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'hydro-serpent-snap', name: 'Hydro Serpent-Snap', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'maelstrom-dive', name: 'Maelstrom Dive', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'glacial-tsunami-38', name: 'Glacial Tsunami', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'leviathan-trench-dive', name: 'Leviathan Trench-Dive', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 39: Stonecamel (Earth)
  { id: 'quake-tremor', name: 'Quake Tremor', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'antler-butt', name: 'Antler Butt', type: 'earth', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'sand-spit', name: 'Sand Spit', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'dune-stomp', name: 'Dune Stomp', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'hump-rock-slam', name: 'Hump-Rock Slam', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'canyon-charge', name: 'Canyon Charge', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'basalt-antler', name: 'Basalt Antler', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tectonic-stampede', name: 'Tectonic Stampede', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'desert-quake', name: 'Desert Quake', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'continental-antler', name: 'Continental Antler', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 40: Stratojay (Air)
  { id: 'whirlwind-gust-40', name: 'Whirlwind Gust', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'crest-fan-breeze', name: 'Crest-Fan Breeze', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'mimic-squawk', name: 'Mimic Squawk', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'gust-peck', name: 'Gust Peck', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'wind-crest-slash', name: 'Wind-Crest Slash', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cyclone-dive', name: 'Cyclone Dive', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'gale-beak', name: 'Gale Beak', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tempest-crest-blast', name: 'Tempest Crest-Blast', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'hurricane-swoop', name: 'Hurricane Swoop', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-vortex-blitz', name: 'Sky-Vortex Blitz', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 41: Vulcanram (Fire)
  { id: 'inferno-blast-41', name: 'Inferno Blast', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'horn-clash', name: 'Horn Clash', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'ember-headbutt', name: 'Ember Headbutt', type: 'fire', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'spark-snort', name: 'Spark Snort', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'magma-charge', name: 'Magma Charge', type: 'fire', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'cinder-butt', name: 'Cinder Butt', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'scorch-horn', name: 'Scorch Horn', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'brimstone-headbutt', name: 'Brimstone Headbutt', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'molten-ram-rush', name: 'Molten Ram-Rush', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'supernova-ram', name: 'Supernova Ram', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 42: Hydroaxolotl (Water)
  { id: 'surge-wave-42', name: 'Surge Wave', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'boomerang-head-swipe', name: 'Boomerang-Head Swipe', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'gill-bubble', name: 'Gill Bubble', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'tail-flick-42', name: 'Tail Flick', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'regen-water-pulse', name: 'Regen-Water Pulse', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'whirlpool-head-slam', name: 'Whirlpool Head-Slam', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'abyssal-gill-jet', name: 'Abyssal Gill-Jet', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tsunami-boomerang', name: 'Tsunami Boomerang', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'deep-sea-vortex', name: 'Deep-Sea Vortex', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'primordial-deluge', name: 'Primordial Deluge', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 43: Terratortoise (Earth)
  { id: 'quake-blast-43', name: 'Quake Blast', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'shell-slam', name: 'Shell Slam', type: 'earth', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'dirt-claw', name: 'Dirt Claw', type: 'earth', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'gravel-stomp', name: 'Gravel Stomp', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'boulder-shell-spin', name: 'Boulder Shell-Spin', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'fault-crush-43', name: 'Fault Crush', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'bedrock-maul', name: 'Bedrock Maul', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'seismic-shell-slam', name: 'Seismic Shell-Slam', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'granite-juggernaut', name: 'Granite Juggernaut', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'tectonic-colossus', name: 'Tectonic Colossus', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 44: Zephyralbatross (Air)
  { id: 'tempest-twister', name: 'Tempest Twister', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'wide-wing-gust', name: 'Wide-Wing Gust', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'keel-beak-snap', name: 'Keel-Beak Snap', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'sea-breeze-glide', name: 'Sea-Breeze Glide', type: 'air', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'gale-wing-sweep', name: 'Gale Wing-Sweep', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'vortex-dive-44', name: 'Vortex Dive', type: 'air', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'sky-keel-strike', name: 'Sky-Keel Strike', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'hurricane-wing-blast', name: 'Hurricane Wing-Blast', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'jetstream-swoop', name: 'Jetstream Swoop', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-tempest-roar', name: 'Sky-Tempest Roar', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 45: Emberkomodo (Fire)
  { id: 'pyre-eruption-45', name: 'Pyre Eruption', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'serrated-flame-bite', name: 'Serrated Flame-Bite', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'cinder-tail', name: 'Cinder Tail', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'hot-breath', name: 'Hot Breath', type: 'fire', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'magma-slash', name: 'Magma Slash', type: 'fire', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'scorch-jaw', name: 'Scorch Jaw', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'inferno-tyrant-bite', name: 'Inferno Tyrant-Bite', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'volcanic-apex-roar', name: 'Volcanic Apex-Roar', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'molten-titan-crush', name: 'Molten Titan-Crush', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'cataclysmic-maw', name: 'Cataclysmic Maw', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 46: Pelagicorca (Water)
  { id: 'deluge-wave-46', name: 'Deluge Wave', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'breach-slam', name: 'Breach Slam', type: 'water', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'hydro-chirp', name: 'Hydro Chirp', type: 'water', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'fin-whip', name: 'Fin Whip', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'riptide-bite', name: 'Riptide Bite', type: 'water', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'abyssal-breach', name: 'Abyssal Breach', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'tidal-crush', name: 'Tidal Crush', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'maelstrom-leviathan', name: 'Maelstrom Leviathan', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'trench-breaker', name: 'Trench Breaker', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'ocean-king-surge', name: 'Ocean-King Surge', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 47: Cragwombat (Earth)
  { id: 'landslide-tremor', name: 'Landslide Tremor', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'cube-butt-slam', name: 'Cube-Butt Slam', type: 'earth', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'knuckle-walk-crush', name: 'Knuckle-Walk Crush', type: 'earth', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'dirt-scuff', name: 'Dirt Scuff', type: 'earth', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'burrow-quake', name: 'Burrow Quake', type: 'earth', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'rubble-slam', name: 'Rubble Slam', type: 'earth', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'basalt-knuckle', name: 'Basalt Knuckle', type: 'earth', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'seismic-butt-drop', name: 'Seismic Butt-Drop', type: 'earth', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'granite-earth-slam', name: 'Granite Earth-Slam', type: 'earth', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'tectonic-titan-walk', name: 'Tectonic Titan-Walk', type: 'earth', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 48: Cyclofalcon (Air)
  { id: 'cyclone-gust', name: 'Cyclone Gust', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'frost-wind-talon', name: 'Frost-Wind Talon', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'feathered-dart', name: 'Feathered Dart', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'sky-dive-snap', name: 'Sky-Dive Snap', type: 'air', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'gale-slash', name: 'Gale Slash', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'vortex-dive-48', name: 'Vortex Dive', type: 'air', accuracyPercent: 90, damagePercent: 85, usableOutsideBattle: false },
  { id: 'tempest-claw', name: 'Tempest Claw', type: 'air', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'hurricane-dive-bomb', name: 'Hurricane Dive-Bomb', type: 'air', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'jetstream-raptor', name: 'Jetstream Raptor', type: 'air', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'sky-vortex-sovereign', name: 'Sky-Vortex Sovereign', type: 'air', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 49: Magmascorpion (Fire)
  { id: 'wildfire-surge-49', name: 'Wildfire Surge', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'flame-pincer', name: 'Flame Pincer', type: 'fire', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'ember-stinger', name: 'Ember Stinger', type: 'fire', accuracyPercent: 95, damagePercent: 65, usableOutsideBattle: false },
  { id: 'cinder-skitter', name: 'Cinder Skitter', type: 'fire', accuracyPercent: 100, damagePercent: 50, usableOutsideBattle: false },
  { id: 'molten-tail-whip', name: 'Molten Tail-Whip', type: 'fire', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'magma-claw-grip', name: 'Magma Claw-Grip', type: 'fire', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'inferno-sting', name: 'Inferno Sting', type: 'fire', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'brimstone-tail-strike', name: 'Brimstone Tail-Strike', type: 'fire', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'volcanic-pincer-crush', name: 'Volcanic Pincer-Crush', type: 'fire', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'hellfire-emperor-sting', name: 'Hellfire Emperor-Sting', type: 'fire', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },

  // Creature 50: Hydroleviathan (Water)
  { id: 'deluge-surge-50', name: 'Deluge Surge', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: true },
  { id: 'whale-song-pulse', name: 'Whale-Song Pulse', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'leviathan-bite-50', name: 'Leviathan Bite', type: 'water', accuracyPercent: 90, damagePercent: 65, usableOutsideBattle: false },
  { id: 'tidal-tail-slap', name: 'Tidal Tail-Slap', type: 'water', accuracyPercent: 95, damagePercent: 60, usableOutsideBattle: false },
  { id: 'brine-breach', name: 'Brine Breach', type: 'water', accuracyPercent: 90, damagePercent: 75, usableOutsideBattle: false },
  { id: 'abyssal-sonic-boom', name: 'Abyssal Sonic-Boom', type: 'water', accuracyPercent: 85, damagePercent: 85, usableOutsideBattle: false },
  { id: 'hydro-jaw-crush', name: 'Hydro Jaw-Crush', type: 'water', accuracyPercent: 85, damagePercent: 95, usableOutsideBattle: false },
  { id: 'tsunami-leviathan-slam', name: 'Tsunami Leviathan-Slam', type: 'water', accuracyPercent: 80, damagePercent: 100, usableOutsideBattle: false },
  { id: 'trench-maelstrom', name: 'Trench Maelstrom', type: 'water', accuracyPercent: 75, damagePercent: 100, usableOutsideBattle: false },
  { id: 'oceanic-titan-wave', name: 'Oceanic Titan-Wave', type: 'water', accuracyPercent: 65, damagePercent: 100, usableOutsideBattle: false },
];

/** The Legendaries' own moves. Kept apart from MOVES, so no black-market good can teach them to anything else. */
export const LEGENDARY_MOVES: readonly MoveDefinition[] = [
  // Volcanoth (Fire)
  { id: 'world-ender-flare', name: 'World-Ender Flare', type: 'fire', accuracyPercent: 95, damagePercent: 100, usableOutsideBattle: true },
  { id: 'caldera-crush', name: 'Caldera Crush', type: 'fire', accuracyPercent: 100, damagePercent: 90, usableOutsideBattle: false },
  { id: 'molten-roar', name: 'Molten Roar', type: 'fire', accuracyPercent: 100, damagePercent: 80, usableOutsideBattle: false },
  { id: 'cinderstorm', name: 'Cinderstorm', type: 'fire', accuracyPercent: 90, damagePercent: 100, usableOutsideBattle: false },

  // Abyssaur (Water)
  { id: 'drowning-moon', name: 'Drowning Moon', type: 'water', accuracyPercent: 95, damagePercent: 100, usableOutsideBattle: true },
  { id: 'trench-jaws', name: 'Trench Jaws', type: 'water', accuracyPercent: 100, damagePercent: 90, usableOutsideBattle: false },
  { id: 'pressure-roar', name: 'Pressure Roar', type: 'water', accuracyPercent: 100, damagePercent: 80, usableOutsideBattle: false },
  { id: 'black-tide', name: 'Black Tide', type: 'water', accuracyPercent: 90, damagePercent: 100, usableOutsideBattle: false },

  // Titanolith (Earth)
  { id: 'continental-shrug', name: 'Continental Shrug', type: 'earth', accuracyPercent: 95, damagePercent: 100, usableOutsideBattle: true },
  { id: 'bedrock-bite', name: 'Bedrock Bite', type: 'earth', accuracyPercent: 100, damagePercent: 90, usableOutsideBattle: false },
  { id: 'boulder-yawn', name: 'Boulder Yawn', type: 'earth', accuracyPercent: 100, damagePercent: 80, usableOutsideBattle: false },
  { id: 'mountain-drop', name: 'Mountain Drop', type: 'earth', accuracyPercent: 90, damagePercent: 100, usableOutsideBattle: false },

  // Tempestrix (Air)
  { id: 'sky-splitter', name: 'Sky Splitter', type: 'air', accuracyPercent: 95, damagePercent: 100, usableOutsideBattle: true },
  { id: 'hurricane-talons', name: 'Hurricane Talons', type: 'air', accuracyPercent: 100, damagePercent: 90, usableOutsideBattle: false },
  { id: 'thunder-shriek', name: 'Thunder Shriek', type: 'air', accuracyPercent: 100, damagePercent: 80, usableOutsideBattle: false },
  { id: 'eye-of-the-storm', name: 'Eye of the Storm', type: 'air', accuracyPercent: 90, damagePercent: 100, usableOutsideBattle: false },

  // The Little Greys (story/grays.ts), who aren't Legendaries, but whose moves can't be taught either
  { id: 'glowing-finger', name: 'Glowing Finger', type: 'air', accuracyPercent: 100, damagePercent: 55, usableOutsideBattle: false },
  { id: 'crop-circle', name: 'Crop Circle', type: 'air', accuracyPercent: 100, damagePercent: 65, usableOutsideBattle: false },
  { id: 'tractor-beam', name: 'Tractor Beam', type: 'air', accuracyPercent: 95, damagePercent: 75, usableOutsideBattle: false },
  { id: 'saucer-spin', name: 'Saucer Spin', type: 'air', accuracyPercent: 85, damagePercent: 90, usableOutsideBattle: false },
];

/** Looks up a move by id. Throws if it doesn't exist, which means a typo in the data. */
export function getMove(id: string): MoveDefinition {
  const move = MOVES.find((m) => m.id === id) ?? LEGENDARY_MOVES.find((m) => m.id === id);
  if (!move) throw new Error(`Unknown move: ${id}`);
  return move;
}