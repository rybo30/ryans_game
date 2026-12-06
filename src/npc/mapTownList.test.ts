import { describe, expect, it } from 'vitest';
import { townPanel } from './mapTownList';
import { createWorldState } from '../simulation/world';
import { withPlayer } from '../simulation/playerActions';
import { buildingsInWorld, TOWNS } from '../world/worldMap';

describe('the world map town list', () => {
  const world = withPlayer(createWorldState(3));
  const townId = Object.keys(TOWNS).find((id) => buildingsInWorld(id, world.built ?? {}).length > 0) ?? Object.keys(TOWNS)[0];

  it('names the town, and says so when the player is in it', () => {
    expect(townPanel(world, townId, 'Thornberry', false).heading).toBe('Thornberry');
    expect(townPanel(world, townId, 'Thornberry', true).heading).toBe("Thornberry (you're here)");
  });

  it('counts businesses by kind on the first line, then lists each one with its owner and daily earnings', () => {
    const panel = townPanel(world, townId, 'Thornberry', false);
    expect(panel.lines.length).toBeGreaterThan(1);
    expect(panel.lines[0]).toMatch(/\d/);
    expect(panel.lines.slice(1).every((line) => /(run by|open to anyone|\.$)/.test(line))).toBe(true);
  });
});
