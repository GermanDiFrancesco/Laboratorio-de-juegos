import { getSfxrPreset } from '../audio/sfxr';
import { uid, type Project, type SceneInstance } from '../model/types';
import { asciiSprite16 } from './spriteHelper';

export function createSampleMazeProject(): Project {
  const projId = uid('proj');
  const sceneId = uid('esc');

  const chompId = uid('obj');
  const wallId = uid('obj');
  const dotId = uid('obj');
  const ghostId = uid('obj');

  const pointsId = uid('var');
  const sndDotId = uid('snd');
  const sndHitId = uid('snd');
  const sndWinId = uid('snd');

  const chompPixels = asciiSprite16(
    [
      '....YYYYYYYY....',
      '..YYYYYYYYYYYY..',
      '.YYYYYYYYKYYYYY.',
      '.YYYYYYYYYYYYYY.',
      'YYYYYYYYYYYY....',
      'YYYYYYYYYY......',
      'YYYYYYYY........',
      'YYYYYYYY........',
      'YYYYYYYYYY......',
      'YYYYYYYYYYYY....',
      '.YYYYYYYYYYYYYY.',
      '.YYYYYYYYYYYYYY.',
      '..YYYYYYYYYYYY..',
      '....YYYYYYYY....',
      '................',
      '................',
    ],
    { '.': 0, Y: 12, K: 26 },
  );

  const wallPixels = asciiSprite16(
    [
      'BBBBBBBBBBBBBBBB',
      'BDDDDDDDDDDDDDDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDCCCCCCCCCCCCDB',
      'BDDDDDDDDDDDDDDB',
      'BBBBBBBBBBBBBBBB',
    ],
    { '.': 0, B: 18, D: 17, C: 25 },
  );

  const dotPixels = asciiSprite16(
    [
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '......YYYY......',
      '.....YYWWYY.....',
      '.....YYWWYY.....',
      '......YYYY......',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { '.': 0, Y: 11, W: 20 },
  );

  const ghostPixels = asciiSprite16(
    [
      '................',
      '....PPPPPPPP....',
      '..PPPPPPPPPPPP..',
      '.PPPPPPPPPPPPPP.',
      '.PPWWWRPPWWWRPP.',
      '.PPWBBWPPWBBWPP.',
      '.PPWWWRPPWWWRPP.',
      '.PPPPPPPPPPPPPP.',
      '.PPPPPPPPPPPPPP.',
      '.PPPPPPPPPPPPPP.',
      '.PPPPPPPPPPPPPP.',
      '.PPPPPPPPPPPPPP.',
      '.PP.PPP..PPP.PP.',
      '.P...PP..PP...P.',
      '................',
      '................',
    ],
    { '.': 0, P: 29, W: 20, R: 21, B: 17 },
  );

  const chompBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_start',
          id: 'mz_start',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_var_set',
              id: 'mz_pts0',
              fields: { VAR: `g:${pointsId}` },
              inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
            },
          },
        },
      ],
    },
  };

  const dotBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'mz_d_col',
          x: 24,
          y: 24,
          fields: { TYPE: chompId },
          next: {
            block: {
              type: 'lj_var_change',
              id: 'mz_d_pts',
              fields: { VAR: `g:${pointsId}` },
              inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
              next: {
                block: {
                  type: 'lj_sound_play',
                  id: 'mz_d_snd',
                  fields: { SOUND: sndDotId },
                  next: {
                    block: {
                      type: 'lj_if',
                      id: 'mz_d_last',
                      inputs: {
                        COND: {
                          block: {
                            type: 'lj_op_cmp',
                            id: 'mz_d_cmp',
                            fields: { OP: 'EQ' },
                            inputs: {
                              A: { block: { type: 'lj_obj_count', id: 'mz_d_cnt', fields: { TYPE: dotId } } },
                              B: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
                            },
                          },
                        },
                        DO: {
                          block: {
                            type: 'lj_sound_play',
                            id: 'mz_d_win',
                            fields: { SOUND: sndWinId },
                            next: {
                              block: {
                                type: 'lj_looks_say',
                                id: 'mz_d_say',
                                inputs: {
                                  TEXT: { shadow: { type: 'text', fields: { TEXT: '¡Ganaste!' } } },
                                  SEC: { shadow: { type: 'math_number', fields: { NUM: 4 } } },
                                },
                              },
                            },
                          },
                        },
                      },
                      next: {
                        block: { type: 'lj_obj_destroy', id: 'mz_d_del' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      ],
    },
  };

  const ghostBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_tick',
          id: 'mz_g_tick',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_step_towards',
              id: 'mz_g_step',
              fields: { TYPE: chompId },
              inputs: { STEPS: { shadow: { type: 'math_number', fields: { NUM: 0.7 } } } },
            },
          },
        },
        {
          type: 'lj_event_collide',
          id: 'mz_g_col',
          x: 24,
          y: 140,
          fields: { TYPE: chompId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 'mz_g_snd',
              fields: { SOUND: sndHitId },
              next: {
                block: { type: 'lj_restart_scene', id: 'mz_g_rst' },
              },
            },
          },
        },
      ],
    },
  };

  // Laberinto simétrico con pasillos de 32px
  const instances: SceneInstance[] = [];
  const wallSet = new Set<string>();
  const addWall = (c: number, r: number) => {
    wallSet.add(`${c}:${r}`);
    instances.push({ id: uid('inst'), typeId: wallId, x: c * 16, y: r * 16, layer: 0 });
  };

  for (let c = 0; c < 20; c++) {
    addWall(c, 0);
    addWall(c, 14);
  }
  for (let r = 1; r < 14; r++) {
    addWall(0, r);
    addWall(19, r);
  }
  const innerBlocks: Array<[number, number]> = [
    [3, 3], [4, 3], [5, 3], [3, 4],
    [14, 3], [15, 3], [16, 3], [16, 4],
    [3, 11], [4, 11], [5, 11], [3, 10],
    [14, 11], [15, 11], [16, 11], [16, 10],
    [8, 4], [9, 4], [10, 4], [11, 4],
    [8, 10], [9, 10], [10, 10], [11, 10],
    [6, 7], [13, 7],
  ];
  for (const [c, r] of innerBlocks) addWall(c, r);

  // Pastillas en pasillos espaciados
  for (let r = 2; r <= 12; r += 2) {
    for (let c = 2; c <= 17; c += 2) {
      if (wallSet.has(`${c}:${r}`)) continue;
      if (c === 2 && r === 12) continue;
      if ((c === 16 && r === 2) || (c === 16 && r === 12)) continue;
      instances.push({ id: uid('inst'), typeId: dotId, x: c * 16, y: r * 16, layer: 1 });
    }
  }

  instances.push(
    { id: uid('inst'), typeId: chompId, x: 32, y: 192, layer: 2 },
    { id: uid('inst'), typeId: ghostId, x: 256, y: 32, layer: 2 },
    { id: uid('inst'), typeId: ghostId, x: 256, y: 192, layer: 2 },
  );

  return {
    id: projId,
    name: 'Laberinto Pac-Man',
    formatVersion: 1,
    resolution: '320x240',
    controls: { kind: 'dpad' },
    globals: [
      { id: pointsId, name: 'Puntos', kind: 'var', scope: 'global', initialValue: 0, monitor: true },
    ],
    messages: ['inicio', 'ganar', 'perder'],
    sounds: [
      { id: sndDotId, name: 'Pastilla', params: getSfxrPreset('moneda'), loop: false },
      { id: sndHitId, name: 'Golpe', params: getSfxrPreset('golpe'), loop: false },
      { id: sndWinId, name: 'Victoria', params: getSfxrPreset('powerup'), loop: false },
    ],
    objectTypes: [
      {
        id: chompId,
        name: 'Comelón',
        size: 16,
        pixels: chompPixels,
        solid: false,
        defaultBehavior: { kind: 'fourDir', speed: 95, useControls: true },
        blocks: chompBlocks,
        locals: [],
        functions: [],
      },
      {
        id: wallId,
        name: 'Pared',
        size: 16,
        pixels: wallPixels,
        solid: true,
        defaultBehavior: { kind: 'none' },
        blocks: null,
        locals: [],
        functions: [],
      },
      {
        id: dotId,
        name: 'Pastilla',
        size: 16,
        pixels: dotPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: dotBlocks,
        locals: [],
        functions: [],
      },
      {
        id: ghostId,
        name: 'Fantasma',
        size: 16,
        pixels: ghostPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: ghostBlocks,
        locals: [],
        functions: [],
      },
    ],
    scenes: [
      {
        id: sceneId,
        name: 'Laberinto',
        bgColor: 26,
        background: null,
        instances,
      },
    ],
    startSceneId: sceneId,
    updatedAt: Date.now(),
  };
}
