import type { RuntimeInstance } from './instance';

export const GRID_CELL_SIZE = 32;

export function aabbOverlap(a: RuntimeInstance, b: RuntimeInstance): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function aabbOverlapBox(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  b: RuntimeInstance,
): boolean {
  return ax < b.x + b.width && ax + aw > b.x && ay < b.y + b.height && ay + ah > b.y;
}

/**
 * Grilla espacial uniforme para consultas rápidas AABB O(1) promedio.
 */
export class SpatialGrid {
  private readonly cellSize: number;
  private readonly cells = new Map<number, RuntimeInstance[]>();
  private readonly querySeen = new Set<number>();

  constructor(cellSize = GRID_CELL_SIZE) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cy: number): number {
    // Rango de coords [-16384..16383] en celdas cabe en entero exacto de 32 bits
    return ((cx + 16384) << 15) ^ (cy + 16384);
  }

  clear(): void {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
    }
  }

  insert(inst: RuntimeInstance): void {
    if (inst.destroyed) return;
    const minX = Math.floor(inst.x / this.cellSize);
    const maxX = Math.floor((inst.x + inst.width - 0.0001) / this.cellSize);
    const minY = Math.floor(inst.y / this.cellSize);
    const maxY = Math.floor((inst.y + inst.height - 0.0001) / this.cellSize);

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const k = this.key(cx, cy);
        let bucket = this.cells.get(k);
        if (!bucket) {
          bucket = [];
          this.cells.set(k, bucket);
        }
        bucket.push(inst);
      }
    }
  }

  queryBox(x: number, y: number, w: number, h: number, out: RuntimeInstance[]): void {
    out.length = 0;
    this.querySeen.clear();
    const minX = Math.floor(x / this.cellSize);
    const maxX = Math.floor((x + w - 0.0001) / this.cellSize);
    const minY = Math.floor(y / this.cellSize);
    const maxY = Math.floor((y + h - 0.0001) / this.cellSize);

    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const inst = bucket[i];
          if (!inst.destroyed && !this.querySeen.has(inst.id)) {
            this.querySeen.add(inst.id);
            out.push(inst);
          }
        }
      }
    }
  }
}

const _candidates: RuntimeInstance[] = [];

/**
 * Mueve una instancia dx, dy resolviendo colisiones eje por eje contra sólidos visibles.
 * Subdivide movimientos mayores a 8 px para evitar tunneling a alta velocidad.
 */
export function moveAndCollide(
  inst: RuntimeInstance,
  dx: number,
  dy: number,
  grid: SpatialGrid,
): void {
  const maxDelta = Math.max(Math.abs(dx), Math.abs(dy));
  const steps = maxDelta > 8 ? Math.ceil(maxDelta / 8) : 1;
  const sx = dx / steps;
  const sy = dy / steps;

  let landed = false;

  for (let step = 0; step < steps; step++) {
    // Eje X
    if (sx !== 0) {
      inst.x += sx;
      grid.queryBox(inst.x, inst.y, inst.width, inst.height, _candidates);
      for (let i = 0; i < _candidates.length; i++) {
        const other = _candidates[i];
        if (other === inst || !other.solid || !other.visible) continue;
        if (!aabbOverlap(inst, other)) continue;
        if (sx > 0) {
          inst.x = other.x - inst.width;
        } else {
          inst.x = other.x + other.width;
        }
        inst.vx = 0;
      }
    }

    // Eje Y
    if (sy !== 0) {
      inst.y += sy;
      grid.queryBox(inst.x, inst.y, inst.width, inst.height, _candidates);
      for (let i = 0; i < _candidates.length; i++) {
        const other = _candidates[i];
        if (other === inst || !other.solid || !other.visible) continue;
        if (!aabbOverlap(inst, other)) continue;
        if (sy > 0) {
          inst.y = other.y - inst.height;
          landed = true;
        } else {
          inst.y = other.y + other.height;
        }
        inst.vy = 0;
      }
    }
  }

  if (landed) {
    inst.onGround = true;
    inst.coyoteTimer = 0.08;
  } else if (sy !== 0) {
    // Si está cayendo o subiendo en el aire, verificamos si hay un sólido justo debajo a 0.1px
    grid.queryBox(inst.x, inst.y + inst.height, inst.width, 0.5, _candidates);
    let touchingFloor = false;
    for (let i = 0; i < _candidates.length; i++) {
      const other = _candidates[i];
      if (other !== inst && other.solid && other.visible) {
        if (
          inst.x < other.x + other.width &&
          inst.x + inst.width > other.x &&
          Math.abs(inst.y + inst.height - other.y) <= 0.5
        ) {
          touchingFloor = true;
          break;
        }
      }
    }
    inst.onGround = touchingFloor;
    if (touchingFloor) inst.coyoteTimer = 0.08;
  }
}
