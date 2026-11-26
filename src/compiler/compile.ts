import type { ObjectType, Project, SerializedWorkspace } from '../model/types';
import type { CompiledHatEntry, CompiledObjectScripts, RuntimeApi } from '../runtime/engine';
import type { RuntimeInstance } from '../runtime/instance';

interface SerializedBlock {
  id: string;
  type: string;
  fields?: Record<string, unknown>;
  extraState?: { fnId?: string; fnName?: string; params?: string[] };
  inputs?: Record<string, { block?: SerializedBlock; shadow?: SerializedBlock }>;
  next?: { block?: SerializedBlock };
}

interface CompileContext {
  project: Project;
  objType: ObjectType;
  fnParamMap: Map<string, string[]>;
}

const HAT_TYPES = new Set([
  'lj_event_start',
  'lj_event_scene_enter',
  'lj_event_tick',
  'lj_event_tap_self',
  'lj_event_tap_screen',
  'lj_event_button',
  'lj_event_collide',
  'lj_event_message',
]);

function safeFnIdent(id: string): string {
  return 'fn_' + id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function getInputBlock(block: SerializedBlock, name: string): SerializedBlock | undefined {
  const inp = block.inputs?.[name];
  return inp?.block ?? inp?.shadow;
}

function fieldStr(block: SerializedBlock, name: string, fallback = ''): string {
  const v = block.fields?.[name];
  return v === undefined || v === null ? fallback : String(v);
}

function compileExpr(block: SerializedBlock | undefined, cctx: CompileContext): string {
  if (!block) return '0';
  switch (block.type) {
    case 'math_number':
      return String(Number(block.fields?.NUM ?? 0) || 0);
    case 'text':
      return JSON.stringify(String(block.fields?.TEXT ?? ''));
    case 'lj_bool':
      return fieldStr(block, 'BOOL', 'TRUE') === 'TRUE' ? 'true' : 'false';
    case 'lj_pos_x':
      return 'Math.round(self.x)';
    case 'lj_pos_y':
      return 'Math.round(self.y)';
    case 'lj_vel_x':
      return 'Math.round(self.vx)';
    case 'lj_vel_y':
      return 'Math.round(self.vy)';
    case 'lj_beh_onground':
      return 'self.onGround';
    case 'lj_sense_touching':
      return `rt.touching(self, ${JSON.stringify(fieldStr(block, 'TYPE', '__edge__'))})`;
    case 'lj_sense_button':
      return `rt.buttonDown(${JSON.stringify(fieldStr(block, 'BTN', 'a'))})`;
    case 'lj_sense_dist':
      return `rt.distanceTo(self, ${JSON.stringify(fieldStr(block, 'TYPE', '__none__'))})`;
    case 'lj_sense_tap_x':
      return 'rt.tapX()';
    case 'lj_sense_tap_y':
      return 'rt.tapY()';
    case 'lj_sense_pointer_down':
      return 'rt.pointerDown()';
    case 'lj_sense_timer':
      return 'rt.timer()';
    case 'lj_random': {
      const lo = compileExpr(getInputBlock(block, 'MIN'), cctx);
      const hi = compileExpr(getInputBlock(block, 'MAX'), cctx);
      return `rt.rand(${lo}, ${hi})`;
    }
    case 'lj_obj_count':
      return `rt.countType(${JSON.stringify(fieldStr(block, 'TYPE', '__none__'))})`;
    case 'lj_op_math': {
      const a = compileExpr(getInputBlock(block, 'A'), cctx);
      const b = compileExpr(getInputBlock(block, 'B'), cctx);
      const op = fieldStr(block, 'OP', 'ADD');
      if (op === 'DIV') return `rt.div(${a}, ${b})`;
      if (op === 'MOD') return `rt.mod(${a}, ${b})`;
      const sym = op === 'SUB' ? '-' : op === 'MUL' ? '*' : '+';
      return `(rt.num(${a}) ${sym} rt.num(${b}))`;
    }
    case 'lj_op_round': {
      const n = `rt.num(${compileExpr(getInputBlock(block, 'NUM'), cctx)})`;
      const op = fieldStr(block, 'OP', 'ROUND');
      if (op === 'FLOOR') return `Math.floor(${n})`;
      if (op === 'CEIL') return `Math.ceil(${n})`;
      if (op === 'ABS') return `Math.abs(${n})`;
      if (op === 'SQRT') return `Math.sqrt(Math.max(0, ${n}))`;
      return `Math.round(${n})`;
    }
    case 'lj_op_cmp': {
      const a = compileExpr(getInputBlock(block, 'A'), cctx);
      const b = compileExpr(getInputBlock(block, 'B'), cctx);
      const op = fieldStr(block, 'OP', 'EQ');
      if (op === 'EQ') return `(${a} == ${b})`;
      if (op === 'NEQ') return `(${a} != ${b})`;
      const sym = op === 'LT' ? '<' : op === 'LTE' ? '<=' : op === 'GT' ? '>' : '>=';
      return `(rt.num(${a}) ${sym} rt.num(${b}))`;
    }
    case 'lj_op_and':
      return `(Boolean(${compileExpr(getInputBlock(block, 'A'), cctx)}) && Boolean(${compileExpr(getInputBlock(block, 'B'), cctx)}))`;
    case 'lj_op_or':
      return `(Boolean(${compileExpr(getInputBlock(block, 'A'), cctx)}) || Boolean(${compileExpr(getInputBlock(block, 'B'), cctx)}))`;
    case 'lj_op_not':
      return `(!Boolean(${compileExpr(getInputBlock(block, 'A'), cctx)}))`;
    case 'lj_text_join': {
      const a = compileExpr(getInputBlock(block, 'A'), cctx);
      const b = compileExpr(getInputBlock(block, 'B'), cctx);
      return `(rt.str(${a}) + rt.str(${b}))`;
    }
    case 'lj_text_len':
      return `rt.str(${compileExpr(getInputBlock(block, 'TEXT'), cctx)}).length`;
    case 'lj_text_letter': {
      const idx = compileExpr(getInputBlock(block, 'IDX'), cctx);
      const txt = compileExpr(getInputBlock(block, 'TEXT'), cctx);
      return `(rt.str(${txt}).charAt(Math.max(0, Math.floor(rt.num(${idx})) - 1)))`;
    }
    case 'lj_var_get':
      return `rt.getVar(self, ${JSON.stringify(fieldStr(block, 'VAR', '__none__'))})`;
    case 'lj_list_get': {
      const key = fieldStr(block, 'LIST', '__none__');
      const idx = compileExpr(getInputBlock(block, 'IDX'), cctx);
      return `rt.listGet(rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}), ${idx}, ${JSON.stringify(key)})`;
    }
    case 'lj_list_len': {
      const key = fieldStr(block, 'LIST', '__none__');
      return `rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}).length`;
    }
    case 'lj_list_has': {
      const key = fieldStr(block, 'LIST', '__none__');
      const val = compileExpr(getInputBlock(block, 'VAL'), cctx);
      return `rt.listHas(rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}), ${val})`;
    }
    case 'lj_fn_param': {
      const pName = fieldStr(block, 'PARAM', 'x');
      return `(params[${JSON.stringify(pName)}] ?? 0)`;
    }
    case 'lj_fn_call_ret':
      return compileFnCallExpr(block, cctx);
    default:
      return '0';
  }
}

function compileFnCallExpr(block: SerializedBlock, cctx: CompileContext): string {
  const fnId = block.extraState?.fnId ?? '__none__';
  if (fnId === '__none__') return '0';
  const paramNames = cctx.fnParamMap.get(fnId) ?? block.extraState?.params ?? [];
  const entries = paramNames.map((p, idx) => {
    const argExpr = compileExpr(getInputBlock(block, `ARG_${idx}`), cctx);
    return `${JSON.stringify(p)}: (${argExpr})`;
  });
  return `(yield* fns[${JSON.stringify(safeFnIdent(fnId))}](self, rt, { ${entries.join(', ')} }))`;
}

function compileStatement(block: SerializedBlock, cctx: CompileContext, indent: string): string {
  const bPrefix = `${indent}rt.b = ${JSON.stringify(block.id)};\n`;
  let body = '';

  switch (block.type) {
    case 'lj_if': {
      const cond = compileExpr(getInputBlock(block, 'COND'), cctx);
      const doCode = compileChain(getInputBlock(block, 'DO'), cctx, indent + '  ');
      body = `${indent}if (${cond}) {\n${doCode}${indent}}\n`;
      break;
    }
    case 'lj_if_else': {
      const cond = compileExpr(getInputBlock(block, 'COND'), cctx);
      const doCode = compileChain(getInputBlock(block, 'DO'), cctx, indent + '  ');
      const elseCode = compileChain(getInputBlock(block, 'ELSE'), cctx, indent + '  ');
      body = `${indent}if (${cond}) {\n${doCode}${indent}} else {\n${elseCode}${indent}}\n`;
      break;
    }
    case 'lj_repeat': {
      const times = compileExpr(getInputBlock(block, 'TIMES'), cctx);
      const doCode = compileChain(getInputBlock(block, 'DO'), cctx, indent + '  ');
      body = `${indent}for (let _i = 0, _n = Math.floor(rt.num(${times})); _i < _n; _i++) {\n${indent}  rt.checkLoop();\n${doCode}${indent}}\n`;
      break;
    }
    case 'lj_forever': {
      const doCode = compileChain(getInputBlock(block, 'DO'), cctx, indent + '  ');
      body = `${indent}while (true) {\n${indent}  rt.checkLoop();\n${doCode}${indent}  yield;\n${indent}}\n`;
      break;
    }
    case 'lj_repeat_until': {
      const cond = compileExpr(getInputBlock(block, 'COND'), cctx);
      const doCode = compileChain(getInputBlock(block, 'DO'), cctx, indent + '  ');
      body = `${indent}while (!(${cond})) {\n${indent}  rt.checkLoop();\n${doCode}${indent}  yield;\n${indent}}\n`;
      break;
    }
    case 'lj_wait': {
      const sec = compileExpr(getInputBlock(block, 'SEC'), cctx);
      body = `${indent}yield* rt.wait(${sec});\n`;
      break;
    }
    case 'lj_send_message':
      body = `${indent}rt.sendMessage(${JSON.stringify(fieldStr(block, 'MSG', ''))});\n`;
      break;
    case 'lj_goto_scene':
      body = `${indent}rt.gotoScene(${JSON.stringify(fieldStr(block, 'SCENE', '__none__'))});\n`;
      break;
    case 'lj_restart_scene':
      body = `${indent}rt.restartScene();\n`;
      break;
    case 'lj_stop_script':
      body = `${indent}return;\n`;
      break;
    case 'lj_stop_all':
      body = `${indent}rt.stopAll(); return;\n`;
      break;
    case 'lj_move_goto': {
      const x = compileExpr(getInputBlock(block, 'X'), cctx);
      const y = compileExpr(getInputBlock(block, 'Y'), cctx);
      body = `${indent}rt.gotoXY(self, ${x}, ${y});\n`;
      break;
    }
    case 'lj_move_by': {
      const dx = compileExpr(getInputBlock(block, 'DX'), cctx);
      const dy = compileExpr(getInputBlock(block, 'DY'), cctx);
      body = `${indent}rt.moveBy(self, ${dx}, ${dy});\n`;
      break;
    }
    case 'lj_set_vel': {
      const vx = compileExpr(getInputBlock(block, 'VX'), cctx);
      const vy = compileExpr(getInputBlock(block, 'VY'), cctx);
      body = `${indent}rt.setVel(self, ${vx}, ${vy});\n`;
      break;
    }
    case 'lj_set_vx': {
      const vx = compileExpr(getInputBlock(block, 'VX'), cctx);
      body = `${indent}self.vx = rt.num(${vx});\n`;
      break;
    }
    case 'lj_set_vy': {
      const vy = compileExpr(getInputBlock(block, 'VY'), cctx);
      body = `${indent}self.vy = rt.num(${vy});\n`;
      break;
    }
    case 'lj_step_towards': {
      const steps = compileExpr(getInputBlock(block, 'STEPS'), cctx);
      const typeId = JSON.stringify(fieldStr(block, 'TYPE', '__none__'));
      body = `${indent}rt.stepTowards(self, ${steps}, ${typeId});\n`;
      break;
    }
    case 'lj_bounce_edges':
      body = `${indent}rt.bounceEdges(self);\n`;
      break;
    case 'lj_beh_platformer': {
      const s = compileExpr(getInputBlock(block, 'SPEED'), cctx);
      const j = compileExpr(getInputBlock(block, 'JUMP'), cctx);
      const g = compileExpr(getInputBlock(block, 'GRAV'), cctx);
      const c = fieldStr(block, 'CONTROLS', 'TRUE') === 'TRUE';
      body = `${indent}rt.setPlatformer(self, ${s}, ${j}, ${g}, ${c});\n`;
      break;
    }
    case 'lj_beh_fourdir': {
      const s = compileExpr(getInputBlock(block, 'SPEED'), cctx);
      const c = fieldStr(block, 'CONTROLS', 'TRUE') === 'TRUE';
      body = `${indent}rt.setFourDir(self, ${s}, ${c});\n`;
      break;
    }
    case 'lj_beh_solid':
      body = `${indent}self.solid = ${fieldStr(block, 'SOLID', 'TRUE') === 'TRUE'};\n`;
      break;
    case 'lj_beh_jump':
      body = `${indent}rt.jump(self);\n`;
      break;
    case 'lj_sense_reset_timer':
      body = `${indent}rt.resetTimer();\n`;
      break;
    case 'lj_looks_show':
      body = `${indent}self.visible = true;\n`;
      break;
    case 'lj_looks_hide':
      body = `${indent}self.visible = false;\n`;
      break;
    case 'lj_looks_say': {
      const text = compileExpr(getInputBlock(block, 'TEXT'), cctx);
      const sec = compileExpr(getInputBlock(block, 'SEC'), cctx);
      body = `${indent}rt.say(self, ${text}, ${sec});\n`;
      break;
    }
    case 'lj_looks_set_image':
      body = `${indent}rt.setImage(self, ${JSON.stringify(fieldStr(block, 'TYPE', '__none__'))});\n`;
      break;
    case 'lj_looks_flip':
      body = `${indent}self.flipX = ${fieldStr(block, 'FLIP', 'FALSE') === 'TRUE'};\n`;
      break;
    case 'lj_looks_scale': {
      const pct = compileExpr(getInputBlock(block, 'PCT'), cctx);
      body = `${indent}self.scale = Math.max(0.25, Math.min(4, rt.num(${pct}) / 100));\n`;
      break;
    }
    case 'lj_looks_layer':
      body =
        fieldStr(block, 'DIR', 'FRONT') === 'FRONT'
          ? `${indent}self.layer += 10;\n`
          : `${indent}self.layer -= 10;\n`;
      break;
    case 'lj_obj_spawn': {
      const typeId = JSON.stringify(fieldStr(block, 'TYPE', '__none__'));
      const x = compileExpr(getInputBlock(block, 'X'), cctx);
      const y = compileExpr(getInputBlock(block, 'Y'), cctx);
      body = `${indent}rt.spawn(${typeId}, ${x}, ${y});\n`;
      break;
    }
    case 'lj_obj_destroy':
      body = `${indent}rt.destroy(self); return;\n`;
      break;
    case 'lj_obj_destroy_touching':
      body = `${indent}rt.destroyTouching(self, ${JSON.stringify(fieldStr(block, 'TYPE', '__none__'))});\n`;
      break;
    case 'lj_sound_play':
      body = `${indent}rt.playSound(${JSON.stringify(fieldStr(block, 'SOUND', '__none__'))});\n`;
      break;
    case 'lj_sound_loop':
      body = `${indent}rt.playSoundLoop(${JSON.stringify(fieldStr(block, 'SOUND', '__none__'))});\n`;
      break;
    case 'lj_sound_stop':
      body = `${indent}rt.stopSounds();\n`;
      break;
    case 'lj_var_set': {
      const key = JSON.stringify(fieldStr(block, 'VAR', '__none__'));
      const val = compileExpr(getInputBlock(block, 'VAL'), cctx);
      body = `${indent}rt.setVar(self, ${key}, ${val});\n`;
      break;
    }
    case 'lj_var_change': {
      const key = JSON.stringify(fieldStr(block, 'VAR', '__none__'));
      const delta = compileExpr(getInputBlock(block, 'DELTA'), cctx);
      body = `${indent}rt.changeVar(self, ${key}, ${delta});\n`;
      break;
    }
    case 'lj_list_add': {
      const key = fieldStr(block, 'LIST', '__none__');
      const val = compileExpr(getInputBlock(block, 'VAL'), cctx);
      body = `${indent}rt.listAdd(rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}), ${val});\n`;
      break;
    }
    case 'lj_list_del': {
      const key = fieldStr(block, 'LIST', '__none__');
      const idx = compileExpr(getInputBlock(block, 'IDX'), cctx);
      body = `${indent}rt.listDel(rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}), ${idx}, ${JSON.stringify(key)});\n`;
      break;
    }
    case 'lj_list_clear': {
      const key = fieldStr(block, 'LIST', '__none__');
      body = `${indent}rt.listClear(rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}));\n`;
      break;
    }
    case 'lj_list_set': {
      const key = fieldStr(block, 'LIST', '__none__');
      const idx = compileExpr(getInputBlock(block, 'IDX'), cctx);
      const val = compileExpr(getInputBlock(block, 'VAL'), cctx);
      body = `${indent}rt.listSet(rt.getList(self, ${JSON.stringify(key)}, ${JSON.stringify(key)}), ${idx}, ${val}, ${JSON.stringify(key)});\n`;
      break;
    }
    case 'lj_fn_call':
      body = `${indent}${compileFnCallExpr(block, cctx)};\n`;
      break;
    case 'lj_fn_return': {
      const val = compileExpr(getInputBlock(block, 'VAL'), cctx);
      body = `${indent}return (${val});\n`;
      break;
    }
    default:
      body = '';
  }

  return bPrefix + body;
}

function compileChain(start: SerializedBlock | undefined, cctx: CompileContext, indent: string): string {
  let code = '';
  let cur = start;
  while (cur) {
    code += compileStatement(cur, cctx, indent);
    cur = cur.next?.block;
  }
  return code;
}

function extractTopBlocks(ws: SerializedWorkspace | null): SerializedBlock[] {
  if (!ws || typeof ws !== 'object') return [];
  const blocksNode = (ws as { blocks?: { blocks?: SerializedBlock[] } }).blocks;
  if (!blocksNode || !Array.isArray(blocksNode.blocks)) return [];
  return blocksNode.blocks;
}

export function compileObjectType(project: Project, objType: ObjectType): CompiledObjectScripts {
  const empty: CompiledObjectScripts = {
    start: [],
    sceneEnter: [],
    tick: [],
    tapSelf: [],
    tapScreen: [],
    button: [],
    collide: [],
    message: [],
  };

  const topBlocks = extractTopBlocks(objType.blocks);
  if (topBlocks.length === 0) return empty;

  const fnParamMap = new Map<string, string[]>();
  for (const fn of objType.functions) {
    fnParamMap.set(fn.id, fn.params);
  }
  const cctx: CompileContext = { project, objType, fnParamMap };

  // 1. Compilar funciones propias
  const fnDefsSource: string[] = [];
  for (const b of topBlocks) {
    if (b.type !== 'lj_fn_def') continue;
    const fnId = fieldStr(b, 'FN', '__none__');
    if (fnId === '__none__') continue;
    const ident = safeFnIdent(fnId);
    const bodyCode = compileChain(getInputBlock(b, 'BODY'), cctx, '    ');
    fnDefsSource.push(
      `  fns[${JSON.stringify(ident)}] = function*(self, rt, params) {\n    rt.checkLoop();\n${bodyCode}    return 0;\n  };`,
    );
  }

  // 2. Compilar sombreros de eventos
  const hatMeta: Array<{
    bucket: keyof CompiledObjectScripts;
    blockId: string;
    arg?: string;
    body: string;
  }> = [];

  for (const b of topBlocks) {
    if (!HAT_TYPES.has(b.type)) continue;
    const body = compileChain(b.next?.block, cctx, '  ');
    switch (b.type) {
      case 'lj_event_start':
        hatMeta.push({ bucket: 'start', blockId: b.id, body });
        break;
      case 'lj_event_scene_enter':
        hatMeta.push({ bucket: 'sceneEnter', blockId: b.id, body });
        break;
      case 'lj_event_tick':
        hatMeta.push({ bucket: 'tick', blockId: b.id, body });
        break;
      case 'lj_event_tap_self':
        hatMeta.push({ bucket: 'tapSelf', blockId: b.id, body });
        break;
      case 'lj_event_tap_screen':
        hatMeta.push({ bucket: 'tapScreen', blockId: b.id, body });
        break;
      case 'lj_event_button':
        hatMeta.push({ bucket: 'button', blockId: b.id, arg: fieldStr(b, 'BTN', 'a'), body });
        break;
      case 'lj_event_collide':
        hatMeta.push({
          bucket: 'collide',
          blockId: b.id,
          arg: fieldStr(b, 'TYPE', '__none__'),
          body,
        });
        break;
      case 'lj_event_message':
        hatMeta.push({ bucket: 'message', blockId: b.id, arg: fieldStr(b, 'MSG', ''), body });
        break;
    }
  }

  const hatsSource = hatMeta.map(
    (h, idx) => `  hats[${idx}] = function*(self, rt) {\n${h.body}  };`,
  );

  const factorySource = `
    const fns = {};
    const hats = [];
    ${fnDefsSource.join('\n')}
    ${hatsSource.join('\n')}
    return hats;
  `;

  // Compila una sola vez al tocar ▶ Jugar
  const build = new Function(factorySource) as () => Array<
    (self: RuntimeInstance, rt: RuntimeApi) => Generator<unknown, void, unknown>
  >;
  const compiledFns = build();

  for (let i = 0; i < hatMeta.length; i++) {
    const meta = hatMeta[i];
    const entry: CompiledHatEntry = {
      blockId: meta.blockId,
      fn: compiledFns[i],
      arg: meta.arg,
    };
    empty[meta.bucket].push(entry);
  }

  return empty;
}

export function compileProject(project: Project): Map<string, CompiledObjectScripts> {
  const map = new Map<string, CompiledObjectScripts>();
  for (const objType of project.objectTypes) {
    map.set(objType.id, compileObjectType(project, objType));
  }
  return map;
}
