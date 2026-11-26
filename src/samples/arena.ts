import { getSfxrPreset } from '../audio/sfxr';
import { uid, type Project } from '../model/types';
import { asciiSprite16 } from './spriteHelper';

export function createSampleArenaProject(): Project {
  const projId = uid('proj');
  const sceneId = uid('esc');

  const heroId = uid('obj');
  const bulletId = uid('obj');
  const enemyId = uid('obj');
  const spawnerId = uid('obj');

  const pointsId = uid('var');
  const dirXId = uid('var');
  const dirYId = uid('var');

  const sndShotId = uid('snd');
  const sndBoomId = uid('snd');
  const sndHitId = uid('snd');

  const heroPixels = asciiSprite16(
    [
      '......CCCC......',
      '.....CCCCCC.....',
      '....CCWWWWCC....',
      '...CCBBBBBBCC...',
      '..CCBBBBBBBBCC..',
      '..CCBBWWWWBBCC..',
      '.CCCBBWWWWBBCCC.',
      '.CCBBBBBBBBBBCC.',
      '.CCBBCCCCCCBBCC.',
      '..CCCCCCCCCCCC..',
      '..CC..CCCC..CC..',
      '......CCCC......',
      '.....OO..OO.....',
      '.....YY..YY.....',
      '................',
      '................',
    ],
    { '.': 0, C: 19, W: 20, B: 18, O: 10, Y: 12 },
  );

  const bulletPixels = asciiSprite16(
    [
      '................',
      '................',
      '................',
      '................',
      '................',
      '......YYYY......',
      '.....YYWWYY.....',
      '.....YWWWWY.....',
      '.....YWWWWY.....',
      '.....YYWWYY.....',
      '......YYYY......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { '.': 0, Y: 12, W: 20 },
  );

  const enemyPixels = asciiSprite16(
    [
      '................',
      '..MM........MM..',
      '...MM..MM..MM...',
      '...MMMMMMMMMM...',
      '..MMRRRRRRRRMM..',
      '.MMRRWWWRRWWWRM.',
      '.MMRRWKWRRWKWRM.',
      '.MMRRRRRRRRRRRM.',
      '..MMRRRRRRRRMM..',
      '...MMKKKKKKMM...',
      '..MM.MMMMMM.MM..',
      '.MM...MMMM...MM.',
      '................',
      '................',
      '................',
      '................',
    ],
    { '.': 0, M: 29, R: 9, W: 20, K: 26 },
  );

  const spawnerPixels = asciiSprite16(
    [
      '....CCCCCCCC....',
      '..CC........CC..',
      '.C...CCCCCC...C.',
      '.C..C......C..C.',
      'C..C...CC...C..C',
      'C..C..CCCC..C..C',
      'C..C...CC...C..C',
      '.C..C......C..C.',
      '.C...CCCCCC...C.',
      '..CC........CC..',
      '....CCCCCCCC....',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    { '.': 0, C: 28 },
  );

  const heroBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_start',
          id: 'ar_h_start',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_var_set',
              id: 'ar_h_p0',
              fields: { VAR: `g:${pointsId}` },
              inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
              next: {
                block: {
                  type: 'lj_var_set',
                  id: 'ar_h_dx0',
                  fields: { VAR: `g:${dirXId}` },
                  inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
                  next: {
                    block: {
                      type: 'lj_var_set',
                      id: 'ar_h_dy0',
                      fields: { VAR: `g:${dirYId}` },
                      inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
                    },
                  },
                },
              },
            },
          },
        },
        {
          type: 'lj_event_tick',
          id: 'ar_h_tick',
          x: 24,
          y: 190,
          next: {
            block: {
              type: 'lj_bounce_edges',
              id: 'ar_h_edge',
              next: {
                block: {
                  type: 'lj_if',
                  id: 'ar_if_r',
                  inputs: {
                    COND: { block: { type: 'lj_sense_button', id: 'ar_br', fields: { BTN: 'right' } } },
                    DO: {
                      block: {
                        type: 'lj_var_set',
                        id: 'ar_dx_r',
                        fields: { VAR: `g:${dirXId}` },
                        inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
                        next: {
                          block: {
                            type: 'lj_var_set',
                            id: 'ar_dy_r',
                            fields: { VAR: `g:${dirYId}` },
                            inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
                          },
                        },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'lj_if',
                      id: 'ar_if_l',
                      inputs: {
                        COND: { block: { type: 'lj_sense_button', id: 'ar_bl', fields: { BTN: 'left' } } },
                        DO: {
                          block: {
                            type: 'lj_var_set',
                            id: 'ar_dx_l',
                            fields: { VAR: `g:${dirXId}` },
                            inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: -1 } } } },
                            next: {
                              block: {
                                type: 'lj_var_set',
                                id: 'ar_dy_l',
                                fields: { VAR: `g:${dirYId}` },
                                inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
                              },
                            },
                          },
                        },
                      },
                      next: {
                        block: {
                          type: 'lj_if',
                          id: 'ar_if_u',
                          inputs: {
                            COND: { block: { type: 'lj_sense_button', id: 'ar_bu', fields: { BTN: 'up' } } },
                            DO: {
                              block: {
                                type: 'lj_var_set',
                                id: 'ar_dx_u',
                                fields: { VAR: `g:${dirXId}` },
                                inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
                                next: {
                                  block: {
                                    type: 'lj_var_set',
                                    id: 'ar_dy_u',
                                    fields: { VAR: `g:${dirYId}` },
                                    inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: -1 } } } },
                                  },
                                },
                              },
                            },
                          },
                          next: {
                            block: {
                              type: 'lj_if',
                              id: 'ar_if_d',
                              inputs: {
                                COND: { block: { type: 'lj_sense_button', id: 'ar_bd', fields: { BTN: 'down' } } },
                                DO: {
                                  block: {
                                    type: 'lj_var_set',
                                    id: 'ar_dx_d',
                                    fields: { VAR: `g:${dirXId}` },
                                    inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
                                    next: {
                                      block: {
                                        type: 'lj_var_set',
                                        id: 'ar_dy_d',
                                        fields: { VAR: `g:${dirYId}` },
                                        inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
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
                  },
                },
              },
            },
          },
        },
        {
          type: 'lj_event_button',
          id: 'ar_h_shoot',
          x: 340,
          y: 24,
          fields: { BTN: 'a' },
          next: {
            block: {
              type: 'lj_obj_spawn',
              id: 'ar_spawn_b',
              fields: { TYPE: bulletId },
              inputs: {
                X: { block: { type: 'lj_pos_x', id: 'ar_bx' } },
                Y: { block: { type: 'lj_pos_y', id: 'ar_by' } },
              },
              next: {
                block: {
                  type: 'lj_sound_play',
                  id: 'ar_snd_shot',
                  fields: { SOUND: sndShotId },
                },
              },
            },
          },
        },
      ],
    },
  };

  const bulletBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_start',
          id: 'ar_b_start',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_set_vel',
              id: 'ar_b_vel',
              inputs: {
                VX: {
                  block: {
                    type: 'lj_op_math',
                    id: 'ar_b_mulx',
                    fields: { OP: 'MUL' },
                    inputs: {
                      A: { block: { type: 'lj_var_get', id: 'ar_b_dx', fields: { VAR: `g:${dirXId}` } } },
                      B: { shadow: { type: 'math_number', fields: { NUM: 220 } } },
                    },
                  },
                },
                VY: {
                  block: {
                    type: 'lj_op_math',
                    id: 'ar_b_muly',
                    fields: { OP: 'MUL' },
                    inputs: {
                      A: { block: { type: 'lj_var_get', id: 'ar_b_dy', fields: { VAR: `g:${dirYId}` } } },
                      B: { shadow: { type: 'math_number', fields: { NUM: 220 } } },
                    },
                  },
                },
              },
            },
          },
        },
        {
          type: 'lj_event_tick',
          id: 'ar_b_tick',
          x: 24,
          y: 140,
          next: {
            block: {
              type: 'lj_if',
              id: 'ar_b_edge',
              inputs: {
                COND: { block: { type: 'lj_sense_touching', id: 'ar_b_tch', fields: { TYPE: '__edge__' } } },
                DO: { block: { type: 'lj_obj_destroy', id: 'ar_b_del' } },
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
          id: 'ar_e_tick',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_step_towards',
              id: 'ar_e_step',
              fields: { TYPE: heroId },
              inputs: { STEPS: { shadow: { type: 'math_number', fields: { NUM: 0.8 } } } },
            },
          },
        },
        {
          type: 'lj_event_collide',
          id: 'ar_e_hit_b',
          x: 24,
          y: 130,
          fields: { TYPE: bulletId },
          next: {
            block: {
              type: 'lj_var_change',
              id: 'ar_e_pts',
              fields: { VAR: `g:${pointsId}` },
              inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
              next: {
                block: {
                  type: 'lj_sound_play',
                  id: 'ar_e_boom',
                  fields: { SOUND: sndBoomId },
                  next: {
                    block: {
                      type: 'lj_obj_destroy_touching',
                      id: 'ar_e_delb',
                      fields: { TYPE: bulletId },
                      next: {
                        block: { type: 'lj_obj_destroy', id: 'ar_e_del' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        {
          type: 'lj_event_collide',
          id: 'ar_e_hit_h',
          x: 24,
          y: 300,
          fields: { TYPE: heroId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 'ar_e_sndh',
              fields: { SOUND: sndHitId },
              next: {
                block: { type: 'lj_restart_scene', id: 'ar_e_rst' },
              },
            },
          },
        },
      ],
    },
  };

  const spawnerBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_start',
          id: 'ar_sp_start',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_looks_hide',
              id: 'ar_sp_hide',
              next: {
                block: {
                  type: 'lj_forever',
                  id: 'ar_sp_loop',
                  inputs: {
                    DO: {
                      block: {
                        type: 'lj_wait',
                        id: 'ar_sp_wait',
                        inputs: { SEC: { shadow: { type: 'math_number', fields: { NUM: 1.8 } } } },
                        next: {
                          block: {
                            type: 'lj_obj_spawn',
                            id: 'ar_sp_en',
                            fields: { TYPE: enemyId },
                            inputs: {
                              X: {
                                block: {
                                  type: 'lj_random',
                                  id: 'ar_sp_rx',
                                  inputs: {
                                    MIN: { shadow: { type: 'math_number', fields: { NUM: 16 } } },
                                    MAX: { shadow: { type: 'math_number', fields: { NUM: 288 } } },
                                  },
                                },
                              },
                              Y: { shadow: { type: 'math_number', fields: { NUM: 16 } } },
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
        },
      ],
    },
  };

  return {
    id: projId,
    name: 'Arena de disparos',
    formatVersion: 1,
    resolution: '320x240',
    controls: { kind: 'dpad' },
    globals: [
      { id: pointsId, name: 'Puntos', kind: 'var', scope: 'global', initialValue: 0, monitor: true },
      { id: dirXId, name: 'dirX', kind: 'var', scope: 'global', initialValue: 1, monitor: false },
      { id: dirYId, name: 'dirY', kind: 'var', scope: 'global', initialValue: 0, monitor: false },
    ],
    messages: ['inicio', 'ganar', 'perder'],
    sounds: [
      { id: sndShotId, name: 'Disparo', params: getSfxrPreset('disparo'), loop: false },
      { id: sndBoomId, name: 'Explosión', params: getSfxrPreset('explosion'), loop: false },
      { id: sndHitId, name: 'Golpe', params: getSfxrPreset('golpe'), loop: false },
    ],
    objectTypes: [
      {
        id: heroId,
        name: 'Héroe',
        size: 16,
        pixels: heroPixels,
        solid: false,
        defaultBehavior: { kind: 'fourDir', speed: 95, useControls: true },
        blocks: heroBlocks,
        locals: [],
        functions: [],
      },
      {
        id: bulletId,
        name: 'Disparo',
        size: 16,
        pixels: bulletPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: bulletBlocks,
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
        id: spawnerId,
        name: 'Generador',
        size: 16,
        pixels: spawnerPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: spawnerBlocks,
        locals: [],
        functions: [],
      },
    ],
    scenes: [
      {
        id: sceneId,
        name: 'Arena',
        bgColor: 25,
        background: null,
        instances: [
          { id: uid('inst'), typeId: spawnerId, x: 8, y: 8, layer: 0 },
          { id: uid('inst'), typeId: heroId, x: 152, y: 120, layer: 2 },
          { id: uid('inst'), typeId: enemyId, x: 40, y: 32, layer: 2 },
          { id: uid('inst'), typeId: enemyId, x: 264, y: 32, layer: 2 },
        ],
      },
    ],
    startSceneId: sceneId,
    updatedAt: Date.now(),
  };
}
