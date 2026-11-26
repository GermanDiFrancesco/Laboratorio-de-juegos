import { describe, expect, it } from 'vitest';
import { RuntimeScriptError, type ScriptErrorInfo } from '../src/runtime/errors';
import { RuntimeInstance } from '../src/runtime/instance';
import { ScriptScheduler } from '../src/runtime/scheduler';

function dummyInst(id: number): RuntimeInstance {
  return new RuntimeInstance({
    id,
    typeId: 't1',
    baseSize: 16,
    x: 0,
    y: 0,
    layer: 0,
    solid: false,
    defaultBehavior: { kind: 'none' },
  });
}

describe('ScriptScheduler', () => {
  it('por siempre cede cada paso y esperar respeta el tiempo', () => {
    const sched = new ScriptScheduler();
    const inst = dummyInst(1);
    let ticks = 0;
    let time = 0;

    function* foreverLoop() {
      while (true) {
        ticks++;
        yield;
      }
    }

    let afterWait = false;
    function* waiter() {
      const until = time + 0.5;
      while (time < until) yield until;
      afterWait = true;
    }

    sched.spawn({
      gen: foreverLoop(),
      inst,
      objectTypeId: 't1',
      objectName: 'Obj',
      hatKey: 'h1',
      now: 0,
    });
    sched.spawn({
      gen: waiter(),
      inst,
      objectTypeId: 't1',
      objectName: 'Obj',
      hatKey: 'h2',
      now: 0,
    });

    for (let i = 0; i < 20; i++) {
      time += 0.02;
      sched.step(time, () => 'b0', () => {});
    }
    expect(ticks).toBe(20);
    expect(afterWait).toBe(false);

    time = 0.6;
    sched.step(time, () => 'b0', () => {});
    expect(afterWait).toBe(true);
  });

  it('un error detiene solo ese script y reporta el blockId', () => {
    const sched = new ScriptScheduler();
    const inst = dummyInst(1);
    let healthyCount = 0;
    const errors: ScriptErrorInfo[] = [];

    function* buggy() {
      yield;
      throw new RuntimeScriptError('No se puede dividir por cero.', 'blk_div');
    }
    function* healthy() {
      while (true) {
        healthyCount++;
        yield;
      }
    }

    sched.spawn({
      gen: buggy(),
      inst,
      objectTypeId: 't1',
      objectName: 'Nave',
      hatKey: 'bug',
      now: 0,
    });
    sched.spawn({
      gen: healthy(),
      inst,
      objectTypeId: 't1',
      objectName: 'Nave',
      hatKey: 'ok',
      now: 0,
    });

    sched.step(0.016, () => 'blk_div', (e) => errors.push(e));
    sched.step(0.032, () => 'blk_div', (e) => errors.push(e));
    sched.step(0.048, () => 'blk_div', (e) => errors.push(e));

    expect(errors).toHaveLength(1);
    expect(errors[0].blockId).toBe('blk_div');
    expect(healthyCount).toBe(3);
  });
});
