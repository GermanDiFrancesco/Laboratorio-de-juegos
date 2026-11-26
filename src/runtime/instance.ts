import type { DefaultBehavior } from '../model/types';

export type Value = number | string | boolean;

export interface ActiveBehavior {
  kind: 'none' | 'platformer' | 'fourDir';
  speed: number;
  jump: number;
  gravity: number;
  useControls: boolean;
}

export class RuntimeInstance {
  readonly id: number;
  readonly typeId: string;
  readonly baseSize: number;
  imageTypeId: string;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  visible = true;
  flipX = false;
  scale = 1;
  layer: number;
  solid: boolean;
  behavior: ActiveBehavior;
  onGround = false;
  coyoteTimer = 0;
  vars = new Map<string, Value>();
  lists = new Map<string, Value[]>();
  say: { text: string; until: number } | null = null;
  destroyed = false;

  constructor(opts: {
    id: number;
    typeId: string;
    baseSize: number;
    x: number;
    y: number;
    layer: number;
    solid: boolean;
    defaultBehavior: DefaultBehavior;
  }) {
    this.id = opts.id;
    this.typeId = opts.typeId;
    this.imageTypeId = opts.typeId;
    this.baseSize = opts.baseSize;
    this.x = opts.x;
    this.y = opts.y;
    this.layer = opts.layer;
    this.solid = opts.solid;
    this.behavior = cloneBehavior(opts.defaultBehavior);
  }

  get width(): number {
    return this.baseSize * this.scale;
  }

  get height(): number {
    return this.baseSize * this.scale;
  }
}

export function cloneBehavior(b: DefaultBehavior): ActiveBehavior {
  if (b.kind === 'platformer') {
    return {
      kind: 'platformer',
      speed: b.speed,
      jump: b.jump,
      gravity: b.gravity,
      useControls: b.useControls,
    };
  }
  if (b.kind === 'fourDir') {
    return {
      kind: 'fourDir',
      speed: b.speed,
      jump: 0,
      gravity: 0,
      useControls: b.useControls,
    };
  }
  return { kind: 'none', speed: 0, jump: 0, gravity: 0, useControls: false };
}
