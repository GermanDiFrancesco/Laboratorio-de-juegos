// @vitest-environment jsdom
import * as Blockly from 'blockly';
import { describe, expect, it } from 'vitest';
import { registerBlocks, setBlockContext } from '../src/blocks/definitions';
import { compileObjectType, compileProject } from '../src/compiler/compile';
import { generatePseudocode } from '../src/compiler/pseudocode';
import { createEmptyProject, uid } from '../src/model/types';
import { SAMPLE_GAMES } from '../src/samples/catalog';
import { createSampleArenaProject } from '../src/samples/arena';
import { createSampleTopDownProject } from '../src/samples/topdown';
import type { ScriptErrorInfo } from '../src/runtime/errors';
import { GameEngine } from '../src/runtime/engine';

describe('compiler & pseudocode', () => {
  it('repetir N veces ejecuta todas las iteraciones en 1 solo tick', () => {
    const proj = createEmptyProject('Test', '320x240', { kind: 'none' });
    const hero = proj.objectTypes[0];
    const coinId = uid('obj');
    proj.objectTypes.push({
      id: coinId,
      name: 'Moneda',
      size: 16,
      pixels: hero.pixels,
      solid: false,
      defaultBehavior: { kind: 'none' },
      blocks: null,
      locals: [],
      functions: [],
    });

    proj.globals.push({
      id: 'v_cnt',
      name: 'total',
      kind: 'var',
      scope: 'global',
      initialValue: 0,
      monitor: false,
    });

    hero.blocks = {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'lj_event_start',
            id: 'h1',
            next: {
              block: {
                type: 'lj_repeat',
                id: 'rep1',
                inputs: { TIMES: { shadow: { type: 'math_number', fields: { NUM: 20 } } } },
                // DO se agrega abajo
              },
            },
          },
        ],
      },
    };
    const rep = (hero.blocks as { blocks: { blocks: Array<{ next: { block: { inputs: Record<string, unknown> } } }> } }).blocks.blocks[0].next.block;
    rep.inputs.DO = {
      block: {
        type: 'lj_var_change',
        id: 'chg1',
        fields: { VAR: 'g:v_cnt' },
        inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 1 } } } },
        next: {
          block: {
            type: 'lj_obj_spawn',
            id: 'sp1',
            fields: { TYPE: coinId },
            inputs: {
              X: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
              Y: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
            },
          },
        },
      },
    };

    const compiled = compileProject(proj);
    const engine = new GameEngine(proj, compiled);
    engine.start();
    engine.stepFixed(); // 1 solo tick!

    expect(engine.rt.g['v_cnt']).toBe(20);
    expect(engine.instances.filter((i) => i.typeId === coinId)).toHaveLength(20);
  });

  it('soporta variables locales, listas 1-indexadas, mensajes y funciones propias con retorno', () => {
    const proj = createEmptyProject('Funcs', '320x240', { kind: 'none' });
    const hero = proj.objectTypes[0];
    proj.globals.push(
      { id: 'v_res', name: 'resultado', kind: 'var', scope: 'global', initialValue: 0, monitor: false },
      { id: 'l_bag', name: 'mochila', kind: 'list', scope: 'global', initialValue: 0, monitor: false },
    );
    hero.locals.push({
      id: 'v_loc',
      name: 'energia',
      kind: 'var',
      scope: 'local',
      initialValue: 5,
      monitor: false,
    });
    hero.functions.push({
      id: 'fn_sumar',
      name: 'dobleMas',
      params: ['a', 'b'],
      hasReturn: true,
    });

    hero.blocks = {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'lj_fn_def',
            id: 'fdef1',
            fields: { FN: 'fn_sumar' },
            inputs: {
              BODY: {
                block: {
                  type: 'lj_fn_return',
                  id: 'fret1',
                  inputs: {
                    VAL: {
                      block: {
                        type: 'lj_op_math',
                        id: 'm1',
                        fields: { OP: 'ADD' },
                        inputs: {
                          A: {
                            block: {
                              type: 'lj_op_math',
                              id: 'm2',
                              fields: { OP: 'MUL' },
                              inputs: {
                                A: { block: { type: 'lj_fn_param', id: 'p1', fields: { PARAM: 'a' } } },
                                B: { shadow: { type: 'math_number', fields: { NUM: 2 } } },
                              },
                            },
                          },
                          B: { block: { type: 'lj_fn_param', id: 'p2', fields: { PARAM: 'b' } } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          {
            type: 'lj_event_start',
            id: 'ev1',
            next: {
              block: {
                type: 'lj_list_add',
                id: 'la1',
                fields: { LIST: 'g:l_bag' },
                inputs: { VAL: { shadow: { type: 'text', fields: { TEXT: 'espada' } } } },
                next: {
                  block: {
                    type: 'lj_var_set',
                    id: 'vs1',
                    fields: { VAR: 'g:v_res' },
                    inputs: {
                      VAL: {
                        block: {
                          type: 'lj_fn_call_ret',
                          id: 'fcall1',
                          extraState: { fnId: 'fn_sumar', fnName: 'dobleMas', params: ['a', 'b'] },
                          inputs: {
                            ARG_0: { block: { type: 'lj_var_get', id: 'vg1', fields: { VAR: 'l:v_loc' } } },
                            ARG_1: { shadow: { type: 'math_number', fields: { NUM: 7 } } },
                          },
                        },
                      },
                    },
                    next: {
                      block: {
                        type: 'lj_send_message',
                        id: 'sm1',
                        fields: { MSG: 'inicio' },
                      },
                    },
                  },
                },
              },
            },
          },
          {
            type: 'lj_event_message',
            id: 'em1',
            fields: { MSG: 'inicio' },
            next: {
              block: {
                type: 'lj_var_change',
                id: 'vc1',
                fields: { VAR: 'g:v_res' },
                inputs: { DELTA: { shadow: { type: 'math_number', fields: { NUM: 100 } } } },
              },
            },
          },
        ],
      },
    };

    const compiled = compileProject(proj);
    const engine = new GameEngine(proj, compiled);
    engine.start();
    engine.stepFixed();
    engine.stepFixed(); // segundo tick procesa el mensaje enviado

    // 5 * 2 + 7 = 17, luego +100 por mensaje = 117
    expect(engine.rt.g['v_res']).toBe(117);
    expect(engine.rt.gl['l_bag']).toEqual(['espada']);

    const pseudo = generatePseudocode(proj, hero);
    expect(pseudo).toContain('función dobleMas(a, b):');
    expect(pseudo).toContain('al iniciar:');
    expect(pseudo).toContain('enviar mensaje "inicio"');
  });

  it('detecta división por cero y bucle infinito reportando blockId', () => {
    const proj = createEmptyProject('Errors', '320x240', { kind: 'none' });
    const hero = proj.objectTypes[0];
    hero.blocks = {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'lj_event_start',
            id: 'e_div',
            next: {
              block: {
                type: 'lj_var_set',
                id: 'b_div_set',
                fields: { VAR: 'g:x' },
                inputs: {
                  VAL: {
                    block: {
                      type: 'lj_op_math',
                      id: 'b_div_op',
                      fields: { OP: 'DIV' },
                      inputs: {
                        A: { shadow: { type: 'math_number', fields: { NUM: 10 } } },
                        B: { shadow: { type: 'math_number', fields: { NUM: 0 } } },
                      },
                    },
                  },
                },
              },
            },
          },
          {
            type: 'lj_event_start',
            id: 'e_inf',
            next: {
              block: {
                type: 'lj_repeat',
                id: 'b_inf_loop',
                inputs: { TIMES: { shadow: { type: 'math_number', fields: { NUM: 2000000 } } } },
              },
            },
          },
        ],
      },
    };

    const errors: ScriptErrorInfo[] = [];
    const compiled = compileProject(proj);
    const engine = new GameEngine(proj, compiled, { onError: (e) => errors.push(e) });
    engine.start();
    engine.stepFixed();

    expect(errors).toHaveLength(2);
    expect(errors[0].blockId).toBe('b_div_set');
    expect(errors[0].message).toContain('cero');
    expect(errors[1].blockId).toBe('b_inf_loop');
    expect(errors[1].message).toContain('infinita');
  });

  it('realiza roundtrip en Blockly.Workspace headless con todos los proyectos de ejemplo', () => {
    registerBlocks();
    const ws = new Blockly.Workspace();

    for (const entry of SAMPLE_GAMES) {
      const sample = entry.create();
      for (const obj of sample.objectTypes) {
        setBlockContext(sample, obj);
        ws.clear();
        if (obj.blocks) {
          Blockly.serialization.workspaces.load(obj.blocks as { [k: string]: unknown }, ws);
          const saved = Blockly.serialization.workspaces.save(ws);
          expect(saved).toBeTruthy();
        }
        const compiled = compileObjectType(sample, obj);
        expect(compiled).toBeTruthy();
      }
    }
    ws.dispose();
  });

  it('Calabozo Top-Down: agarrar la llave permite abrir la puerta al acercarse', () => {
    const proj = createSampleTopDownProject();
    const compiled = compileProject(proj);
    const engine = new GameEngine(proj, compiled);
    engine.start();

    const heroType = proj.objectTypes.find((t) => t.name === 'Héroe')!;
    const keyType = proj.objectTypes.find((t) => t.name === 'Llave')!;
    const doorType = proj.objectTypes.find((t) => t.name === 'Puerta')!;
    const keyVar = proj.globals.find((v) => v.name === 'Llave')!;

    const hero = engine.instances.find((i) => i.typeId === heroType.id)!;
    const keyInst = engine.instances.find((i) => i.typeId === keyType.id)!;
    const doorInst = engine.instances.find((i) => i.typeId === doorType.id)!;

    // 1. Mover Héroe sobre la Llave (1er step detecta colisión, 2do ejecuta el script)
    hero.x = keyInst.x;
    hero.y = keyInst.y;
    engine.stepFixed();
    engine.stepFixed();
    expect(engine.rt.g[keyVar.id]).toBe(1);
    expect(keyInst.destroyed).toBe(true);

    // 2. Acercar Héroe al lado de la Puerta (< 22 px)
    hero.x = doorInst.x - 16;
    hero.y = doorInst.y;
    engine.stepFixed();
    expect(doorInst.destroyed).toBe(true);
  });

  it('Arena de disparos: presionar Botón A crea un Disparo con velocidad', () => {
    const proj = createSampleArenaProject();
    const compiled = compileProject(proj);
    const engine = new GameEngine(proj, compiled);
    engine.start();

    const bulletType = proj.objectTypes.find((t) => t.name === 'Disparo')!;
    expect(engine.instances.filter((i) => i.typeId === bulletType.id)).toHaveLength(0);

    engine.setButtonState('a', true);
    engine.stepFixed();
    engine.setButtonState('a', false);

    const bullets = engine.instances.filter((i) => i.typeId === bulletType.id);
    expect(bullets).toHaveLength(1);

    engine.stepFixed(); // ejecuta el evento 'al iniciar' del Disparo recién creado
    expect(bullets[0].vx).toBe(220);
  });
});
