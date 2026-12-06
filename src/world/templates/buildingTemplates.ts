/**
 * Building templates: the shapes the town builder (townBuilder.ts) puts on
 * its plots. Draw them like a town file: `#` for wall and exactly one door
 * letter (`h` home, `s` storefront, `b` farm, `w` warehouse, `d` depot) on the BOTTOM row, facing the street.
 * On the far side of a street the builder flips them upside down, so their
 * doors still face the street.
 *
 * Add a template here and name it in a town plan (townBuilder.ts) to use it.
 * The tests build hundreds of towns and check every one still follows the
 * rules, so a broken template fails loudly.
 */

export interface BuildingTemplate {
  rows: readonly string[];
}

export const BUILDING_TEMPLATES = {
  // Homes
  cottage: { rows: ['#####', '#####', '##h##'] },
  farmhouse: { rows: ['#######', '#######', '#######', '###h###'] },
  house: { rows: ['#######', '#######', '#######', '#######', '###h###'] },
  villa: { rows: ['#########', '#########', '#########', '#########', '####h####'] },
  tenement: { rows: ['#######', '#######', '#######', '#######', '#######', '###h###'] },

  // Storefronts
  stall: { rows: ['#####', '#####', '##s##'] },
  shop: { rows: ['#######', '#######', '#######', '###s###'] },
  hall: { rows: ['#########', '#########', '#########', '#########', '####s####'] },

  // Farms
  barn: { rows: ['#######', '#######', '#######', '###b###'] },
  homestead: { rows: ['#####', '#####', '##b##'] },

  // Warehouses (distributors)
  warehouse: { rows: ['#########', '#########', '#########', '####w####'] },

  // Factories (placeholder: a warehouse's shape, for now)
  factory: { rows: ['#########', '#########', '#########', '####k####'] },

  // City-block depots
  depot: { rows: ['#######', '#######', '###d###'] },

  // The municipal building: the council's hall, one in every town (owned by the council, never sold)
  municipal: { rows: ['#######', '#######', '#######', '###c###'] },
} as const satisfies Record<string, BuildingTemplate>;

export type BuildingTemplateName = keyof typeof BUILDING_TEMPLATES;
