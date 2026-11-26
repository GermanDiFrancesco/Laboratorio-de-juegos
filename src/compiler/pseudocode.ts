import type { ObjectType, Project, SerializedWorkspace } from '../model/types';

interface SerializedBlock {
  id: string;
  type: string;
  fields?: Record<string, unknown>;
  extraState?: { fnId?: string; fnName?: string; params?: string[] };
  inputs?: Record<string, { block?: SerializedBlock; shadow?: SerializedBlock }>;
  next?: { block?: SerializedBlock };
}

function getInputBlock(block: SerializedBlock, name: string): SerializedBlock | undefined {
  const inp = block.inputs?.[name];
  return inp?.block ?? inp?.shadow;
}

function fieldStr(block: SerializedBlock, name: string, fallback = ''): string {
  const v = block.fields?.[name];
  return v === undefined || v === null ? fallback : String(v);
}

function typeName(project: Project, id: string): string {
  if (id === '__edge__') return 'un borde';
  return project.objectTypes.find((t) => t.id === id)?.name ?? id;
}

function sceneName(project: Project, id: string): string {
  return project.scenes.find((s) => s.id === id)?.name ?? id;
}

function soundName(project: Project, id: string): string {
  return project.sounds.find((s) => s.id === id)?.name ?? id;
}

function varName(project: Project, objType: ObjectType, key: string): string {
  if (key.startsWith('g:')) {
    const id = key.slice(2);
    return project.globals.find((v) => v.id === id)?.name ?? key;
  }
  if (key.startsWith('l:')) {
    const id = key.slice(2);
    return objType.locals.find((v) => v.id === id)?.name ?? key;
  }
  return key;
}

function buttonLabel(btn: string): string {
  const map: Record<string, string> = {
    a: 'A',
    b: 'B',
    left: 'Izquierda',
    right: 'Derecha',
    up: 'Arriba',
    down: 'Abajo',
  };
  return map[btn] ?? btn;
}

function exprText(block: SerializedBlock | undefined, project: Project, obj: ObjectType): string {
  if (!block) return '0';
  switch (block.type) {
    case 'math_number':
      return String(block.fields?.NUM ?? 0);
    case 'text':
      return `"${String(block.fields?.TEXT ?? '')}"`;
    case 'lj_bool':
      return fieldStr(block, 'BOOL', 'TRUE') === 'TRUE' ? 'verdadero' : 'falso';
    case 'lj_pos_x':
      return 'x';
    case 'lj_pos_y':
      return 'y';
    case 'lj_vel_x':
      return 'velocidad x';
    case 'lj_vel_y':
      return 'velocidad y';
    case 'lj_beh_onground':
      return 'en el piso';
    case 'lj_sense_touching':
      return `tocando ${typeName(project, fieldStr(block, 'TYPE', '__edge__'))}`;
    case 'lj_sense_button':
      return `botón ${buttonLabel(fieldStr(block, 'BTN', 'a'))} presionado`;
    case 'lj_sense_dist':
      return `distancia a ${typeName(project, fieldStr(block, 'TYPE'))}`;
    case 'lj_sense_tap_x':
      return 'toque x';
    case 'lj_sense_tap_y':
      return 'toque y';
    case 'lj_sense_pointer_down':
      return 'pantalla tocada';
    case 'lj_sense_timer':
      return 'cronómetro';
    case 'lj_random':
      return `azar(${exprText(getInputBlock(block, 'MIN'), project, obj)}, ${exprText(getInputBlock(block, 'MAX'), project, obj)})`;
    case 'lj_obj_count':
      return `cantidad de ${typeName(project, fieldStr(block, 'TYPE'))}`;
    case 'lj_op_math': {
      const ops: Record<string, string> = { ADD: '+', SUB: '-', MUL: '*', DIV: '/', MOD: '%' };
      return `(${exprText(getInputBlock(block, 'A'), project, obj)} ${ops[fieldStr(block, 'OP', 'ADD')] ?? '+'} ${exprText(getInputBlock(block, 'B'), project, obj)})`;
    }
    case 'lj_op_round':
      return `${fieldStr(block, 'OP', 'ROUND').toLowerCase()}(${exprText(getInputBlock(block, 'NUM'), project, obj)})`;
    case 'lj_op_cmp': {
      const ops: Record<string, string> = {
        EQ: '=',
        NEQ: '≠',
        LT: '<',
        LTE: '≤',
        GT: '>',
        GTE: '≥',
      };
      return `(${exprText(getInputBlock(block, 'A'), project, obj)} ${ops[fieldStr(block, 'OP', 'EQ')] ?? '='} ${exprText(getInputBlock(block, 'B'), project, obj)})`;
    }
    case 'lj_op_and':
      return `(${exprText(getInputBlock(block, 'A'), project, obj)} y ${exprText(getInputBlock(block, 'B'), project, obj)})`;
    case 'lj_op_or':
      return `(${exprText(getInputBlock(block, 'A'), project, obj)} o ${exprText(getInputBlock(block, 'B'), project, obj)})`;
    case 'lj_op_not':
      return `no (${exprText(getInputBlock(block, 'A'), project, obj)})`;
    case 'lj_text_join':
      return `unir(${exprText(getInputBlock(block, 'A'), project, obj)}, ${exprText(getInputBlock(block, 'B'), project, obj)})`;
    case 'lj_text_len':
      return `largo(${exprText(getInputBlock(block, 'TEXT'), project, obj)})`;
    case 'lj_text_letter':
      return `letra ${exprText(getInputBlock(block, 'IDX'), project, obj)} de ${exprText(getInputBlock(block, 'TEXT'), project, obj)}`;
    case 'lj_var_get':
      return varName(project, obj, fieldStr(block, 'VAR'));
    case 'lj_list_get':
      return `${varName(project, obj, fieldStr(block, 'LIST'))}[${exprText(getInputBlock(block, 'IDX'), project, obj)}]`;
    case 'lj_list_len':
      return `largo de ${varName(project, obj, fieldStr(block, 'LIST'))}`;
    case 'lj_list_has':
      return `${varName(project, obj, fieldStr(block, 'LIST'))} contiene ${exprText(getInputBlock(block, 'VAL'), project, obj)}`;
    case 'lj_fn_param':
      return fieldStr(block, 'PARAM', 'x');
    case 'lj_fn_call_ret': {
      const fnName =
        obj.functions.find((f) => f.id === block.extraState?.fnId)?.name ??
        block.extraState?.fnName ??
        'función';
      const args = (block.extraState?.params ?? []).map((p, i) =>
        `${p}=${exprText(getInputBlock(block, `ARG_${i}`), project, obj)}`,
      );
      return `${fnName}(${args.join(', ')})`;
    }
    default:
      return '?';
  }
}

function stmtLines(
  block: SerializedBlock,
  project: Project,
  obj: ObjectType,
  indent: string,
): string[] {
  const lines: string[] = [];
  switch (block.type) {
    case 'lj_if':
      lines.push(`${indent}si ${exprText(getInputBlock(block, 'COND'), project, obj)}:`);
      lines.push(...chainLines(getInputBlock(block, 'DO'), project, obj, indent + '    '));
      break;
    case 'lj_if_else':
      lines.push(`${indent}si ${exprText(getInputBlock(block, 'COND'), project, obj)}:`);
      lines.push(...chainLines(getInputBlock(block, 'DO'), project, obj, indent + '    '));
      lines.push(`${indent}si no:`);
      lines.push(...chainLines(getInputBlock(block, 'ELSE'), project, obj, indent + '    '));
      break;
    case 'lj_repeat':
      lines.push(`${indent}repetir ${exprText(getInputBlock(block, 'TIMES'), project, obj)} veces:`);
      lines.push(...chainLines(getInputBlock(block, 'DO'), project, obj, indent + '    '));
      break;
    case 'lj_forever':
      lines.push(`${indent}por siempre:`);
      lines.push(...chainLines(getInputBlock(block, 'DO'), project, obj, indent + '    '));
      break;
    case 'lj_repeat_until':
      lines.push(
        `${indent}repetir hasta que ${exprText(getInputBlock(block, 'COND'), project, obj)}:`,
      );
      lines.push(...chainLines(getInputBlock(block, 'DO'), project, obj, indent + '    '));
      break;
    case 'lj_wait':
      lines.push(`${indent}esperar ${exprText(getInputBlock(block, 'SEC'), project, obj)} segundos`);
      break;
    case 'lj_send_message':
      lines.push(`${indent}enviar mensaje "${fieldStr(block, 'MSG')}"`);
      break;
    case 'lj_goto_scene':
      lines.push(`${indent}ir a escena "${sceneName(project, fieldStr(block, 'SCENE'))}"`);
      break;
    case 'lj_restart_scene':
      lines.push(`${indent}reiniciar escena`);
      break;
    case 'lj_stop_script':
      lines.push(`${indent}detener este script`);
      break;
    case 'lj_stop_all':
      lines.push(`${indent}detener todo`);
      break;
    case 'lj_move_goto':
      lines.push(
        `${indent}ir a (${exprText(getInputBlock(block, 'X'), project, obj)}, ${exprText(getInputBlock(block, 'Y'), project, obj)})`,
      );
      break;
    case 'lj_move_by':
      lines.push(
        `${indent}mover (${exprText(getInputBlock(block, 'DX'), project, obj)}, ${exprText(getInputBlock(block, 'DY'), project, obj)})`,
      );
      break;
    case 'lj_set_vel':
      lines.push(
        `${indent}fijar velocidad (${exprText(getInputBlock(block, 'VX'), project, obj)}, ${exprText(getInputBlock(block, 'VY'), project, obj)})`,
      );
      break;
    case 'lj_set_vx':
      lines.push(`${indent}velocidad x = ${exprText(getInputBlock(block, 'VX'), project, obj)}`);
      break;
    case 'lj_set_vy':
      lines.push(`${indent}velocidad y = ${exprText(getInputBlock(block, 'VY'), project, obj)}`);
      break;
    case 'lj_step_towards':
      lines.push(
        `${indent}acercarse ${exprText(getInputBlock(block, 'STEPS'), project, obj)} px hacia ${typeName(project, fieldStr(block, 'TYPE'))}`,
      );
      break;
    case 'lj_bounce_edges':
      lines.push(`${indent}rebotar en bordes`);
      break;
    case 'lj_beh_platformer':
      lines.push(
        `${indent}hacer plataformero (vel=${exprText(getInputBlock(block, 'SPEED'), project, obj)}, salto=${exprText(getInputBlock(block, 'JUMP'), project, obj)}, gravedad=${exprText(getInputBlock(block, 'GRAV'), project, obj)})`,
      );
      break;
    case 'lj_beh_fourdir':
      lines.push(
        `${indent}mover en 4 direcciones (vel=${exprText(getInputBlock(block, 'SPEED'), project, obj)})`,
      );
      break;
    case 'lj_beh_solid':
      lines.push(`${indent}ser sólido = ${fieldStr(block, 'SOLID', 'TRUE') === 'TRUE' ? 'sí' : 'no'}`);
      break;
    case 'lj_beh_jump':
      lines.push(`${indent}saltar`);
      break;
    case 'lj_sense_reset_timer':
      lines.push(`${indent}reiniciar cronómetro`);
      break;
    case 'lj_looks_show':
      lines.push(`${indent}mostrar`);
      break;
    case 'lj_looks_hide':
      lines.push(`${indent}ocultar`);
      break;
    case 'lj_looks_say':
      lines.push(
        `${indent}decir ${exprText(getInputBlock(block, 'TEXT'), project, obj)} por ${exprText(getInputBlock(block, 'SEC'), project, obj)} seg`,
      );
      break;
    case 'lj_looks_set_image':
      lines.push(`${indent}cambiar imagen a ${typeName(project, fieldStr(block, 'TYPE'))}`);
      break;
    case 'lj_looks_flip':
      lines.push(
        `${indent}mirar hacia ${fieldStr(block, 'FLIP', 'FALSE') === 'TRUE' ? 'izquierda' : 'derecha'}`,
      );
      break;
    case 'lj_looks_scale':
      lines.push(`${indent}tamaño = ${exprText(getInputBlock(block, 'PCT'), project, obj)}%`);
      break;
    case 'lj_looks_layer':
      lines.push(
        `${indent}enviar ${fieldStr(block, 'DIR', 'FRONT') === 'FRONT' ? 'al frente' : 'al fondo'}`,
      );
      break;
    case 'lj_obj_spawn':
      lines.push(
        `${indent}crear ${typeName(project, fieldStr(block, 'TYPE'))} en (${exprText(getInputBlock(block, 'X'), project, obj)}, ${exprText(getInputBlock(block, 'Y'), project, obj)})`,
      );
      break;
    case 'lj_obj_destroy':
      lines.push(`${indent}eliminar este objeto`);
      break;
    case 'lj_obj_destroy_touching':
      lines.push(`${indent}eliminar el ${typeName(project, fieldStr(block, 'TYPE'))} que toca`);
      break;
    case 'lj_sound_play':
      lines.push(`${indent}tocar sonido "${soundName(project, fieldStr(block, 'SOUND'))}"`);
      break;
    case 'lj_sound_loop':
      lines.push(`${indent}tocar en bucle "${soundName(project, fieldStr(block, 'SOUND'))}"`);
      break;
    case 'lj_sound_stop':
      lines.push(`${indent}detener sonidos`);
      break;
    case 'lj_var_set':
      lines.push(
        `${indent}${varName(project, obj, fieldStr(block, 'VAR'))} = ${exprText(getInputBlock(block, 'VAL'), project, obj)}`,
      );
      break;
    case 'lj_var_change':
      lines.push(
        `${indent}cambiar ${varName(project, obj, fieldStr(block, 'VAR'))} en ${exprText(getInputBlock(block, 'DELTA'), project, obj)}`,
      );
      break;
    case 'lj_list_add':
      lines.push(
        `${indent}agregar ${exprText(getInputBlock(block, 'VAL'), project, obj)} a ${varName(project, obj, fieldStr(block, 'LIST'))}`,
      );
      break;
    case 'lj_list_del':
      lines.push(
        `${indent}borrar #${exprText(getInputBlock(block, 'IDX'), project, obj)} de ${varName(project, obj, fieldStr(block, 'LIST'))}`,
      );
      break;
    case 'lj_list_clear':
      lines.push(`${indent}vaciar ${varName(project, obj, fieldStr(block, 'LIST'))}`);
      break;
    case 'lj_list_set':
      lines.push(
        `${indent}${varName(project, obj, fieldStr(block, 'LIST'))}[${exprText(getInputBlock(block, 'IDX'), project, obj)}] = ${exprText(getInputBlock(block, 'VAL'), project, obj)}`,
      );
      break;
    case 'lj_fn_call': {
      const fnName =
        obj.functions.find((f) => f.id === block.extraState?.fnId)?.name ??
        block.extraState?.fnName ??
        'función';
      const args = (block.extraState?.params ?? []).map((p, i) =>
        `${p}=${exprText(getInputBlock(block, `ARG_${i}`), project, obj)}`,
      );
      lines.push(`${indent}${fnName}(${args.join(', ')})`);
      break;
    }
    case 'lj_fn_return':
      lines.push(`${indent}devolver ${exprText(getInputBlock(block, 'VAL'), project, obj)}`);
      break;
  }
  return lines;
}

function chainLines(
  start: SerializedBlock | undefined,
  project: Project,
  obj: ObjectType,
  indent: string,
): string[] {
  const out: string[] = [];
  let cur = start;
  while (cur) {
    out.push(...stmtLines(cur, project, obj, indent));
    cur = cur.next?.block;
  }
  return out;
}

function hatHeader(block: SerializedBlock, project: Project, obj: ObjectType): string | null {
  switch (block.type) {
    case 'lj_event_start':
      return 'al iniciar:';
    case 'lj_event_scene_enter':
      return 'al entrar a la escena:';
    case 'lj_event_tick':
      return 'en cada cuadro:';
    case 'lj_event_tap_self':
      return 'al tocar este objeto:';
    case 'lj_event_tap_screen':
      return 'al tocar la pantalla:';
    case 'lj_event_button':
      return `al presionar ${buttonLabel(fieldStr(block, 'BTN', 'a'))}:`;
    case 'lj_event_collide':
      return `al chocar con ${typeName(project, fieldStr(block, 'TYPE'))}:`;
    case 'lj_event_message':
      return `al recibir mensaje "${fieldStr(block, 'MSG')}":`;
    case 'lj_fn_def': {
      const fn = obj.functions.find((f) => f.id === fieldStr(block, 'FN'));
      return `función ${fn ? `${fn.name}(${fn.params.join(', ')})` : 'sin nombre'}:`;
    }
    default:
      return null;
  }
}

export function generatePseudocode(project: Project, obj: ObjectType): string {
  const ws = obj.blocks as SerializedWorkspace | null;
  const blocksNode = (ws as { blocks?: { blocks?: SerializedBlock[] } } | null)?.blocks;
  const top = blocksNode?.blocks ?? [];
  if (top.length === 0) {
    return '// Este objeto todavía no tiene bloques.\n// Arrastrá un bloque de "Eventos" para empezar.';
  }

  const sections: string[] = [];
  for (const b of top) {
    const header = hatHeader(b, project, obj);
    if (!header) continue;
    const bodyStart = b.type === 'lj_fn_def' ? getInputBlock(b, 'BODY') : b.next?.block;
    const bodyLines = chainLines(bodyStart, project, obj, '    ');
    if (bodyLines.length === 0) {
      sections.push(`${header}\n    (vacío)`);
    } else {
      sections.push(`${header}\n${bodyLines.join('\n')}`);
    }
  }

  return sections.length > 0
    ? sections.join('\n\n')
    : '// Hay bloques sueltos sin un evento arriba (por ejemplo "al iniciar").';
}
