/**
 * Gates: where roads leave a town. A town can have a road out on each of
 * its four sides; each is a 2-tile gap in its tree border.
 */

export type Side = 'north' | 'south' | 'east' | 'west';

/** A road out of a town, in one of its edges. */
export interface Gate {
  side: Side;
  /** The gap in the town's edge, inside the town (its top or left tile). */
  x: number;
  y: number;
}

/** Whether a gate is where it should be: in the edge of its side. */
export function gateOnItsSide(gate: Gate, width: number, height: number): boolean {
  switch (gate.side) {
    case 'north':
      return gate.y === 0;
    case 'south':
      return gate.y === height - 1;
    case 'west':
      return gate.x === 0;
    case 'east':
      return gate.x === width - 1;
  }
}

/**
 * Everything wrong with a town's edge, as readable messages: every gate
 * must be a 2-tile gap of path in the edge of its side, with at most one
 * gate on each side, and the rest of the edge must be trees, so roads only
 * meet the town at its gates.
 */
export function edgeProblems(town: { name: string; rows: readonly string[]; gates: readonly Gate[] }): string[] {
  const problems: string[] = [];
  const height = town.rows.length;
  const width = town.rows[0]?.length ?? 0;
  if (town.gates.length === 0) problems.push(`${town.name} has no road out (no gates).`);
  const sides = town.gates.map((g) => g.side);
  if (new Set(sides).size !== sides.length) problems.push(`${town.name} has two gates on the same side: ${sides.join(', ')}.`);
  const gaps = new Set<string>();
  for (const gate of town.gates) {
    if (!gateOnItsSide(gate, width, height)) problems.push(`${town.name}'s ${gate.side} gate at (${gate.x}, ${gate.y}) isn't in its ${gate.side} edge.`);
    for (const tile of gateTiles(gate)) {
      gaps.add(`${tile.x},${tile.y}`);
      const ch = town.rows[tile.y]?.[tile.x];
      if (ch !== '=') problems.push(`${town.name}'s ${gate.side} gate needs path ('=') at (${tile.x}, ${tile.y}), but has '${ch ?? 'nothing'}'.`);
    }
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      if (onEdge && !gaps.has(`${x},${y}`) && town.rows[y][x] !== 'T') {
        problems.push(`${town.name}'s edge is open at (${x}, ${y}), where there's no gate. Close it with trees ('T') or add a gate.`);
      }
    }
  }
  return problems;
}

/** The tiles of a gate's gap: 2 wide, along its edge. */
export function gateTiles(gate: Gate): { x: number; y: number }[] {
  const across = gate.side === 'north' || gate.side === 'south';
  return [
    { x: gate.x, y: gate.y },
    across ? { x: gate.x + 1, y: gate.y } : { x: gate.x, y: gate.y + 1 },
  ];
}
