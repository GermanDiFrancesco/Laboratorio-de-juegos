import { RuntimeScriptError, translateError, type ScriptErrorInfo } from './errors';
import type { RuntimeInstance } from './instance';

export interface ScriptTask {
  gen: Generator<unknown, unknown, unknown>;
  inst: RuntimeInstance;
  objectTypeId: string;
  objectName: string;
  hatKey: string;
  singletonKey: string | null;
  waitUntil: number;
  done: boolean;
}

/**
 * Planificador cooperativo de scripts generadores por frame (60 Hz).
 */
export class ScriptScheduler {
  private tasks: ScriptTask[] = [];
  private activeSingletons = new Set<string>();

  clear(): void {
    this.tasks.length = 0;
    this.activeSingletons.clear();
  }

  get activeCount(): number {
    return this.tasks.length;
  }

  spawn(opts: {
    gen: Generator<unknown, unknown, unknown>;
    inst: RuntimeInstance;
    objectTypeId: string;
    objectName: string;
    hatKey: string;
    singleton?: boolean;
    now: number;
  }): boolean {
    const singletonKey = opts.singleton ? `${opts.inst.id}:${opts.hatKey}` : null;
    if (singletonKey && this.activeSingletons.has(singletonKey)) {
      return false;
    }
    if (singletonKey) {
      this.activeSingletons.add(singletonKey);
    }
    this.tasks.push({
      gen: opts.gen,
      inst: opts.inst,
      objectTypeId: opts.objectTypeId,
      objectName: opts.objectName,
      hatKey: opts.hatKey,
      singletonKey,
      waitUntil: opts.now,
      done: false,
    });
    return true;
  }

  stopForInstance(inst: RuntimeInstance): void {
    for (const t of this.tasks) {
      if (t.inst === inst) {
        t.done = true;
        if (t.singletonKey) this.activeSingletons.delete(t.singletonKey);
      }
    }
  }

  step(
    now: number,
    resetOpsAndGetBlock: () => string,
    onError: (err: ScriptErrorInfo) => void,
  ): void {
    // Iteramos sobre el largo actual para que scripts creados en este frame esperen al siguiente o corran según diseño
    const len = this.tasks.length;
    for (let i = 0; i < len; i++) {
      const task = this.tasks[i];
      if (task.done || task.inst.destroyed) {
        task.done = true;
        if (task.singletonKey) this.activeSingletons.delete(task.singletonKey);
        continue;
      }
      if (task.waitUntil > now) continue;

      try {
        const res = task.gen.next();
        if (res.done) {
          task.done = true;
          if (task.singletonKey) this.activeSingletons.delete(task.singletonKey);
        } else if (typeof res.value === 'number' && res.value > now) {
          task.waitUntil = res.value;
        }
      } catch (err) {
        task.done = true;
        if (task.singletonKey) this.activeSingletons.delete(task.singletonKey);
        const currentBlock = resetOpsAndGetBlock();
        const blockId =
          err instanceof RuntimeScriptError && err.blockId ? err.blockId : currentBlock;
        onError({
          objectTypeId: task.objectTypeId,
          objectName: task.objectName,
          blockId,
          message: translateError(err),
        });
      }
    }

    // Compactar tareas finalizadas sin alocar nuevo array si no hay ninguna
    let write = 0;
    for (let i = 0; i < this.tasks.length; i++) {
      const t = this.tasks[i];
      if (!t.done && !t.inst.destroyed) {
        this.tasks[write++] = t;
      } else if (t.singletonKey) {
        this.activeSingletons.delete(t.singletonKey);
      }
    }
    this.tasks.length = write;
  }
}
