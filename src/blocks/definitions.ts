import * as Blockly from 'blockly';
import * as Es from 'blockly/msg/es';
import type { FunctionDef, ObjectType, Project, VarDef } from '../model/types';

export interface BlockContext {
  project: Project | null;
  currentObject: ObjectType | null;
}

const ctx: BlockContext = {
  project: null,
  currentObject: null,
};

export function setBlockContext(project: Project | null, currentObject: ObjectType | null): void {
  ctx.project = project;
  ctx.currentObject = currentObject;
}

export function getBlockContext(): BlockContext {
  return ctx;
}

export const CATEGORY_COLORS = {
  events: '#e5a000',
  control: '#e67e22',
  motion: '#3b82f6',
  behavior: '#10b981',
  sensing: '#06b6d4',
  looks: '#8b5cf6',
  objects: '#d946ef',
  sound: '#ec4899',
  operators: '#22c55e',
  variables: '#f97316',
  lists: '#ef4444',
  functions: '#f43f5e',
} as const;

type DropdownOption = [string, string];

function objectOptions(includeSelf = false): DropdownOption[] {
  const opts: DropdownOption[] = [];
  if (includeSelf) {
    opts.push(['este objeto', '__self__']);
  }
  const types = ctx.project?.objectTypes ?? [];
  for (const t of types) {
    opts.push([t.name, t.id]);
  }
  if (opts.length === 0) opts.push(['(ninguno)', '__none__']);
  return opts;
}

function touchingOptions(): DropdownOption[] {
  const opts: DropdownOption[] = [['un borde', '__edge__']];
  for (const t of ctx.project?.objectTypes ?? []) {
    opts.push([t.name, t.id]);
  }
  return opts;
}

function sceneOptions(): DropdownOption[] {
  const scenes = ctx.project?.scenes ?? [];
  if (scenes.length === 0) return [['(ninguna)', '__none__']];
  return scenes.map((s) => [s.name, s.id]);
}

function soundOptions(): DropdownOption[] {
  const sounds = ctx.project?.sounds ?? [];
  if (sounds.length === 0) return [['(sin sonidos)', '__none__']];
  return sounds.map((s) => [s.name, s.id]);
}

function messageOptions(): DropdownOption[] {
  const msgs = ctx.project?.messages ?? [];
  if (msgs.length === 0) return [['inicio', 'inicio']];
  return msgs.map((m) => [m, m]);
}

function allVars(kind: 'var' | 'list'): Array<{ key: string; label: string; def: VarDef }> {
  const out: Array<{ key: string; label: string; def: VarDef }> = [];
  for (const v of ctx.project?.globals ?? []) {
    if (v.kind === kind) out.push({ key: `g:${v.id}`, label: `🌐 ${v.name}`, def: v });
  }
  for (const v of ctx.currentObject?.locals ?? []) {
    if (v.kind === kind) out.push({ key: `l:${v.id}`, label: `📦 ${v.name}`, def: v });
  }
  return out;
}

function varOptions(kind: 'var' | 'list'): DropdownOption[] {
  const vars = allVars(kind);
  if (vars.length === 0) return [['(creá una)', '__none__']];
  return vars.map((v) => [v.label, v.key]);
}

function buttonOptions(): DropdownOption[] {
  return [
    ['Botón A (Salto/Acción)', 'a'],
    ['Botón B', 'b'],
    ['Izquierda ◀', 'left'],
    ['Derecha ▶', 'right'],
    ['Arriba ▲', 'up'],
    ['Abajo ▼', 'down'],
  ];
}

function functionOptions(): DropdownOption[] {
  const fns = ctx.currentObject?.functions ?? [];
  if (fns.length === 0) return [['(sin funciones)', '__none__']];
  return fns.map((f) => [f.name, f.id]);
}

function paramOptions(): DropdownOption[] {
  const set = new Set<string>();
  for (const f of ctx.currentObject?.functions ?? []) {
    for (const p of f.params) set.add(p);
  }
  if (set.size === 0) return [['x', 'x']];
  return Array.from(set).map((p) => [p, p]);
}

function safeDropdown(gen: () => DropdownOption[]): Blockly.FieldDropdown {
  return new Blockly.FieldDropdown(() => gen());
}

let registered = false;

export function registerBlocks(): void {
  if (registered) return;
  registered = true;

  Blockly.setLocale(Es as unknown as Record<string, string>);

  // ============== EVENTOS ==============
  Blockly.Blocks['lj_event_start'] = {
    init() {
      this.appendDummyInput().appendField('🏁 al iniciar el juego');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_scene_enter'] = {
    init() {
      this.appendDummyInput().appendField('🗺️ al entrar a la escena');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_tick'] = {
    init() {
      this.appendDummyInput().appendField('⏱️ en cada cuadro');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_tap_self'] = {
    init() {
      this.appendDummyInput().appendField('👆 al tocar este objeto');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_tap_screen'] = {
    init() {
      this.appendDummyInput().appendField('📱 al tocar la pantalla');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_button'] = {
    init() {
      this.appendDummyInput()
        .appendField('🎮 al presionar')
        .appendField(safeDropdown(buttonOptions), 'BTN');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_collide'] = {
    init() {
      this.appendDummyInput()
        .appendField('💥 al chocar con')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  Blockly.Blocks['lj_event_message'] = {
    init() {
      this.appendDummyInput()
        .appendField('📩 al recibir mensaje')
        .appendField(safeDropdown(messageOptions), 'MSG');
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.events);
    },
  };

  // ============== CONTROL ==============
  Blockly.Blocks['lj_if'] = {
    init() {
      this.appendValueInput('COND').setCheck('Boolean').appendField('si');
      this.appendDummyInput().appendField('entonces');
      this.appendStatementInput('DO');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_if_else'] = {
    init() {
      this.appendValueInput('COND').setCheck('Boolean').appendField('si');
      this.appendDummyInput().appendField('entonces');
      this.appendStatementInput('DO');
      this.appendDummyInput().appendField('si no');
      this.appendStatementInput('ELSE');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_repeat'] = {
    init() {
      this.appendValueInput('TIMES').setCheck('Number').appendField('repetir');
      this.appendDummyInput().appendField('veces (al instante)');
      this.appendStatementInput('DO');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_forever'] = {
    init() {
      this.appendDummyInput().appendField('por siempre (cada cuadro)');
      this.appendStatementInput('DO');
      this.setPreviousStatement(true, null);
      this.setNextStatement(false, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_repeat_until'] = {
    init() {
      this.appendValueInput('COND').setCheck('Boolean').appendField('repetir hasta que');
      this.appendStatementInput('DO');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_wait'] = {
    init() {
      this.appendValueInput('SEC').setCheck('Number').appendField('esperar');
      this.appendDummyInput().appendField('segundos');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_send_message'] = {
    init() {
      this.appendDummyInput()
        .appendField('enviar mensaje')
        .appendField(safeDropdown(messageOptions), 'MSG');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_goto_scene'] = {
    init() {
      this.appendDummyInput()
        .appendField('ir a escena')
        .appendField(safeDropdown(sceneOptions), 'SCENE');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_restart_scene'] = {
    init() {
      this.appendDummyInput().appendField('reiniciar esta escena');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_stop_script'] = {
    init() {
      this.appendDummyInput().appendField('detener este script');
      this.setPreviousStatement(true, null);
      this.setNextStatement(false, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  Blockly.Blocks['lj_stop_all'] = {
    init() {
      this.appendDummyInput().appendField('detener todo el juego');
      this.setPreviousStatement(true, null);
      this.setNextStatement(false, null);
      this.setColour(CATEGORY_COLORS.control);
    },
  };

  // ============== MOVIMIENTO ==============
  Blockly.Blocks['lj_move_goto'] = {
    init() {
      this.appendValueInput('X').setCheck('Number').appendField('ir a x:');
      this.appendValueInput('Y').setCheck('Number').appendField('y:');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_move_by'] = {
    init() {
      this.appendValueInput('DX').setCheck('Number').appendField('mover x:');
      this.appendValueInput('DY').setCheck('Number').appendField('y:');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_set_vel'] = {
    init() {
      this.appendValueInput('VX').setCheck('Number').appendField('fijar velocidad x:');
      this.appendValueInput('VY').setCheck('Number').appendField('y:');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_set_vx'] = {
    init() {
      this.appendValueInput('VX').setCheck('Number').appendField('fijar velocidad horizontal:');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_set_vy'] = {
    init() {
      this.appendValueInput('VY').setCheck('Number').appendField('fijar velocidad vertical:');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_step_towards'] = {
    init() {
      this.appendValueInput('STEPS').setCheck('Number').appendField('acercarse');
      this.appendDummyInput()
        .appendField('píxeles hacia')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_bounce_edges'] = {
    init() {
      this.appendDummyInput().appendField('rebotar si toca un borde');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_pos_x'] = {
    init() {
      this.appendDummyInput().appendField('posición x');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_pos_y'] = {
    init() {
      this.appendDummyInput().appendField('posición y');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_vel_x'] = {
    init() {
      this.appendDummyInput().appendField('velocidad x');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  Blockly.Blocks['lj_vel_y'] = {
    init() {
      this.appendDummyInput().appendField('velocidad y');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.motion);
    },
  };

  // ============== COMPORTAMIENTOS ==============
  Blockly.Blocks['lj_beh_platformer'] = {
    init() {
      this.appendValueInput('SPEED').setCheck('Number').appendField('hacer plataformero · vel:');
      this.appendValueInput('JUMP').setCheck('Number').appendField('salto:');
      this.appendValueInput('GRAV').setCheck('Number').appendField('gravedad:');
      this.appendDummyInput()
        .appendField('controles:')
        .appendField(new Blockly.FieldCheckbox('TRUE'), 'CONTROLS');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.behavior);
    },
  };

  Blockly.Blocks['lj_beh_fourdir'] = {
    init() {
      this.appendValueInput('SPEED').setCheck('Number').appendField('mover en 4 direcciones · vel:');
      this.appendDummyInput()
        .appendField('controles:')
        .appendField(new Blockly.FieldCheckbox('TRUE'), 'CONTROLS');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.behavior);
    },
  };

  Blockly.Blocks['lj_beh_solid'] = {
    init() {
      this.appendDummyInput()
        .appendField('ser sólido')
        .appendField(
          new Blockly.FieldDropdown([
            ['sí', 'TRUE'],
            ['no', 'FALSE'],
          ]),
          'SOLID',
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.behavior);
    },
  };

  Blockly.Blocks['lj_beh_jump'] = {
    init() {
      this.appendDummyInput().appendField('saltar (si está en el piso)');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.behavior);
    },
  };

  Blockly.Blocks['lj_beh_onground'] = {
    init() {
      this.appendDummyInput().appendField('¿está en el piso?');
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.behavior);
    },
  };

  // ============== SENSORES ==============
  Blockly.Blocks['lj_sense_touching'] = {
    init() {
      this.appendDummyInput()
        .appendField('¿tocando a')
        .appendField(safeDropdown(touchingOptions), 'TYPE')
        .appendField('?');
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_button'] = {
    init() {
      this.appendDummyInput()
        .appendField('¿botón')
        .appendField(safeDropdown(buttonOptions), 'BTN')
        .appendField('presionado?');
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_dist'] = {
    init() {
      this.appendDummyInput()
        .appendField('distancia a')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_tap_x'] = {
    init() {
      this.appendDummyInput().appendField('toque x');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_tap_y'] = {
    init() {
      this.appendDummyInput().appendField('toque y');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_pointer_down'] = {
    init() {
      this.appendDummyInput().appendField('¿pantalla tocada?');
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_timer'] = {
    init() {
      this.appendDummyInput().appendField('cronómetro (seg)');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_sense_reset_timer'] = {
    init() {
      this.appendDummyInput().appendField('reiniciar cronómetro');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  Blockly.Blocks['lj_random'] = {
    init() {
      this.appendValueInput('MIN').setCheck('Number').appendField('número al azar entre');
      this.appendValueInput('MAX').setCheck('Number').appendField('y');
      this.setInputsInline(true);
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.sensing);
    },
  };

  // ============== APARIENCIA ==============
  Blockly.Blocks['lj_looks_show'] = {
    init() {
      this.appendDummyInput().appendField('mostrar');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  Blockly.Blocks['lj_looks_hide'] = {
    init() {
      this.appendDummyInput().appendField('ocultar');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  Blockly.Blocks['lj_looks_say'] = {
    init() {
      this.appendValueInput('TEXT').appendField('decir');
      this.appendValueInput('SEC').setCheck('Number').appendField('por');
      this.appendDummyInput().appendField('seg');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  Blockly.Blocks['lj_looks_set_image'] = {
    init() {
      this.appendDummyInput()
        .appendField('cambiar imagen a la de')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  Blockly.Blocks['lj_looks_flip'] = {
    init() {
      this.appendDummyInput()
        .appendField('mirar hacia la')
        .appendField(
          new Blockly.FieldDropdown([
            ['derecha ▶', 'FALSE'],
            ['◀ izquierda', 'TRUE'],
          ]),
          'FLIP',
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  Blockly.Blocks['lj_looks_scale'] = {
    init() {
      this.appendValueInput('PCT').setCheck('Number').appendField('fijar tamaño a');
      this.appendDummyInput().appendField('%');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  Blockly.Blocks['lj_looks_layer'] = {
    init() {
      this.appendDummyInput()
        .appendField('enviar')
        .appendField(
          new Blockly.FieldDropdown([
            ['al frente', 'FRONT'],
            ['al fondo', 'BACK'],
          ]),
          'DIR',
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.looks);
    },
  };

  // ============== OBJETOS ==============
  Blockly.Blocks['lj_obj_spawn'] = {
    init() {
      this.appendDummyInput()
        .appendField('crear')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE');
      this.appendValueInput('X').setCheck('Number').appendField('en x:');
      this.appendValueInput('Y').setCheck('Number').appendField('y:');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.objects);
    },
  };

  Blockly.Blocks['lj_obj_destroy'] = {
    init() {
      this.appendDummyInput().appendField('eliminar este objeto');
      this.setPreviousStatement(true, null);
      this.setNextStatement(false, null);
      this.setColour(CATEGORY_COLORS.objects);
    },
  };

  Blockly.Blocks['lj_obj_destroy_touching'] = {
    init() {
      this.appendDummyInput()
        .appendField('eliminar el')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE')
        .appendField('que toca');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.objects);
    },
  };

  Blockly.Blocks['lj_obj_count'] = {
    init() {
      this.appendDummyInput()
        .appendField('cantidad de')
        .appendField(safeDropdown(() => objectOptions(false)), 'TYPE');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.objects);
    },
  };

  // ============== SONIDO ==============
  Blockly.Blocks['lj_sound_play'] = {
    init() {
      this.appendDummyInput()
        .appendField('🔊 tocar sonido')
        .appendField(safeDropdown(soundOptions), 'SOUND');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.sound);
    },
  };

  Blockly.Blocks['lj_sound_loop'] = {
    init() {
      this.appendDummyInput()
        .appendField('🔁 tocar en bucle')
        .appendField(safeDropdown(soundOptions), 'SOUND');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.sound);
    },
  };

  Blockly.Blocks['lj_sound_stop'] = {
    init() {
      this.appendDummyInput().appendField('🔇 detener todos los sonidos');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.sound);
    },
  };

  // ============== OPERADORES Y TEXTO ==============
  Blockly.Blocks['lj_bool'] = {
    init() {
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([
          ['verdadero', 'TRUE'],
          ['falso', 'FALSE'],
        ]),
        'BOOL',
      );
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_op_math'] = {
    init() {
      this.appendValueInput('A').setCheck('Number');
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([
          ['+', 'ADD'],
          ['-', 'SUB'],
          ['×', 'MUL'],
          ['÷', 'DIV'],
          ['resto', 'MOD'],
        ]),
        'OP',
      );
      this.appendValueInput('B').setCheck('Number');
      this.setInputsInline(true);
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_op_round'] = {
    init() {
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([
          ['redondear', 'ROUND'],
          ['piso (hacia abajo)', 'FLOOR'],
          ['techo (hacia arriba)', 'CEIL'],
          ['valor absoluto', 'ABS'],
          ['raíz cuadrada', 'SQRT'],
        ]),
        'OP',
      );
      this.appendValueInput('NUM').setCheck('Number');
      this.setInputsInline(true);
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_op_cmp'] = {
    init() {
      this.appendValueInput('A');
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([
          ['=', 'EQ'],
          ['≠', 'NEQ'],
          ['<', 'LT'],
          ['≤', 'LTE'],
          ['>', 'GT'],
          ['≥', 'GTE'],
        ]),
        'OP',
      );
      this.appendValueInput('B');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_op_and'] = {
    init() {
      this.appendValueInput('A').setCheck('Boolean');
      this.appendValueInput('B').setCheck('Boolean').appendField('y');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_op_or'] = {
    init() {
      this.appendValueInput('A').setCheck('Boolean');
      this.appendValueInput('B').setCheck('Boolean').appendField('o');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_op_not'] = {
    init() {
      this.appendValueInput('A').setCheck('Boolean').appendField('no');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_text_join'] = {
    init() {
      this.appendValueInput('A').appendField('unir');
      this.appendValueInput('B').appendField('con');
      this.setInputsInline(true);
      this.setOutput(true, 'String');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_text_len'] = {
    init() {
      this.appendValueInput('TEXT').appendField('largo de');
      this.setInputsInline(true);
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  Blockly.Blocks['lj_text_letter'] = {
    init() {
      this.appendValueInput('IDX').setCheck('Number').appendField('letra');
      this.appendValueInput('TEXT').appendField('de');
      this.setInputsInline(true);
      this.setOutput(true, 'String');
      this.setColour(CATEGORY_COLORS.operators);
    },
  };

  // ============== VARIABLES Y LISTAS ==============
  Blockly.Blocks['lj_var_set'] = {
    init() {
      this.appendValueInput('VAL')
        .appendField('fijar')
        .appendField(safeDropdown(() => varOptions('var')), 'VAR')
        .appendField('a');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.variables);
    },
  };

  Blockly.Blocks['lj_var_change'] = {
    init() {
      this.appendValueInput('DELTA')
        .setCheck('Number')
        .appendField('cambiar')
        .appendField(safeDropdown(() => varOptions('var')), 'VAR')
        .appendField('en');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.variables);
    },
  };

  Blockly.Blocks['lj_var_get'] = {
    init() {
      this.appendDummyInput().appendField(safeDropdown(() => varOptions('var')), 'VAR');
      this.setOutput(true, null);
      this.setColour(CATEGORY_COLORS.variables);
    },
  };

  Blockly.Blocks['lj_list_add'] = {
    init() {
      this.appendValueInput('VAL').appendField('agregar');
      this.appendDummyInput()
        .appendField('a la lista')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  Blockly.Blocks['lj_list_del'] = {
    init() {
      this.appendValueInput('IDX').setCheck('Number').appendField('borrar elemento');
      this.appendDummyInput()
        .appendField('de')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  Blockly.Blocks['lj_list_clear'] = {
    init() {
      this.appendDummyInput()
        .appendField('vaciar lista')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  Blockly.Blocks['lj_list_set'] = {
    init() {
      this.appendValueInput('IDX').setCheck('Number').appendField('reemplazar elemento');
      this.appendDummyInput()
        .appendField('de')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.appendValueInput('VAL').appendField('por');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  Blockly.Blocks['lj_list_get'] = {
    init() {
      this.appendValueInput('IDX').setCheck('Number').appendField('elemento');
      this.appendDummyInput()
        .appendField('de')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.setInputsInline(true);
      this.setOutput(true, null);
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  Blockly.Blocks['lj_list_len'] = {
    init() {
      this.appendDummyInput()
        .appendField('largo de lista')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.setOutput(true, 'Number');
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  Blockly.Blocks['lj_list_has'] = {
    init() {
      this.appendDummyInput()
        .appendField('¿lista')
        .appendField(safeDropdown(() => varOptions('list')), 'LIST');
      this.appendValueInput('VAL').appendField('contiene');
      this.appendDummyInput().appendField('?');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour(CATEGORY_COLORS.lists);
    },
  };

  // ============== FUNCIONES PROPIAS ==============
  Blockly.Blocks['lj_fn_def'] = {
    init() {
      const updateParamsLabel = (fnId: string) => {
        const fn = ctx.currentObject?.functions.find((f) => f.id === fnId);
        const label = fn ? (fn.params.length ? `(${fn.params.join(', ')})` : '()') : '';
        this.getField('PARAMS_LABEL')?.setValue(label);
      };
      const fnField = new Blockly.FieldDropdown(
        () => functionOptions(),
        (newVal) => {
          updateParamsLabel(String(newVal));
          return newVal;
        },
      );
      this.appendDummyInput('HEADER')
        .appendField('⚙️ función')
        .appendField(fnField, 'FN')
        .appendField('', 'PARAMS_LABEL');
      this.appendStatementInput('BODY');
      this.setColour(CATEGORY_COLORS.functions);
      this.setOnChange(() => {
        updateParamsLabel(String(this.getFieldValue('FN') ?? ''));
      });
    },
  };

  Blockly.Blocks['lj_fn_return'] = {
    init() {
      this.appendValueInput('VAL').appendField('devolver');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(false, null);
      this.setColour(CATEGORY_COLORS.functions);
    },
  };

  Blockly.Blocks['lj_fn_param'] = {
    init() {
      this.appendDummyInput()
        .appendField('parámetro')
        .appendField(safeDropdown(paramOptions), 'PARAM');
      this.setOutput(true, null);
      this.setColour(CATEGORY_COLORS.functions);
    },
  };

  const makeCallBlock = (withReturn: boolean) => ({
    fnId: '__none__',
    fnName: 'función',
    params: [] as string[],
    init(this: Blockly.Block & { fnId: string; fnName: string; params: string[]; updateShape: () => void }) {
      this.appendDummyInput('HEAD').appendField('⚙️ ejecutar función');
      if (withReturn) {
        this.setOutput(true, null);
      } else {
        this.setPreviousStatement(true, null);
        this.setNextStatement(true, null);
      }
      this.setInputsInline(true);
      this.setColour(CATEGORY_COLORS.functions);
    },
    saveExtraState(this: { fnId: string; fnName: string; params: string[] }) {
      return { fnId: this.fnId, fnName: this.fnName, params: this.params };
    },
    loadExtraState(
      this: Blockly.Block & { fnId: string; fnName: string; params: string[]; updateShape: () => void },
      state: { fnId?: string; fnName?: string; params?: string[] },
    ) {
      this.fnId = state.fnId ?? '__none__';
      this.fnName = state.fnName ?? 'función';
      this.params = Array.isArray(state.params) ? state.params : [];
      this.updateShape();
    },
    configureFn(
      this: Blockly.Block & { fnId: string; fnName: string; params: string[]; updateShape: () => void },
      def: FunctionDef,
    ) {
      this.fnId = def.id;
      this.fnName = def.name;
      this.params = [...def.params];
      this.updateShape();
    },
    updateShape(this: Blockly.Block & { fnId: string; fnName: string; params: string[] }) {
      // Buscar definición actualizada si está en contexto
      const live = ctx.currentObject?.functions.find((f) => f.id === this.fnId);
      if (live) {
        this.fnName = live.name;
        this.params = [...live.params];
      }
      const existingInputs = this.inputList.map((i) => i.name).filter((n) => n.startsWith('ARG_'));
      for (const name of existingInputs) {
        this.removeInput(name, true);
      }
      const head = this.getInput('HEAD');
      if (head) {
        this.removeInput('HEAD');
      }
      this.appendDummyInput('HEAD').appendField(`⚙️ ${this.fnName}`);
      for (let i = 0; i < this.params.length; i++) {
        this.appendValueInput(`ARG_${i}`).appendField(`${this.params[i]}:`);
      }
    },
  });

  Blockly.Blocks['lj_fn_call'] = makeCallBlock(false);
  Blockly.Blocks['lj_fn_call_ret'] = makeCallBlock(true);
}
