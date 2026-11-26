import { describe, expect, it } from 'vitest';
import { compileProject } from '../src/compiler/compile';
import { createEmptyProject, uid } from '../src/model/types';
import { GameEngine } from '../src/runtime/engine';

describe('performance benchmark', () => {
  it('simula 500 instancias moviéndose y colisionando en < 4 ms por frame promedio', () => {
    const proj = createEmptyProject('Bench', '640x480', { kind: 'none' });
    const hero = proj.objectTypes[0];
    hero.defaultBehavior = { kind: 'none' };
    hero.blocks = {
      blocks: {
        languageVersion: 0,
        blocks: [
          {
            type: 'lj_event_start',
            id: 'b_start',
            next: {
              block: {
                type: 'lj_set_vel',
                id: 'b_vel',
                inputs: {
                  VX: { shadow: { type: 'math_number', fields: { NUM: 60 } } },
                  VY: { shadow: { type: 'math_number', fields: { NUM: 40 } } },
                },
              },
            },
          },
          {
            type: 'lj_event_tick',
            id: 'b_tick',
            next: { block: { type: 'lj_bounce_edges', id: 'b_bounce' } },
          },
        ],
      },
    };

    proj.scenes[0].instances = [];
    for (let i = 0; i < 500; i++) {
      proj.scenes[0].instances.push({
        id: uid('inst'),
        typeId: hero.id,
        x: (i * 23) % 600,
        y: (i * 19) % 440,
        layer: 0,
      });
    }

    const compiled = compileProject(proj);
    const engine = new GameEngine(proj, compiled);
    engine.start();

    // Warmup JIT
    for (let i = 0; i < 10; i++) engine.stepFixed();

    const frames = 120;
    const t0 = performance.now();
    for (let i = 0; i < frames; i++) {
      engine.stepFixed();
    }
    const elapsed = performance.now() - t0;
    const avgMs = elapsed / frames;

    expect(engine.instances).toHaveLength(500);
    expect(avgMs).toBeLessThan(4);
  });
});
