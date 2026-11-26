import {
  parseResolution,
  type ObjectType,
  type Project,
  type Scene,
} from '../model/types';
import {
  createEmptyInputSnapshot,
  stepBehavior,
  triggerPlatformerJump,
  type ButtonName,
  type InputSnapshot,
} from './behaviors';
import { aabbOverlap, moveAndCollide, SpatialGrid } from './collision';
import {
  RuntimeScriptError,
  safeDivide,
  safeListDelete,
  safeListGet,
  safeListSet,
  safeModulo,
  toNumber,
  type ScriptErrorInfo,
} from './errors';
import { RuntimeInstance, type Value } from './instance';
import { ScriptScheduler } from './scheduler';

export type CompiledHatFn = (
  self: RuntimeInstance,
  rt: RuntimeApi,
) => Generator<unknown, void, unknown>;

export interface CompiledHatEntry {
  blockId: string;
  fn: CompiledHatFn;
  arg?: string;
}

export interface CompiledObjectScripts {
  start: CompiledHatEntry[];
  sceneEnter: CompiledHatEntry[];
  tick: CompiledHatEntry[];
  tapSelf: CompiledHatEntry[];
  tapScreen: CompiledHatEntry[];
  button: CompiledHatEntry[];
  collide: CompiledHatEntry[];
  message: CompiledHatEntry[];
}

export interface AudioCallbacks {
  play(soundId: string): void;
  playLoop(soundId: string): void;
  stopAll(): void;
}

export interface EngineCallbacks {
  onError?: (err: ScriptErrorInfo) => void;
  onStop?: () => void;
  audio?: AudioCallbacks;
}

export const MAX_OPS_PER_FRAME = 1_000_000;
export const FIXED_DT = 1 / 60;

export interface RuntimeApi {
  b: string;
  ops: number;
  g: Record<string, Value>;
  gl: Record<string, Value[]>;
  checkLoop(): void;
  num(v: unknown): number;
  str(v: unknown): string;
  bool(v: unknown): boolean;
  div(a: unknown, b: unknown): number;
  mod(a: unknown, b: unknown): number;
  rand(min: unknown, max: unknown): number;
  wait(sec: unknown): Generator<number, void, unknown>;
  sendMessage(msg: string): void;
  gotoScene(sceneId: string): void;
  restartScene(): void;
  stopAll(): void;
  gotoXY(inst: RuntimeInstance, x: unknown, y: unknown): void;
  moveBy(inst: RuntimeInstance, dx: unknown, dy: unknown): void;
  setVel(inst: RuntimeInstance, vx: unknown, vy: unknown): void;
  stepTowards(inst: RuntimeInstance, steps: unknown, targetTypeId: string): void;
  bounceEdges(inst: RuntimeInstance): void;
  setPlatformer(
    inst: RuntimeInstance,
    speed: unknown,
    jump: unknown,
    gravity: unknown,
    useControls: boolean,
  ): void;
  setFourDir(inst: RuntimeInstance, speed: unknown, useControls: boolean): void;
  jump(inst: RuntimeInstance): void;
  touching(inst: RuntimeInstance, targetTypeId: string): boolean;
  buttonDown(btn: ButtonName): boolean;
  distanceTo(inst: RuntimeInstance, targetTypeId: string): number;
  tapX(): number;
  tapY(): number;
  pointerDown(): boolean;
  timer(): number;
  resetTimer(): void;
  setImage(inst: RuntimeInstance, typeId: string): void;
  say(inst: RuntimeInstance, text: unknown, sec: unknown): void;
  spawn(typeId: string, x: unknown, y: unknown): void;
  destroy(inst: RuntimeInstance): void;
  destroyTouching(inst: RuntimeInstance, targetTypeId: string): void;
  countType(typeId: string): number;
  playSound(soundId: string): void;
  playSoundLoop(soundId: string): void;
  stopSounds(): void;
  getVar(inst: RuntimeInstance, key: string): Value;
  setVar(inst: RuntimeInstance, key: string, val: Value): void;
  changeVar(inst: RuntimeInstance, key: string, delta: unknown): void;
  getList(inst: RuntimeInstance, key: string, listName: string): Value[];
  listAdd(list: Value[], val: Value): void;
  listDel(list: Value[], idx1: unknown, name: string): void;
  listClear(list: Value[]): void;
  listSet(list: Value[], idx1: unknown, val: Value, name: string): void;
  listGet(list: Value[], idx1: unknown, name: string): Value;
  listHas(list: Value[], val: Value): boolean;
}

export class GameEngine {
  readonly project: Project;
  readonly width: number;
  readonly height: number;
  readonly typeMap = new Map<string, ObjectType>();
  readonly scriptsMap = new Map<string, CompiledObjectScripts>();
  readonly scheduler = new ScriptScheduler();
  readonly grid = new SpatialGrid(32);

  instances: RuntimeInstance[] = [];
  currentScene!: Scene;
  gameTime = 0;
  timerOrigin = 0;
  running = false;
  stoppedByScript = false;

  readonly input: InputSnapshot;
  readonly rt: RuntimeApi;

  private nextInstanceId = 1;
  private prevOverlaps = new Set<number>();
  private currOverlaps = new Set<number>();
  private pendingSpawns: Array<{ typeId: string; x: number; y: number }> = [];
  private pendingSceneId: string | null = null;
  private pendingRestart = false;
  private pendingMessages: string[] = [];
  private hasStartedOnce = false;
  private readonly callbacks: EngineCallbacks;
  private readonly queryScratch: RuntimeInstance[] = [];

  constructor(
    project: Project,
    compiledScripts: Map<string, CompiledObjectScripts>,
    callbacks: EngineCallbacks = {},
  ) {
    this.project = project;
    const dims = parseResolution(project.resolution);
    this.width = dims.width;
    this.height = dims.height;
    this.callbacks = callbacks;
    this.input = createEmptyInputSnapshot(this.width);

    for (const t of project.objectTypes) {
      this.typeMap.set(t.id, t);
    }
    for (const [id, scripts] of compiledScripts) {
      this.scriptsMap.set(id, scripts);
    }

    this.rt = this.createRuntimeApi();
    this.initGlobals();
  }

  private initGlobals(): void {
    this.rt.g = {};
    this.rt.gl = {};
    for (const v of this.project.globals) {
      if (v.kind === 'var') {
        this.rt.g[v.id] = v.initialValue ?? 0;
      } else {
        this.rt.gl[v.id] = [];
      }
    }
  }

  start(): void {
    this.running = true;
    this.stoppedByScript = false;
    this.gameTime = 0;
    this.timerOrigin = 0;
    this.hasStartedOnce = false;
    this.initGlobals();
    this.loadScene(this.project.startSceneId, true);
  }

  stop(): void {
    this.running = false;
    this.scheduler.clear();
    this.callbacks.audio?.stopAll();
  }

  loadScene(sceneId: string, isInitialStart = false): void {
    const target = this.project.scenes.find((s) => s.id === sceneId) ?? this.project.scenes[0];
    if (!target) return;

    this.currentScene = target;
    this.scheduler.clear();
    this.instances = [];
    this.prevOverlaps.clear();
    this.currOverlaps.clear();
    this.pendingSpawns.length = 0;
    this.pendingMessages.length = 0;
    this.pendingSceneId = null;
    this.pendingRestart = false;

    for (const si of target.instances) {
      const objType = this.typeMap.get(si.typeId);
      if (!objType) continue;
      this.createInstanceInternal(objType, si.x, si.y, si.layer);
    }

    this.rebuildGrid();

    if (isInitialStart && !this.hasStartedOnce) {
      this.hasStartedOnce = true;
      this.triggerHatAll('start');
    }
    this.triggerHatAll('sceneEnter');
  }

  private createInstanceInternal(
    objType: ObjectType,
    x: number,
    y: number,
    layer: number,
  ): RuntimeInstance {
    const inst = new RuntimeInstance({
      id: this.nextInstanceId++,
      typeId: objType.id,
      baseSize: objType.size,
      x,
      y,
      layer,
      solid: objType.solid,
      defaultBehavior: objType.defaultBehavior,
    });
    for (const v of objType.locals) {
      if (v.kind === 'var') {
        inst.vars.set(v.id, v.initialValue ?? 0);
      } else {
        inst.lists.set(v.id, []);
      }
    }
    this.instances.push(inst);
    return inst;
  }

  setButtonState(btn: ButtonName, isDown: boolean): void {
    if (isDown && !this.input.down[btn]) {
      this.input.justPressed[btn] = true;
    }
    this.input.down[btn] = isDown;
  }

  setPointerState(down: boolean, gameX: number, gameY: number): void {
    if (down && !this.input.pointerDown) {
      this.input.pointerJustPressed = true;
    }
    this.input.pointerDown = down;
    this.input.pointerX = gameX;
    this.input.pointerY = gameY;
  }

  private rebuildGrid(): void {
    this.grid.clear();
    for (let i = 0; i < this.instances.length; i++) {
      const inst = this.instances[i];
      if (!inst.destroyed) {
        this.grid.insert(inst);
      }
    }
  }

  private triggerHatAll(
    hat: 'start' | 'sceneEnter' | 'tick' | 'tapScreen',
    singleton = false,
  ): void {
    for (let i = 0; i < this.instances.length; i++) {
      const inst = this.instances[i];
      if (inst.destroyed) continue;
      this.spawnHatForInstance(inst, hat, undefined, singleton);
    }
  }

  private spawnHatForInstance(
    inst: RuntimeInstance,
    hat: keyof CompiledObjectScripts,
    argFilter?: string,
    singleton = false,
  ): void {
    const scripts = this.scriptsMap.get(inst.typeId);
    if (!scripts) return;
    const entries = scripts[hat];
    if (!entries || entries.length === 0) return;
    const objType = this.typeMap.get(inst.typeId);
    const objectName = objType?.name ?? 'Objeto';

    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (argFilter !== undefined && entry.arg !== argFilter) continue;
      const gen = entry.fn(inst, this.rt);
      this.scheduler.spawn({
        gen,
        inst,
        objectTypeId: inst.typeId,
        objectName,
        hatKey: `${hat}:${entry.blockId}`,
        singleton,
        now: this.gameTime,
      });
    }
  }

  /**
   * Avanza la simulación exactamente un paso fijo (1/60 s).
   */
  stepFixed(dt = FIXED_DT): void {
    if (!this.running) return;

    this.gameTime += dt;

    // 1. Eventos de entrada (botones, toque en pantalla, toque sobre objeto)
    const buttons: ButtonName[] = ['left', 'right', 'up', 'down', 'a', 'b'];
    for (const b of buttons) {
      if (this.input.justPressed[b]) {
        for (let i = 0; i < this.instances.length; i++) {
          const inst = this.instances[i];
          if (!inst.destroyed) {
            this.spawnHatForInstance(inst, 'button', b);
          }
        }
      }
    }

    if (this.input.pointerJustPressed) {
      this.triggerHatAll('tapScreen');
      const tapped = this.pickTopInstanceAt(this.input.pointerX, this.input.pointerY);
      if (tapped) {
        this.spawnHatForInstance(tapped, 'tapSelf');
      }
    }

    // Mensajes pendientes de frames previos
    if (this.pendingMessages.length > 0) {
      const msgs = this.pendingMessages.splice(0);
      for (const msg of msgs) {
        for (let i = 0; i < this.instances.length; i++) {
          const inst = this.instances[i];
          if (!inst.destroyed) {
            this.spawnHatForInstance(inst, 'message', msg, true);
          }
        }
      }
    }

    // Eventos cada frame (singleton por sombrero para evitar apilar si usan esperar)
    this.triggerHatAll('tick', true);

    // 2. Planificador de scripts
    this.scheduler.step(
      this.gameTime,
      () => {
        const b = this.rt.b;
        this.rt.ops = 0;
        return b;
      },
      (err) => {
        this.callbacks.onError?.(err);
      },
    );

    if (this.stoppedByScript) {
      this.stop();
      this.callbacks.onStop?.();
      return;
    }

    // 3. Físicas y comportamientos
    this.rebuildGrid();
    for (let i = 0; i < this.instances.length; i++) {
      const inst = this.instances[i];
      if (!inst.destroyed) {
        stepBehavior(inst, dt, this.input, this.grid, this.project.controls);
        if (inst.say && inst.say.until <= this.gameTime) {
          inst.say = null;
        }
      }
    }

    // 4. Detección de colisiones por flanco (solo si algún tipo tiene eventos de choque)
    this.currOverlaps.clear();
    let anyCollideListener = false;
    for (const s of this.scriptsMap.values()) {
      if (s.collide.length > 0) {
        anyCollideListener = true;
        break;
      }
    }
    if (anyCollideListener) {
      this.rebuildGrid();
      for (let i = 0; i < this.instances.length; i++) {
        const a = this.instances[i];
        if (a.destroyed || !a.visible) continue;
        const aHasCollide = (this.scriptsMap.get(a.typeId)?.collide.length ?? 0) > 0;
        this.grid.queryBox(a.x, a.y, a.width, a.height, this.queryScratch);
        for (let j = 0; j < this.queryScratch.length; j++) {
          const b = this.queryScratch[j];
          if (b.id <= a.id || b.destroyed || !b.visible) continue;
          const bHasCollide = (this.scriptsMap.get(b.typeId)?.collide.length ?? 0) > 0;
          if (!aHasCollide && !bHasCollide) continue;
          if (!aabbOverlap(a, b)) continue;
          const pairKey = a.id * 1_000_000 + b.id;
          this.currOverlaps.add(pairKey);
          if (!this.prevOverlaps.has(pairKey)) {
            if (aHasCollide) this.spawnHatForInstance(a, 'collide', b.typeId, true);
            if (bHasCollide) this.spawnHatForInstance(b, 'collide', a.typeId, true);
          }
        }
      }
    }
    const tmp = this.prevOverlaps;
    this.prevOverlaps = this.currOverlaps;
    this.currOverlaps = tmp;

    // 5. Altas, bajas y cambios de escena diferidos
    this.applyPendingLifecycle();

    // Resetear flancos de entrada del paso actual
    for (const b of buttons) {
      this.input.justPressed[b] = false;
    }
    this.input.pointerJustPressed = false;
  }

  private applyPendingLifecycle(): void {
    if (this.pendingRestart) {
      this.loadScene(this.currentScene.id, false);
      return;
    }
    if (this.pendingSceneId) {
      const next = this.pendingSceneId;
      this.loadScene(next, false);
      return;
    }

    // Limpiar instancias eliminadas
    let write = 0;
    for (let i = 0; i < this.instances.length; i++) {
      const inst = this.instances[i];
      if (!inst.destroyed) {
        this.instances[write++] = inst;
      }
    }
    this.instances.length = write;

    // Crear nuevas instancias
    if (this.pendingSpawns.length > 0) {
      const spawns = this.pendingSpawns.splice(0);
      for (const s of spawns) {
        const t = this.typeMap.get(s.typeId);
        if (!t) continue;
        const created = this.createInstanceInternal(t, s.x, s.y, 0);
        this.spawnHatForInstance(created, 'start');
        this.spawnHatForInstance(created, 'sceneEnter');
      }
    }
  }

  private pickTopInstanceAt(x: number, y: number): RuntimeInstance | null {
    let best: RuntimeInstance | null = null;
    for (let i = 0; i < this.instances.length; i++) {
      const inst = this.instances[i];
      if (inst.destroyed || !inst.visible) continue;
      if (
        x >= inst.x &&
        x <= inst.x + inst.width &&
        y >= inst.y &&
        y <= inst.y + inst.height
      ) {
        if (!best || inst.layer >= best.layer) {
          best = inst;
        }
      }
    }
    return best;
  }

  private createRuntimeApi(): RuntimeApi {
    const engine = this;
    const rt: RuntimeApi = {
      b: '',
      ops: 0,
      g: {},
      gl: {},
      checkLoop() {
        if (++rt.ops > MAX_OPS_PER_FRAME) {
          throw new RuntimeScriptError(
            '¿Bucle o función infinita? Hizo demasiadas repeticiones en un solo cuadro.',
            rt.b,
          );
        }
      },
      num(v) {
        return toNumber(v, rt.b);
      },
      str(v) {
        if (v === null || v === undefined) return '';
        return String(v);
      },
      bool(v) {
        return Boolean(v);
      },
      div(a, b) {
        return safeDivide(a, b, rt.b);
      },
      mod(a, b) {
        return safeModulo(a, b, rt.b);
      },
      rand(min, max) {
        const a = Math.ceil(toNumber(min, rt.b));
        const b = Math.floor(toNumber(max, rt.b));
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        return Math.floor(Math.random() * (hi - lo + 1)) + lo;
      },
      *wait(sec) {
        const s = Math.max(0, toNumber(sec, rt.b));
        if (s <= 0) {
          yield engine.gameTime;
          return;
        }
        const until = engine.gameTime + s;
        while (engine.gameTime < until) {
          yield until;
        }
      },
      sendMessage(msg) {
        if (msg) engine.pendingMessages.push(msg);
      },
      gotoScene(sceneId) {
        if (sceneId && sceneId !== '__none__') {
          engine.pendingSceneId = sceneId;
        }
      },
      restartScene() {
        engine.pendingRestart = true;
      },
      stopAll() {
        engine.stoppedByScript = true;
      },
      gotoXY(inst, x, y) {
        inst.x = toNumber(x, rt.b);
        inst.y = toNumber(y, rt.b);
      },
      moveBy(inst, dx, dy) {
        const nx = toNumber(dx, rt.b);
        const ny = toNumber(dy, rt.b);
        moveAndCollide(inst, nx, ny, engine.grid);
      },
      setVel(inst, vx, vy) {
        inst.vx = toNumber(vx, rt.b);
        inst.vy = toNumber(vy, rt.b);
      },
      stepTowards(inst, steps, targetTypeId) {
        const dist = toNumber(steps, rt.b);
        let best: RuntimeInstance | null = null;
        let bestD2 = Infinity;
        const cx = inst.x + inst.width * 0.5;
        const cy = inst.y + inst.height * 0.5;
        for (let i = 0; i < engine.instances.length; i++) {
          const other = engine.instances[i];
          if (other === inst || other.destroyed || other.typeId !== targetTypeId) continue;
          const ox = other.x + other.width * 0.5;
          const oy = other.y + other.height * 0.5;
          const d2 = (ox - cx) ** 2 + (oy - cy) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = other;
          }
        }
        if (!best || bestD2 === 0) return;
        const d = Math.sqrt(bestD2);
        const dx = ((best.x + best.width * 0.5 - cx) / d) * dist;
        const dy = ((best.y + best.height * 0.5 - cy) / d) * dist;
        if (dx < 0) inst.flipX = true;
        else if (dx > 0) inst.flipX = false;
        moveAndCollide(inst, dx, dy, engine.grid);
      },
      bounceEdges(inst) {
        if (inst.x < 0) {
          inst.x = 0;
          inst.vx = Math.abs(inst.vx);
        } else if (inst.x + inst.width > engine.width) {
          inst.x = engine.width - inst.width;
          inst.vx = -Math.abs(inst.vx);
        }
        if (inst.y < 0) {
          inst.y = 0;
          inst.vy = Math.abs(inst.vy);
        } else if (inst.y + inst.height > engine.height) {
          inst.y = engine.height - inst.height;
          inst.vy = -Math.abs(inst.vy);
        }
      },
      setPlatformer(inst, speed, jump, gravity, useControls) {
        inst.behavior = {
          kind: 'platformer',
          speed: toNumber(speed, rt.b),
          jump: toNumber(jump, rt.b),
          gravity: toNumber(gravity, rt.b),
          useControls: Boolean(useControls),
        };
      },
      setFourDir(inst, speed, useControls) {
        inst.behavior = {
          kind: 'fourDir',
          speed: toNumber(speed, rt.b),
          jump: 0,
          gravity: 0,
          useControls: Boolean(useControls),
        };
      },
      jump(inst) {
        triggerPlatformerJump(inst);
      },
      touching(inst, targetTypeId) {
        if (!inst.visible || inst.destroyed) return false;
        if (targetTypeId === '__edge__') {
          return (
            inst.x <= 0 ||
            inst.y <= 0 ||
            inst.x + inst.width >= engine.width ||
            inst.y + inst.height >= engine.height
          );
        }
        engine.grid.queryBox(inst.x, inst.y, inst.width, inst.height, engine.queryScratch);
        for (let i = 0; i < engine.queryScratch.length; i++) {
          const other = engine.queryScratch[i];
          if (
            other !== inst &&
            !other.destroyed &&
            other.visible &&
            other.typeId === targetTypeId &&
            aabbOverlap(inst, other)
          ) {
            return true;
          }
        }
        return false;
      },
      buttonDown(btn) {
        return Boolean(engine.input.down[btn]);
      },
      distanceTo(inst, targetTypeId) {
        const cx = inst.x + inst.width * 0.5;
        const cy = inst.y + inst.height * 0.5;
        let bestD2 = Infinity;
        for (let i = 0; i < engine.instances.length; i++) {
          const other = engine.instances[i];
          if (other === inst || other.destroyed || other.typeId !== targetTypeId) continue;
          const d2 =
            (other.x + other.width * 0.5 - cx) ** 2 + (other.y + other.height * 0.5 - cy) ** 2;
          if (d2 < bestD2) bestD2 = d2;
        }
        return bestD2 === Infinity ? 9999 : Math.round(Math.sqrt(bestD2));
      },
      tapX() {
        return Math.round(engine.input.pointerX);
      },
      tapY() {
        return Math.round(engine.input.pointerY);
      },
      pointerDown() {
        return engine.input.pointerDown;
      },
      timer() {
        return Math.round((engine.gameTime - engine.timerOrigin) * 100) / 100;
      },
      resetTimer() {
        engine.timerOrigin = engine.gameTime;
      },
      setImage(inst, typeId) {
        if (engine.typeMap.has(typeId)) {
          inst.imageTypeId = typeId;
        }
      },
      say(inst, text, sec) {
        const duration = Math.max(0.1, toNumber(sec, rt.b));
        const txt = String(text ?? '');
        if (!txt) {
          inst.say = null;
        } else {
          inst.say = { text: txt, until: engine.gameTime + duration };
        }
      },
      spawn(typeId, x, y) {
        if (!engine.typeMap.has(typeId)) return;
        engine.pendingSpawns.push({
          typeId,
          x: toNumber(x, rt.b),
          y: toNumber(y, rt.b),
        });
      },
      destroy(inst) {
        inst.destroyed = true;
        engine.scheduler.stopForInstance(inst);
      },
      destroyTouching(inst, targetTypeId) {
        engine.grid.queryBox(inst.x, inst.y, inst.width, inst.height, engine.queryScratch);
        for (let i = 0; i < engine.queryScratch.length; i++) {
          const other = engine.queryScratch[i];
          if (
            other !== inst &&
            !other.destroyed &&
            other.visible &&
            other.typeId === targetTypeId &&
            aabbOverlap(inst, other)
          ) {
            other.destroyed = true;
            engine.scheduler.stopForInstance(other);
          }
        }
      },
      countType(typeId) {
        let count = 0;
        for (let i = 0; i < engine.instances.length; i++) {
          const inst = engine.instances[i];
          if (!inst.destroyed && inst.typeId === typeId) count++;
        }
        return count;
      },
      playSound(soundId) {
        if (soundId && soundId !== '__none__') engine.callbacks.audio?.play(soundId);
      },
      playSoundLoop(soundId) {
        if (soundId && soundId !== '__none__') engine.callbacks.audio?.playLoop(soundId);
      },
      stopSounds() {
        engine.callbacks.audio?.stopAll();
      },
      getVar(inst, key) {
        if (key.startsWith('l:')) {
          const id = key.slice(2);
          return inst.vars.get(id) ?? 0;
        }
        const id = key.startsWith('g:') ? key.slice(2) : key;
        return rt.g[id] ?? 0;
      },
      setVar(inst, key, val) {
        if (key.startsWith('l:')) {
          inst.vars.set(key.slice(2), val);
          return;
        }
        const id = key.startsWith('g:') ? key.slice(2) : key;
        rt.g[id] = val;
      },
      changeVar(inst, key, delta) {
        const cur = toNumber(rt.getVar(inst, key), rt.b);
        const d = toNumber(delta, rt.b);
        rt.setVar(inst, key, cur + d);
      },
      getList(inst, key, listName) {
        if (key.startsWith('l:')) {
          const id = key.slice(2);
          let arr = inst.lists.get(id);
          if (!arr) {
            throw new RuntimeScriptError(`No existe la lista local "${listName}".`, rt.b);
          }
          return arr;
        }
        const id = key.startsWith('g:') ? key.slice(2) : key;
        const arr = rt.gl[id];
        if (!arr) {
          throw new RuntimeScriptError(`No existe la lista "${listName}".`, rt.b);
        }
        return arr;
      },
      listAdd(list, val) {
        list.push(val);
      },
      listDel(list, idx1, name) {
        safeListDelete(list, idx1, name, rt.b);
      },
      listClear(list) {
        list.length = 0;
      },
      listSet(list, idx1, val, name) {
        safeListSet(list, idx1, val, name, rt.b);
      },
      listGet(list, idx1, name) {
        return safeListGet(list, idx1, name, rt.b);
      },
      listHas(list, val) {
        return list.some((item) => String(item) === String(val));
      },
    };
    return rt;
  }
}
