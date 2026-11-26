import { describe, expect, it } from 'vitest';
import { SpatialGrid, aabbOverlap, moveAndCollide } from '../src/runtime/collision';
import { RuntimeInstance } from '../src/runtime/instance';

function makeInst(id: number, x: number, y: number, size = 16, solid = false): RuntimeInstance {
  return new RuntimeInstance({
    id,
    typeId: 't1',
    baseSize: size,
    x,
    y,
    layer: 0,
    solid,
    defaultBehavior: { kind: 'none' },
  });
}

describe('collision & SpatialGrid', () => {
  it('SpatialGrid coincide exactamente con fuerza bruta en escena aleatoria', () => {
    const grid = new SpatialGrid(32);
    const items: RuntimeInstance[] = [];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 1; i <= 120; i++) {
      const inst = makeInst(
        i,
        Math.floor(rand() * 300),
        Math.floor(rand() * 220),
        i % 3 === 0 ? 32 : 16,
      );
      items.push(inst);
      grid.insert(inst);
    }

    const out: RuntimeInstance[] = [];
    for (const a of items) {
      grid.queryBox(a.x, a.y, a.width, a.height, out);
      const gridSet = new Set(out.filter((b) => b !== a && aabbOverlap(a, b)).map((b) => b.id));
      const bruteSet = new Set(items.filter((b) => b !== a && aabbOverlap(a, b)).map((b) => b.id));
      expect(gridSet).toEqual(bruteSet);
    }
  });

  it('moveAndCollide no atraviesa paredes ni a alta velocidad', () => {
    const grid = new SpatialGrid(32);
    const wall = makeInst(1, 100, 50, 16, true);
    const player = makeInst(2, 20, 50, 16, false);
    grid.insert(wall);
    grid.insert(player);

    // Intento de movimiento de 200 px en un solo paso (muy por encima del ancho de la pared)
    moveAndCollide(player, 200, 0, grid);
    expect(player.x).toBe(100 - 16);
    expect(player.vx).toBe(0);
  });
});
