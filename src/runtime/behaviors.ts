import type { ControlsPreset } from '../model/types';
import { moveAndCollide, type SpatialGrid } from './collision';
import type { RuntimeInstance } from './instance';

export type ButtonName = 'left' | 'right' | 'up' | 'down' | 'a' | 'b';

export interface InputSnapshot {
  down: Record<ButtonName, boolean>;
  justPressed: Record<ButtonName, boolean>;
  pointerDown: boolean;
  pointerJustPressed: boolean;
  pointerX: number;
  pointerY: number;
  sceneWidth: number;
}

const MAX_FALL_SPEED = 600;

export function createEmptyInputSnapshot(sceneWidth = 320): InputSnapshot {
  return {
    down: { left: false, right: false, up: false, down: false, a: false, b: false },
    justPressed: { left: false, right: false, up: false, down: false, a: false, b: false },
    pointerDown: false,
    pointerJustPressed: false,
    pointerX: 0,
    pointerY: 0,
    sceneWidth,
  };
}

export function triggerPlatformerJump(inst: RuntimeInstance): boolean {
  if (inst.behavior.kind !== 'platformer') return false;
  if (inst.onGround || inst.coyoteTimer > 0) {
    inst.vy = -inst.behavior.jump;
    inst.onGround = false;
    inst.coyoteTimer = 0;
    return true;
  }
  return false;
}

/**
 * Ejecuta un paso de física y comportamiento para una instancia.
 */
export function stepBehavior(
  inst: RuntimeInstance,
  dt: number,
  input: InputSnapshot,
  grid: SpatialGrid,
  controlsPreset: ControlsPreset,
): void {
  if (inst.destroyed) return;

  if (inst.coyoteTimer > 0) {
    inst.coyoteTimer = Math.max(0, inst.coyoteTimer - dt);
  }

  const beh = inst.behavior;

  if (beh.kind === 'platformer') {
    if (beh.useControls) {
      let dirX = 0;
      if (input.down.left) dirX -= 1;
      if (input.down.right) dirX += 1;
      inst.vx = dirX * beh.speed;
      if (dirX < 0) inst.flipX = true;
      else if (dirX > 0) inst.flipX = false;

      // Salto con botón A (cruceta), o tocando la mitad derecha si solo hay 2 flechas horizontales
      const arrowsHorizontalOnly = controlsPreset.kind === 'arrows2' && controlsPreset.axis === 'h';
      const rightTapJump =
        arrowsHorizontalOnly && input.pointerJustPressed && input.pointerX >= input.sceneWidth * 0.5;
      const jumpPressed = input.justPressed.a || rightTapJump;
      if (jumpPressed) {
        triggerPlatformerJump(inst);
      }
    }

    inst.vy = Math.min(MAX_FALL_SPEED, inst.vy + beh.gravity * dt);
    moveAndCollide(inst, inst.vx * dt, inst.vy * dt, grid);
    return;
  }

  if (beh.kind === 'fourDir') {
    if (beh.useControls) {
      let dx = 0;
      let dy = 0;
      if (controlsPreset.kind === 'arrows2') {
        if (controlsPreset.axis === 'h') {
          if (input.down.left) dx -= 1;
          if (input.down.right) dx += 1;
        } else {
          if (input.down.up) dy -= 1;
          if (input.down.down) dy += 1;
        }
      } else {
        if (input.down.left) dx -= 1;
        if (input.down.right) dx += 1;
        if (input.down.up) dy -= 1;
        if (input.down.down) dy += 1;
      }

      if (dx !== 0 && dy !== 0) {
        dx *= Math.SQRT1_2;
        dy *= Math.SQRT1_2;
      }
      inst.vx = dx * beh.speed;
      inst.vy = dy * beh.speed;
      if (dx < 0) inst.flipX = true;
      else if (dx > 0) inst.flipX = false;
    }

    if (inst.vx !== 0 || inst.vy !== 0) {
      moveAndCollide(inst, inst.vx * dt, inst.vy * dt, grid);
    }
    return;
  }

  if (inst.vx !== 0 || inst.vy !== 0) {
    moveAndCollide(inst, inst.vx * dt, inst.vy * dt, grid);
  }
}
