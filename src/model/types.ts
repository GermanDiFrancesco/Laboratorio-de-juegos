import { decodePixels, encodePixels, type SpriteSize } from './palette';

export type Resolution = '160x120' | '320x240' | '640x480';

export type ControlsPreset =
  | { kind: 'none' }
  | { kind: 'arrows2'; axis: 'h' | 'v' }
  | { kind: 'dpad' };

export type DefaultBehavior =
  | { kind: 'none' }
  | { kind: 'platformer'; speed: number; jump: number; gravity: number; useControls: boolean }
  | { kind: 'fourDir'; speed: number; useControls: boolean };

export interface VarDef {
  id: string;
  name: string;
  kind: 'var' | 'list';
  scope: 'global' | 'local';
  initialValue: number | string;
  monitor: boolean;
}

export interface FunctionDef {
  id: string;
  name: string;
  params: string[];
  hasReturn: boolean;
}

export type SerializedWorkspace = Record<string, unknown>;

export interface ObjectType {
  id: string;
  name: string;
  size: SpriteSize;
  pixels: string;
  solid: boolean;
  defaultBehavior: DefaultBehavior;
  blocks: SerializedWorkspace | null;
  locals: VarDef[];
  functions: FunctionDef[];
}

export interface SceneInstance {
  id: string;
  typeId: string;
  x: number;
  y: number;
  layer: number;
}

export interface Scene {
  id: string;
  name: string;
  bgColor: number;
  background: { blobKey: string; usePalette: boolean } | null;
  instances: SceneInstance[];
}

export type WaveType = 'square' | 'sawtooth' | 'sine' | 'noise';

export interface SfxrParams {
  wave: WaveType;
  freq: number;
  slide: number;
  attack: number;
  sustain: number;
  decay: number;
  vibratoDepth: number;
  vibratoSpeed: number;
  volume: number;
  notes?: number[];
  noteSpeed?: number;
}

export interface SoundDef {
  id: string;
  name: string;
  params: SfxrParams;
  loop: boolean;
}

export interface Project {
  id: string;
  name: string;
  formatVersion: 1;
  resolution: Resolution;
  controls: ControlsPreset;
  objectTypes: ObjectType[];
  scenes: Scene[];
  sounds: SoundDef[];
  globals: VarDef[];
  messages: string[];
  startSceneId: string;
  updatedAt: number;
}

export function parseResolution(res: Resolution): { width: number; height: number } {
  switch (res) {
    case '160x120':
      return { width: 160, height: 120 };
    case '320x240':
      return { width: 320, height: 240 };
    case '640x480':
      return { width: 640, height: 480 };
  }
}

export function uid(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function createBlankPixels(size: SpriteSize): string {
  return encodePixels(new Uint8Array(size * size));
}

export function createSimpleSquarePixels(size: SpriteSize, colorIndex: number): string {
  const arr = new Uint8Array(size * size);
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      arr[y * size + x] = colorIndex;
    }
  }
  return encodePixels(arr);
}

export function createEmptyProject(
  name = 'Mi Juego',
  resolution: Resolution = '320x240',
  controls: ControlsPreset = { kind: 'dpad' },
): Project {
  const sceneId = uid('esc');
  const heroId = uid('obj');
  return {
    id: uid('proj'),
    name,
    formatVersion: 1,
    resolution,
    controls,
    objectTypes: [
      {
        id: heroId,
        name: 'Personaje',
        size: 16,
        pixels: createSimpleSquarePixels(16, 18),
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: null,
        locals: [],
        functions: [],
      },
    ],
    scenes: [
      {
        id: sceneId,
        name: 'Escena 1',
        bgColor: 26,
        background: null,
        instances: [
          {
            id: uid('inst'),
            typeId: heroId,
            x: 152,
            y: 112,
            layer: 0,
          },
        ],
      },
    ],
    sounds: [],
    globals: [],
    messages: ['inicio', 'ganar', 'perder'],
    startSceneId: sceneId,
    updatedAt: Date.now(),
  };
}

/**
 * Normaliza y migra un objeto deserializado al formato Project v1.
 */
export function migrateProject(raw: unknown): Project {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<Project>;
  const resolution: Resolution =
    obj.resolution === '160x120' || obj.resolution === '320x240' || obj.resolution === '640x480'
      ? obj.resolution
      : '320x240';

  const controls: ControlsPreset =
    obj.controls && typeof obj.controls === 'object' && 'kind' in obj.controls
      ? (obj.controls as ControlsPreset)
      : { kind: 'dpad' };

  const objectTypes: ObjectType[] = Array.isArray(obj.objectTypes)
    ? obj.objectTypes.map((t) => {
        const size: SpriteSize = t.size === 16 || t.size === 32 || t.size === 64 ? t.size : 16;
        return {
          id: String(t.id ?? uid('obj')),
          name: String(t.name ?? 'Objeto'),
          size,
          pixels:
            typeof t.pixels === 'string'
              ? encodePixels(decodePixels(t.pixels, size))
              : createBlankPixels(size),
          solid: Boolean(t.solid),
          defaultBehavior:
            t.defaultBehavior && typeof t.defaultBehavior === 'object'
              ? t.defaultBehavior
              : { kind: 'none' },
          blocks: t.blocks && typeof t.blocks === 'object' ? t.blocks : null,
          locals: Array.isArray(t.locals) ? t.locals : [],
          functions: Array.isArray(t.functions) ? t.functions : [],
        };
      })
    : [];

  const scenes: Scene[] = Array.isArray(obj.scenes) && obj.scenes.length > 0
    ? obj.scenes.map((s) => ({
        id: String(s.id ?? uid('esc')),
        name: String(s.name ?? 'Escena'),
        bgColor: typeof s.bgColor === 'number' ? s.bgColor : 26,
        background: s.background && typeof s.background === 'object' ? s.background : null,
        instances: Array.isArray(s.instances)
          ? s.instances.map((i) => ({
              id: String(i.id ?? uid('inst')),
              typeId: String(i.typeId),
              x: Number(i.x) || 0,
              y: Number(i.y) || 0,
              layer: Number(i.layer) || 0,
            }))
          : [],
      }))
    : [
        {
          id: uid('esc'),
          name: 'Escena 1',
          bgColor: 26,
          background: null,
          instances: [],
        },
      ];

  const startSceneId = scenes.some((s) => s.id === obj.startSceneId)
    ? (obj.startSceneId as string)
    : scenes[0].id;

  return {
    id: String(obj.id ?? uid('proj')),
    name: String(obj.name ?? 'Mi Juego'),
    formatVersion: 1,
    resolution,
    controls,
    objectTypes,
    scenes,
    sounds: Array.isArray(obj.sounds) ? obj.sounds : [],
    globals: Array.isArray(obj.globals) ? obj.globals : [],
    messages:
      Array.isArray(obj.messages) && obj.messages.length > 0
        ? obj.messages
        : ['inicio', 'ganar', 'perder'],
    startSceneId,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : Date.now(),
  };
}

/**
 * Clona un proyecto generando un nuevo ID y mapeando nuevas claves para blobs de fondo.
 */
export function cloneProject(
  source: Project,
  newName: string,
): { project: Project; blobCopies: Array<{ from: string; to: string }> } {
  const copy = migrateProject(structuredClone(source));
  copy.id = uid('proj');
  copy.name = newName;
  copy.updatedAt = Date.now();

  const blobCopies: Array<{ from: string; to: string }> = [];
  for (const scene of copy.scenes) {
    if (scene.background?.blobKey) {
      const nextKey = uid('bg');
      blobCopies.push({ from: scene.background.blobKey, to: nextKey });
      scene.background = { ...scene.background, blobKey: nextKey };
    }
  }
  return { project: copy, blobCopies };
}
