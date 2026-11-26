import { describe, expect, it } from 'vitest';
import { createEmptyInputSnapshot, stepBehavior } from '../src/runtime/behaviors';
import { SpatialGrid } from '../src/runtime/collision';
import { RuntimeInstance } from '../src/runtime/instance';

describe('behaviors', () => {
  it('el plataformero cae por gravedad, aterriza en sólido y salta hasta la altura esperada', () => {
    const grid = new SpatialGrid(32);
    const floor = new RuntimeInstance({
      id: 1,
      typeId: 'floor',
      baseSize: 64,
      x: 0,
      y: 160,
      layer: 0,
      solid: true,
      defaultBehavior: { kind: 'none' },
    });
    const player = new RuntimeInstance({
      id: 2,
      typeId: 'player',
      baseSize: 16,
      x: 16,
      y: 100,
      layer: 1,
      solid: false,
      defaultBehavior: {
        kind: 'platformer',
        speed: 100,
        jump: 200,
        gravity: 500,
        useControls: true,
      },
    });

    const dt = 1 / 60;
    const input = createEmptyInputSnapshot(320);

    // Cae hasta tocar el piso (y = 160 - 16 = 144)
    for (let i = 0; i < 60; i++) {
      grid.clear();
      grid.insert(floor);
      grid.insert(player);
      stepBehavior(player, dt, input, grid, { kind: 'dpad' });
    }
    expect(player.y).toBe(144);
    expect(player.onGround).toBe(true);

    // Presionar A para saltar
    input.justPressed.a = true;
    input.down.a = true;
    let minY = player.y;
    for (let i = 0; i < 60; i++) {
      grid.clear();
      grid.insert(floor);
      grid.insert(player);
      stepBehavior(player, dt, input, grid, { kind: 'dpad' });
      input.justPressed.a = false;
      if (player.y < minY) minY = player.y;
    }

    // Altura teórica v^2 / (2g) = 200^2 / 1000 = 40 px => minY ~ 104
    const jumpHeight = 144 - minY;
    expect(jumpHeight).toBeGreaterThan(36);
    expect(jumpHeight).toBeLessThan(43);
  });

  it('fourDir mueve en 4 direcciones normalizando diagonal', () => {
    const grid = new SpatialGrid(32);
    const hero = new RuntimeInstance({
      id: 1,
      typeId: 'hero',
      baseSize: 16,
      x: 50,
      y: 50,
      layer: 0,
      solid: false,
      defaultBehavior: { kind: 'fourDir', speed: 120, useControls: true },
    });
    const input = createEmptyInputSnapshot(320);
    input.down.right = true;
    input.down.down = true;
    grid.insert(hero);
    stepBehavior(hero, 1 / 60, input, grid, { kind: 'dpad' });
    const dist = Math.hypot(hero.x - 50, hero.y - 50);
    expect(dist).toBeCloseTo(2, 1); // 120 * (1/60) = 2 px
  });
});
