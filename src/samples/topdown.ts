import { getSfxrPreset } from '../audio/sfxr';
import { uid, type Project, type SceneInstance } from '../model/types';
import { asciiSprite16 } from './spriteHelper';

export function createSampleTopDownProject(): Project {
  const projId = uid('proj');
  const room1Id = uid('esc');
  const room2Id = uid('esc');

  const heroId = uid('obj');
  const wallId = uid('obj');
  const keyId = uid('obj');
  const doorId = uid('obj');
  const enemyId = uid('obj');
  const gemId = uid('obj');
  const stairsId = uid('obj');
  const chestId = uid('obj');

  const pointsId = uid('var');
  const keyVarId = uid('var');

  const sndGemId = uid('snd');
  const sndOpenId = uid('snd');
  const sndHitId = uid('snd');
  const sndWinId = uid('snd');

  const heroPixels = asciiSprite16(
    [
      '....GGGGGGGG....',
      '...GGGGGGGGGG...',
      '...GGPPPPPPGG...',
      '...PPKPPPPKPP...',
      '...PPPPPPPPPP...',
      '....PPPPPPPP....',
      '...GGGGGGGGGG...',
      '..GGYYGGGGYYGG..',
      '..PPGGGGGGGGPP..',
      '....GGGGGGGG....',
      '....BBBBBBBB....',
      '....BBB..BBB....',
      '....BBB..BBB....',
      '...KKKK..KKKK...',
      '...KKKK..KKKK...',
      '................',
    ],
    { '.': 0, G: 13, P: 31, K: 26, Y: 12, B: 6 },
  );

  const wallPixels = asciiSprite16(
    [
      'LLLLLLLLLLLLLLLL',
      'LMMMMMMMLMMMMMML',
      'LMMMMMMMLMMMMMML',
      'LDDDDDDDLDDDDDDL',
      'DDDDDDDDDDDDDDDD',
      'LLLLLLLLLLLLLLLL',
      'LMMMLMMMMMMMLMML',
      'LMMMLMMMMMMMLMML',
      'LDDDLDDDDDDDLDDL',
      'DDDDDDDDDDDDDDDD',
      'LLLLLLLLLLLLLLLL',
      'LMMMMMMMLMMMMMML',
      'LMMMMMMMLMMMMMML',
      'LDDDDDDDLDDDDDDL',
      'DDDDDDDDDDDDDDDD',
      'DDDDDDDDDDDDDDDD',
    ],
    { '.': 0, L: 22, M: 23, D: 24 },
  );

  const keyPixels = asciiSprite16(
    [
      '................',
      '....YYYYYY......',
      '...YYOOOOYY.....',
      '...YYO..OYY.....',
      '...YYOOOOYY.....',
      '....YYYYYY......',
      '......YY........',
      '......YY........',
      '......YYYYY.....',
      '......YY........',
      '......YYYY......',
      '......YY........',
      '......YY........',
      '................',
      '................',
      '................',
    ],
    { '.': 0, Y: 12, O: 11 },
  );

  const doorPixels = asciiSprite16(
    [
      'KKKKKKKKKKKKKKKK',
      'KBBBBBBBBBBBBBBK',
      'KBDDDDDDDDDDDDBK',
      'KBDBBBBBBBBBBDKB',
      'KBDBBYYYYYYBBDKB',
      'KBDBBYKKKKYBBDKB',
      'KBDBBYKKKKYBBDKB',
      'KBDBBYYKKYYBBDKB',
      'KBDBBBYKKYBBBDKB',
      'KBDBBBYYYYBBBDKB',
      'KBDBBBBBBBBBBDKB',
      'KBDDDDDDDDDDDDBK',
      'KBBBBBBBBBBBBBBK',
      'KDDDDDDDDDDDDDDK',
      'KKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKK',
    ],
    { '.': 0, K: 26, B: 5, D: 6, Y: 12 },
  );

  const enemyPixels = asciiSprite16(
    [
      '................',
      '....RRRRRRRR....',
      '..RRRRRRRRRRRR..',
      '.RRRRRRRRRRRRRR.',
      '.RRRWWWRRWWWRRR.',
      '.RRRWKWRRWKWRRR.',
      '.RRRWWWRRWWWRRR.',
      '.RRRRRRRRRRRRRR.',
      '.RRRRKKKKKKRRRR.',
      '.RRRKWWKKWWKRRR.',
      '..RRRRRRRRRRRR..',
      '..RRR..RR..RRR..',
      '..RR...RR...RR..',
      '................',
      '................',
      '................',
    ],
    { '.': 0, R: 9, W: 20, K: 26 },
  );

  const gemPixels = asciiSprite16(
    [
      '................',
      '......CCCC......',
      '....CCWWWWCC....',
      '...CCWWBBWWCC...',
      '..CCWWBBBBWWCC..',
      '..CCBBBBBBBBCC..',
      '..CCBBBBBBBBCC..',
      '...CCBBBBBBCC...',
      '....CCBBBBCC....',
      '.....CCBBCC.....',
      '......CCCC......',
      '.......CC.......',
      '................',
      '................',
      '................',
      '................',
    ],
    { '.': 0, C: 19, W: 20, B: 18 },
  );

  const stairsPixels = asciiSprite16(
    [
      'KKKKKKKKKKKKKKKK',
      'KLLLLLLLLLLLLLLK',
      'KLLLLLLLLLLLLLLK',
      'KMMMMMMMMMMMMMMK',
      'KMMMMMMMMMMMMMMK',
      'KDDDDDDDDDDDDDDK',
      'KDDDDDDDDDDDDDDK',
      'KBBBBBBBBBBBBBBK',
      'KBBBBBBBBBBBBBBK',
      'KKKKKKKKKKKKKKKK',
      'KCCCCCCCCCCCCCCK',
      'KCCCCCCCCCCCCCCK',
      'KKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKK',
    ],
    { '.': 0, K: 26, L: 21, M: 22, D: 23, B: 24, C: 25 },
  );

  const chestPixels = asciiSprite16(
    [
      '................',
      '..YYYYYYYYYYYY..',
      '.YBBBBBBBBBBBBY.',
      '.YBBBBYYYYBBBBY.',
      '.YBBBYYYYYYBBBY.',
      '.YYYYYYYYYYYYYY.',
      '.YDDDDYYYYDDDDY.',
      '.YDDDDYKKYDDDDY.',
      '.YDDDDYYYYDDDDY.',
      '.YDDDDDDDDDDDDY.',
      '.YBBBBBBBBBBBBY.',
      '.YYYYYYYYYYYYYY.',
      '................',
      '................',
      '................',
      '................',
    ],
    { '.': 0, Y: 12, B: 2, D: 5, K: 26 },
  );

  const heroBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_start',
          id: 'td_h_start',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_var_set',
              id: 'td_h_pts',
              fields: { VAR: `g:${pointsId}` },
              inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
              next: {
                block: {
                  type: 'lj_var_set',
                  id: 'td_h_key',
                  fields: { VAR: `g:${keyVarId}` },
                  inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
                },
              },
            },
          },
        },
      ],
    },
  };

  const keyBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'td_k_col',
          x: 24,
          y: 24,
          fields: { TYPE: heroId },
          next: {
            block: {
              type: 'lj_var_set',
              id: 'td_k_set',
              fields: { VAR: `g:${keyVarId}` },
              inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
              next: {
                block: {
                  type: 'lj_sound_play',
                  id: 'td_k_snd',
                  fields: { SOUND: sndOpenId },
                  next: {
                    block: { type: 'lj_obj_destroy', id: 'td_k_del' },
                  },
                },
              },
            },
          },
        },
      ],
    },
  };

  // Puerta sólida: como un sólido no se superpone, chequea distancia al Héroe < 22
  const doorBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_tick',
          id: 'td_d_tick',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_if',
              id: 'td_d_near',
              inputs: {
                COND: {
                  block: {
                    type: 'lj_op_cmp',
                    id: 'td_d_cmp',
                    fields: { OP: 'LT' },
                    inputs: {
                      A: { block: { type: 'lj_sense_dist', id: 'td_d_dist', fields: { TYPE: heroId } } },
                      B: { shadow: { type: 'math_number', fields: { NUM: 22 } } },
                    },
                  },
                },
                DO: {
                  block: {
                    type: 'lj_if_else',
                    id: 'td_d_has',
                    inputs: {
                      COND: {
                        block: {
                          type: 'lj_op_cmp',
                          id: 'td_d_kcmp',
                          fields: { OP: 'EQ' },
                          inputs: {
                            A: { block: { type: 'lj_var_get', id: 'td_d_kget', fields: { VAR: `g:${keyVarId}` } } },
                            B: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
                          },
                        },
                      },
                      DO: {
                        block: {
                          type: 'lj_sound_play',
                          id: 'td_d_snd',
                          fields: { SOUND: sndOpenId },
                          next: {
                            block: { type: 'lj_obj_destroy', id: 'td_d_del' },
                          },
                        },
                      },
                      ELSE: {
                        block: {
                          type: 'lj_looks_say',
                          id: 'td_d_say',
                          inputs: {
                            TEXT: { shadow: { type: 'text', fields: { TEXT: '¡Buscá la llave!' } } },
                            SEC: { shadow: { type: 'math_number', fields: { NUM: 0.8 } } },
                          },
                        },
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

  const enemyBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_tick',
          id: 'td_e_tick',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_step_towards',
              id: 'td_e_step',
              fields: { TYPE: heroId },
              inputs: { STEPS: { shadow: { type: 'math_number', fields: { NUM: 0.7 } } } },
            },
          },
        },
        {
          type: 'lj_event_collide',
          id: 'td_e_col',
          x: 24,
          y: 140,
          fields: { TYPE: heroId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 'td_e_snd',
              fields: { SOUND: sndHitId },
              next: {
                block: { type: 'lj_restart_scene', id: 'td_e_rst' },
              },
            },
          },
        },
      ],
    },
  };

  const gemBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'td_g_col',
          x: 24,
          y: 24,
          fields: { TYPE: heroId },
          next: {
            block: {
              type: 'lj_var_change',
              id: 'td_g_pts',
              fields: { VAR: `g:${pointsId}` },
              inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
              next: {
                block: {
                  type: 'lj_sound_play',
                  id: 'td_g_snd',
                  fields: { SOUND: sndGemId },
                  next: {
                    block: { type: 'lj_obj_destroy', id: 'td_g_del' },
                  },
                },
              },
            },
          },
        },
      ],
    },
  };

  const stairsBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'td_s_col',
          x: 24,
          y: 24,
          fields: { TYPE: heroId },
          next: {
            block: {
              type: 'lj_var_set',
              id: 'td_s_k',
              fields: { VAR: `g:${keyVarId}` },
              inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
              next: {
                block: {
                  type: 'lj_goto_scene',
                  id: 'td_s_go',
                  fields: { SCENE: room2Id },
                },
              },
            },
          },
        },
      ],
    },
  };

  const chestBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'td_c_col',
          x: 24,
          y: 24,
          fields: { TYPE: heroId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 'td_c_snd',
              fields: { SOUND: sndWinId },
              next: {
                block: {
                  type: 'lj_looks_say',
                  id: 'td_c_say',
                  inputs: {
                    TEXT: { shadow: { type: 'text', fields: { TEXT: '¡Tesoro encontrado!' } } },
                    SEC: { shadow: { type: 'math_number', fields: { NUM: 5 } } },
                  },
                },
              },
            },
          },
        },
      ],
    },
  };

  const wallBorder = (): SceneInstance[] => {
    const out: SceneInstance[] = [];
    for (let c = 0; c < 20; c++) {
      out.push({ id: uid('inst'), typeId: wallId, x: c * 16, y: 0, layer: 0 });
      out.push({ id: uid('inst'), typeId: wallId, x: c * 16, y: 224, layer: 0 });
    }
    for (let r = 1; r < 14; r++) {
      out.push({ id: uid('inst'), typeId: wallId, x: 0, y: r * 16, layer: 0 });
      out.push({ id: uid('inst'), typeId: wallId, x: 304, y: r * 16, layer: 0 });
    }
    return out;
  };

  const room1Walls: SceneInstance[] = [
    ...wallBorder(),
    // Muro vertical separando zona de salida a la derecha
    ...Array.from({ length: 10 }, (_, i) => ({
      id: uid('inst'),
      typeId: wallId,
      x: 224,
      y: (i + 1) * 16,
      layer: 0,
    })),
    // Muro inferior de la sala de salida (hueco en y=192 para la puerta)
    { id: uid('inst'), typeId: wallId, x: 224, y: 208, layer: 0 },
    // Bloques centrales de cobertura
    { id: uid('inst'), typeId: wallId, x: 96, y: 80, layer: 0 },
    { id: uid('inst'), typeId: wallId, x: 112, y: 80, layer: 0 },
    { id: uid('inst'), typeId: wallId, x: 96, y: 144, layer: 0 },
    { id: uid('inst'), typeId: wallId, x: 112, y: 144, layer: 0 },
  ];

  const room2Walls: SceneInstance[] = [
    ...wallBorder(),
    { id: uid('inst'), typeId: wallId, x: 112, y: 64, layer: 0 },
    { id: uid('inst'), typeId: wallId, x: 112, y: 80, layer: 0 },
    { id: uid('inst'), typeId: wallId, x: 192, y: 144, layer: 0 },
    { id: uid('inst'), typeId: wallId, x: 192, y: 160, layer: 0 },
  ];

  return {
    id: projId,
    name: 'Calabozo Top-Down',
    formatVersion: 1,
    resolution: '320x240',
    controls: { kind: 'dpad' },
    globals: [
      { id: pointsId, name: 'Puntos', kind: 'var', scope: 'global', initialValue: 0, monitor: true },
      { id: keyVarId, name: 'Llave', kind: 'var', scope: 'global', initialValue: 0, monitor: true },
    ],
    messages: ['inicio', 'ganar', 'perder'],
    sounds: [
      { id: sndGemId, name: 'Gema', params: getSfxrPreset('moneda'), loop: false },
      { id: sndOpenId, name: 'Abrir', params: getSfxrPreset('powerup'), loop: false },
      { id: sndHitId, name: 'Golpe', params: getSfxrPreset('golpe'), loop: false },
      { id: sndWinId, name: 'Victoria', params: getSfxrPreset('powerup'), loop: false },
    ],
    objectTypes: [
      {
        id: heroId,
        name: 'Héroe',
        size: 16,
        pixels: heroPixels,
        solid: false,
        defaultBehavior: { kind: 'fourDir', speed: 90, useControls: true },
        blocks: heroBlocks,
        locals: [],
        functions: [],
      },
      {
        id: wallId,
        name: 'Muro',
        size: 16,
        pixels: wallPixels,
        solid: true,
        defaultBehavior: { kind: 'none' },
        blocks: null,
        locals: [],
        functions: [],
      },
      {
        id: keyId,
        name: 'Llave',
        size: 16,
        pixels: keyPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: keyBlocks,
        locals: [],
        functions: [],
      },
      {
        id: doorId,
        name: 'Puerta',
        size: 16,
        pixels: doorPixels,
        solid: true,
        defaultBehavior: { kind: 'none' },
        blocks: doorBlocks,
        locals: [],
        functions: [],
      },
      {
        id: enemyId,
        name: 'Enemigo',
        size: 16,
        pixels: enemyPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: enemyBlocks,
        locals: [],
        functions: [],
      },
      {
        id: gemId,
        name: 'Gema',
        size: 16,
        pixels: gemPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: gemBlocks,
        locals: [],
        functions: [],
      },
      {
        id: stairsId,
        name: 'Escalera',
        size: 16,
        pixels: stairsPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: stairsBlocks,
        locals: [],
        functions: [],
      },
      {
        id: chestId,
        name: 'Cofre',
        size: 16,
        pixels: chestPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: chestBlocks,
        locals: [],
        functions: [],
      },
    ],
    scenes: [
      {
        id: room1Id,
        name: 'Sala 1',
        bgColor: 7,
        background: null,
        instances: [
          ...room1Walls,
          { id: uid('inst'), typeId: heroId, x: 32, y: 192, layer: 2 },
          { id: uid('inst'), typeId: keyId, x: 32, y: 32, layer: 1 },
          { id: uid('inst'), typeId: doorId, x: 224, y: 192, layer: 1 },
          { id: uid('inst'), typeId: enemyId, x: 160, y: 48, layer: 2 },
          { id: uid('inst'), typeId: gemId, x: 48, y: 112, layer: 1 },
          { id: uid('inst'), typeId: gemId, x: 160, y: 112, layer: 1 },
          { id: uid('inst'), typeId: gemId, x: 176, y: 192, layer: 1 },
          { id: uid('inst'), typeId: stairsId, x: 272, y: 48, layer: 1 },
        ],
      },
      {
        id: room2Id,
        name: 'Sala 2',
        bgColor: 16,
        background: null,
        instances: [
          ...room2Walls,
          { id: uid('inst'), typeId: heroId, x: 32, y: 112, layer: 2 },
          { id: uid('inst'), typeId: enemyId, x: 192, y: 48, layer: 2 },
          { id: uid('inst'), typeId: enemyId, x: 240, y: 192, layer: 2 },
          { id: uid('inst'), typeId: gemId, x: 96, y: 48, layer: 1 },
          { id: uid('inst'), typeId: gemId, x: 160, y: 192, layer: 1 },
          { id: uid('inst'), typeId: chestId, x: 272, y: 112, layer: 1 },
        ],
      },
    ],
    startSceneId: room1Id,
    updatedAt: Date.now(),
  };
}
