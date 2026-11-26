import { getSfxrPreset } from '../audio/sfxr';
import { encodePixels } from '../model/palette';
import { uid, type Project, type SceneInstance } from '../model/types';

function asciiSprite16(rows: string[], map: Record<string, number>): string {
  const arr = new Uint8Array(16 * 16);
  for (let y = 0; y < 16; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < 16; x++) {
      const ch = row[x] ?? '.';
      arr[y * 16 + x] = map[ch] ?? 0;
    }
  }
  return encodePixels(arr);
}

export function createSamplePlatformerProject(): Project {
  const projId = uid('proj');
  const lvl1Id = uid('esc');
  const lvl2Id = uid('esc');

  const playerId = uid('obj');
  const floorId = uid('obj');
  const coinId = uid('obj');
  const spikeId = uid('obj');
  const goalId = uid('obj');
  const trophyId = uid('obj');

  const pointsVarId = uid('var');
  const sndCoinId = uid('snd');
  const sndJumpId = uid('snd');
  const sndHitId = uid('snd');
  const sndWinId = uid('snd');

  const playerPixels = asciiSprite16(
    [
      '....RRRRRRRR....',
      '...RRRRRRRRRR...',
      '...PPPPPPPPPP...',
      '...PPKPPPPKPP...',
      '...PPPPPPPPPP...',
      '....PPPPPPPP....',
      '...BBBBBBBBBB...',
      '..BBWWWWWWWWBB..',
      '..BBWWWWWWWWBB..',
      '..PPBBBBBBBBPP..',
      '....BBBBBBBB....',
      '....BBB..BBB....',
      '....BBB..BBB....',
      '...KKKK..KKKK...',
      '...KKKK..KKKK...',
      '................',
    ],
    { '.': 0, R: 9, P: 31, K: 26, B: 18, W: 20 },
  );

  const floorPixels = asciiSprite16(
    [
      'GGGGGGGGGGGGGGGG',
      'GLLGGLLGGGGLLGGL',
      'GGGGGGGGGGGGGGGG',
      'DDDDDDDDDDDDDDDD',
      'BBBBBBBBBBBBBBBB',
      'BBBOBBBBBOBBBBBB',
      'BBBBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBBBB',
      'DDDDDDDDDDDDDDDD',
      'BBBBBBOBBBBBBBBB',
      'BBBBBBBBBBBBOBBB',
      'BBBBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBBBB',
      'DDDDDDDDDDDDDDDD',
      'BBBBBBBBBBBBBBBB',
      'DDDDDDDDDDDDDDDD',
    ],
    { '.': 0, G: 14, L: 13, D: 6, B: 5, O: 2 },
  );

  const coinPixels = asciiSprite16(
    [
      '................',
      '.....YYYYYY.....',
      '...YYYYOOYYYY...',
      '..YYYOOYYOOYYY..',
      '..YYOYYYYYYOYY..',
      '.YYOYWWWWYYYOYY.',
      '.YYOYWYYWYYYOYY.',
      '.YYOYWYYWYYYOYY.',
      '.YYOYWYYWYYYOYY.',
      '.YYOYWWWWYYYOYY.',
      '..YYOYYYYYYOYY..',
      '..YYYOOYYOOYYY..',
      '...YYYYOOYYYY...',
      '.....YYYYYY.....',
      '................',
      '................',
    ],
    { '.': 0, Y: 12, O: 11, W: 20 },
  );

  const spikePixels = asciiSprite16(
    [
      '................',
      '................',
      '.......WW.......',
      '.......GG.......',
      '......GGGG......',
      '...W..GGGG..W...',
      '...G.GDDDDG.G...',
      '..GG.GDDDDG.GG..',
      '..GGGGDDDDGGGG..',
      '.GGDDGDDDDGDDGG.',
      '.GGDDGDDDDGDDGG.',
      '.GDDDGDDDDGDDDG.',
      'GDDDDGDDDDGDDDDG',
      'DDDDDDDDDDDDDDDD',
      'KKKKKKKKKKKKKKKK',
      'KKKKKKKKKKKKKKKK',
    ],
    { '.': 0, W: 20, G: 21, D: 22, K: 26 },
  );

  const goalPixels = asciiSprite16(
    [
      '..KK............',
      '..KKRRRRRRRR....',
      '..KKRRRRRRRRRR..',
      '..KKRRYYYYYYRR..',
      '..KKRRRRRRRRRR..',
      '..KKRRRRRRRR....',
      '..KK............',
      '..KK............',
      '..KK............',
      '..KK............',
      '..KK............',
      '..KK............',
      '..KK............',
      '..KK............',
      '.KKKK...........',
      'KKKKKK..........',
    ],
    { '.': 0, K: 21, R: 9, Y: 12 },
  );

  const trophyPixels = asciiSprite16(
    [
      '................',
      '...YYYYYYYYYY...',
      '..YYYYWWWWYYYY..',
      '.YY.YYYYYYYY.YY.',
      '.YY.YYOOOOYY.YY.',
      '..YYYYYYYYYYYY..',
      '....YYYYYYYY....',
      '.....YYYYYY.....',
      '......YYYY......',
      '......YYYY......',
      '......YYYY......',
      '.....YYYYYY.....',
      '....OOOOOOOO....',
      '...KKKKKKKKKK...',
      '...KKKKKKKKKK...',
      '................',
    ],
    { '.': 0, Y: 12, O: 11, W: 20, K: 6 },
  );

  // Scripts del Jugador: al presionar A salta con sonido, y si cae abajo del mapa reinicia
  const playerBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_start',
          id: 'p_start',
          x: 24,
          y: 24,
          next: {
            block: {
              type: 'lj_var_set',
              id: 'p_reset_pts',
              fields: { VAR: `g:${pointsVarId}` },
              inputs: { VAL: { shadow: { type: 'math_number', fields: { NUM: 0 } } } },
            },
          },
        },
        {
          type: 'lj_event_button',
          id: 'p_btn_a',
          x: 24,
          y: 160,
          fields: { BTN: 'a' },
          next: {
            block: {
              type: 'lj_if',
              id: 'p_if_gnd',
              inputs: { COND: { block: { type: 'lj_beh_onground', id: 'p_gnd' } } },
              next: undefined,
            },
          },
        },
        {
          type: 'lj_event_tick',
          id: 'p_tick',
          x: 24,
          y: 310,
          next: {
            block: {
              type: 'lj_if',
              id: 'p_if_fall',
              inputs: {
                COND: {
                  block: {
                    type: 'lj_op_cmp',
                    id: 'p_cmp_y',
                    fields: { OP: 'GT' },
                    inputs: {
                      A: { block: { type: 'lj_pos_y', id: 'p_posy' } },
                      B: { shadow: { type: 'math_number', fields: { NUM: 245 } } },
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

  // Completar ramas DO de p_if_gnd y p_if_fall
  (playerBlocks.blocks.blocks[1].next!.block as unknown as { inputs: Record<string, unknown> }).inputs.DO = {
    block: {
      type: 'lj_sound_play',
      id: 'p_snd_jmp',
      fields: { SOUND: sndJumpId },
    },
  };
  (playerBlocks.blocks.blocks[2].next!.block as unknown as { inputs: Record<string, unknown> }).inputs.DO = {
    block: {
      type: 'lj_sound_play',
      id: 'p_snd_fall',
      fields: { SOUND: sndHitId },
      next: {
        block: { type: 'lj_restart_scene', id: 'p_restart_fall' },
      },
    },
  };

  const coinBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'c_col',
          x: 24,
          y: 24,
          fields: { TYPE: playerId },
          next: {
            block: {
              type: 'lj_var_change',
              id: 'c_pts',
              fields: { VAR: `g:${pointsVarId}` },
              inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
              next: {
                block: {
                  type: 'lj_sound_play',
                  id: 'c_snd',
                  fields: { SOUND: sndCoinId },
                  next: {
                    block: { type: 'lj_obj_destroy', id: 'c_del' },
                  },
                },
              },
            },
          },
        },
      ],
    },
  };

  const spikeBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 's_col',
          x: 24,
          y: 24,
          fields: { TYPE: playerId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 's_snd',
              fields: { SOUND: sndHitId },
              next: {
                block: { type: 'lj_restart_scene', id: 's_rst' },
              },
            },
          },
        },
      ],
    },
  };

  const goalBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 'g_col',
          x: 24,
          y: 24,
          fields: { TYPE: playerId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 'g_snd',
              fields: { SOUND: sndWinId },
              next: {
                block: {
                  type: 'lj_looks_say',
                  id: 'g_say',
                  inputs: {
                    TEXT: { shadow: { type: 'text', fields: { TEXT: '¡Nivel superado!' } } },
                    SEC: { shadow: { type: 'math_number', fields: { NUM: 1 } } },
                  },
                  next: {
                    block: {
                      type: 'lj_wait',
                      id: 'g_wait',
                      inputs: { SEC: { shadow: { type: 'math_number', fields: { NUM: 0.7 } } } },
                      next: {
                        block: {
                          type: 'lj_goto_scene',
                          id: 'g_next',
                          fields: { SCENE: lvl2Id },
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

  const trophyBlocks = {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'lj_event_collide',
          id: 't_col',
          x: 24,
          y: 24,
          fields: { TYPE: playerId },
          next: {
            block: {
              type: 'lj_sound_play',
              id: 't_snd',
              fields: { SOUND: sndWinId },
              next: {
                block: {
                  type: 'lj_looks_say',
                  id: 't_say',
                  inputs: {
                    TEXT: { shadow: { type: 'text', fields: { TEXT: '¡Ganaste el juego!' } } },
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

  const floorRow = (y: number, fromCol: number, toCol: number): SceneInstance[] => {
    const res: SceneInstance[] = [];
    for (let c = fromCol; c <= toCol; c++) {
      res.push({ id: uid('inst'), typeId: floorId, x: c * 16, y, layer: 0 });
    }
    return res;
  };

  return {
    id: projId,
    name: 'Mi primer plataformas',
    formatVersion: 1,
    resolution: '320x240',
    controls: { kind: 'dpad' },
    globals: [
      {
        id: pointsVarId,
        name: 'Puntos',
        kind: 'var',
        scope: 'global',
        initialValue: 0,
        monitor: true,
      },
    ],
    messages: ['inicio', 'ganar', 'perder'],
    sounds: [
      { id: sndCoinId, name: 'Moneda', params: getSfxrPreset('moneda'), loop: false },
      { id: sndJumpId, name: 'Salto', params: getSfxrPreset('salto'), loop: false },
      { id: sndHitId, name: 'Golpe', params: getSfxrPreset('golpe'), loop: false },
      { id: sndWinId, name: 'Victoria', params: getSfxrPreset('powerup'), loop: false },
    ],
    objectTypes: [
      {
        id: playerId,
        name: 'Jugador',
        size: 16,
        pixels: playerPixels,
        solid: false,
        defaultBehavior: {
          kind: 'platformer',
          speed: 95,
          jump: 225,
          gravity: 540,
          useControls: true,
        },
        blocks: playerBlocks,
        locals: [],
        functions: [],
      },
      {
        id: floorId,
        name: 'Piso',
        size: 16,
        pixels: floorPixels,
        solid: true,
        defaultBehavior: { kind: 'none' },
        blocks: null,
        locals: [],
        functions: [],
      },
      {
        id: coinId,
        name: 'Moneda',
        size: 16,
        pixels: coinPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: coinBlocks,
        locals: [],
        functions: [],
      },
      {
        id: spikeId,
        name: 'Pinchos',
        size: 16,
        pixels: spikePixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: spikeBlocks,
        locals: [],
        functions: [],
      },
      {
        id: goalId,
        name: 'Meta',
        size: 16,
        pixels: goalPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: goalBlocks,
        locals: [],
        functions: [],
      },
      {
        id: trophyId,
        name: 'Trofeo',
        size: 16,
        pixels: trophyPixels,
        solid: false,
        defaultBehavior: { kind: 'none' },
        blocks: trophyBlocks,
        locals: [],
        functions: [],
      },
    ],
    scenes: [
      {
        id: lvl1Id,
        name: 'Nivel 1',
        bgColor: 17,
        background: null,
        instances: [
          ...floorRow(224, 0, 7),
          ...floorRow(224, 10, 19),
          ...floorRow(176, 5, 8),
          ...floorRow(144, 11, 14),
          ...floorRow(112, 16, 19),
          { id: uid('inst'), typeId: playerId, x: 32, y: 192, layer: 2 },
          { id: uid('inst'), typeId: coinId, x: 96, y: 156, layer: 1 },
          { id: uid('inst'), typeId: coinId, x: 112, y: 156, layer: 1 },
          { id: uid('inst'), typeId: coinId, x: 192, y: 124, layer: 1 },
          { id: uid('inst'), typeId: coinId, x: 208, y: 124, layer: 1 },
          { id: uid('inst'), typeId: spikeId, x: 192, y: 208, layer: 1 },
          { id: uid('inst'), typeId: goalId, x: 288, y: 96, layer: 1 },
        ],
      },
      {
        id: lvl2Id,
        name: 'Nivel 2',
        bgColor: 25,
        background: null,
        instances: [
          ...floorRow(224, 0, 19),
          ...floorRow(176, 3, 6),
          ...floorRow(144, 8, 11),
          ...floorRow(112, 13, 17),
          { id: uid('inst'), typeId: playerId, x: 16, y: 200, layer: 2 },
          { id: uid('inst'), typeId: spikeId, x: 128, y: 208, layer: 1 },
          { id: uid('inst'), typeId: spikeId, x: 144, y: 208, layer: 1 },
          { id: uid('inst'), typeId: coinId, x: 64, y: 156, layer: 1 },
          { id: uid('inst'), typeId: coinId, x: 144, y: 124, layer: 1 },
          { id: uid('inst'), typeId: coinId, x: 224, y: 92, layer: 1 },
          { id: uid('inst'), typeId: trophyId, x: 256, y: 96, layer: 1 },
        ],
      },
    ],
    startSceneId: lvl1Id,
    updatedAt: Date.now(),
  };
}
