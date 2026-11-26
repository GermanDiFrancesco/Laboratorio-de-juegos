import * as Blockly from 'blockly';
import type { FunctionDef, ObjectType, Project, SerializedWorkspace, VarDef } from '../model/types';
import { CATEGORY_COLORS, registerBlocks, setBlockContext } from './definitions';

export interface BlocksWorkspaceCallbacks {
  onWorkspaceChanged: (obj: ObjectType, data: SerializedWorkspace) => void;
  onCreateVariable: (kind: 'var' | 'list', scope: 'global' | 'local') => Promise<VarDef | null>;
  onToggleMonitor: (varDef: VarDef) => void;
  onCreateFunction: () => Promise<FunctionDef | null>;
  onCreateMessage: () => Promise<string | null>;
}

const DARK_ZELOS_THEME = Blockly.Theme.defineTheme('laboratorio_theme', {
  name: 'laboratorio_theme',
  base: Blockly.Themes.Zelos,
  componentStyles: {
    workspaceBackgroundColour: '#1d2136',
    toolboxBackgroundColour: '#16192b',
    toolboxForegroundColour: '#e2e8f0',
    flyoutBackgroundColour: '#232842',
    flyoutForegroundColour: '#f8fafc',
    flyoutOpacity: 0.96,
    scrollbarColour: '#475569',
    insertionMarkerColour: '#2ce8f5',
    insertionMarkerOpacity: 0.6,
  },
  fontStyle: {
    family: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
    weight: '600',
    size: 13,
  },
});

function numShadow(val: number) {
  return { shadow: { type: 'math_number', fields: { NUM: val } } };
}

function textShadow(txt: string) {
  return { shadow: { type: 'text', fields: { TEXT: txt } } };
}

function buildToolbox(project: Project | null, obj: ObjectType | null): Blockly.utils.toolbox.ToolboxDefinition {
  const fnContents: Blockly.utils.toolbox.FlyoutItemInfo[] = [
    { kind: 'button', text: '+ Nueva función', callbackkey: 'LJ_NEW_FN' },
  ];

  if (obj && obj.functions.length > 0) {
    fnContents.push({ kind: 'block', type: 'lj_fn_def', fields: { FN: obj.functions[0].id } });
    fnContents.push({
      kind: 'block',
      type: 'lj_fn_return',
      inputs: { VAL: numShadow(0) },
    });
    for (const fn of obj.functions) {
      fnContents.push({
        kind: 'block',
        type: fn.hasReturn ? 'lj_fn_call_ret' : 'lj_fn_call',
        extraState: { fnId: fn.id, fnName: fn.name, params: fn.params },
      } as Blockly.utils.toolbox.BlockInfo);
      for (const p of fn.params) {
        fnContents.push({
          kind: 'block',
          type: 'lj_fn_param',
          fields: { PARAM: p },
        });
      }
    }
  }

  const varContents: Blockly.utils.toolbox.FlyoutItemInfo[] = [
    { kind: 'button', text: '+ Variable global 🌐', callbackkey: 'LJ_NEW_GLOBAL_VAR' },
    { kind: 'button', text: '+ Variable de este objeto 📦', callbackkey: 'LJ_NEW_LOCAL_VAR' },
    { kind: 'block', type: 'lj_var_set', inputs: { VAL: numShadow(0) } },
    { kind: 'block', type: 'lj_var_change', inputs: { DELTA: numShadow(1) } },
    { kind: 'block', type: 'lj_var_get' },
  ];
  for (const v of project?.globals ?? []) {
    if (v.kind === 'var') {
      varContents.push({
        kind: 'block',
        type: 'lj_var_get',
        fields: { VAR: `g:${v.id}` },
      });
    }
  }
  for (const v of obj?.locals ?? []) {
    if (v.kind === 'var') {
      varContents.push({
        kind: 'block',
        type: 'lj_var_get',
        fields: { VAR: `l:${v.id}` },
      });
    }
  }

  const listContents: Blockly.utils.toolbox.FlyoutItemInfo[] = [
    { kind: 'button', text: '+ Lista global 🌐', callbackkey: 'LJ_NEW_GLOBAL_LIST' },
    { kind: 'button', text: '+ Lista de este objeto 📦', callbackkey: 'LJ_NEW_LOCAL_LIST' },
    { kind: 'block', type: 'lj_list_add', inputs: { VAL: textShadow('cosa') } },
    { kind: 'block', type: 'lj_list_del', inputs: { IDX: numShadow(1) } },
    { kind: 'block', type: 'lj_list_clear' },
    { kind: 'block', type: 'lj_list_set', inputs: { IDX: numShadow(1), VAL: textShadow('nuevo') } },
    { kind: 'block', type: 'lj_list_get', inputs: { IDX: numShadow(1) } },
    { kind: 'block', type: 'lj_list_len' },
    { kind: 'block', type: 'lj_list_has', inputs: { VAL: textShadow('cosa') } },
  ];

  return {
    kind: 'categoryToolbox',
    contents: [
      {
        kind: 'category',
        name: 'Eventos',
        colour: CATEGORY_COLORS.events,
        contents: [
          { kind: 'block', type: 'lj_event_start' },
          { kind: 'block', type: 'lj_event_scene_enter' },
          { kind: 'block', type: 'lj_event_tick' },
          { kind: 'block', type: 'lj_event_tap_self' },
          { kind: 'block', type: 'lj_event_tap_screen' },
          { kind: 'block', type: 'lj_event_button' },
          { kind: 'block', type: 'lj_event_collide' },
          { kind: 'block', type: 'lj_event_message' },
          { kind: 'button', text: '+ Nuevo mensaje', callbackkey: 'LJ_NEW_MSG' },
        ],
      },
      {
        kind: 'category',
        name: 'Control',
        colour: CATEGORY_COLORS.control,
        contents: [
          { kind: 'block', type: 'lj_if' },
          { kind: 'block', type: 'lj_if_else' },
          { kind: 'block', type: 'lj_repeat', inputs: { TIMES: numShadow(10) } },
          { kind: 'block', type: 'lj_forever' },
          { kind: 'block', type: 'lj_repeat_until' },
          { kind: 'block', type: 'lj_wait', inputs: { SEC: numShadow(1) } },
          { kind: 'block', type: 'lj_send_message' },
          { kind: 'block', type: 'lj_goto_scene' },
          { kind: 'block', type: 'lj_restart_scene' },
          { kind: 'block', type: 'lj_stop_script' },
          { kind: 'block', type: 'lj_stop_all' },
        ],
      },
      {
        kind: 'category',
        name: 'Movimiento',
        colour: CATEGORY_COLORS.motion,
        contents: [
          { kind: 'block', type: 'lj_move_goto', inputs: { X: numShadow(100), Y: numShadow(100) } },
          { kind: 'block', type: 'lj_move_by', inputs: { DX: numShadow(4), DY: numShadow(0) } },
          { kind: 'block', type: 'lj_set_vel', inputs: { VX: numShadow(60), VY: numShadow(0) } },
          { kind: 'block', type: 'lj_set_vx', inputs: { VX: numShadow(60) } },
          { kind: 'block', type: 'lj_set_vy', inputs: { VY: numShadow(-120) } },
          { kind: 'block', type: 'lj_step_towards', inputs: { STEPS: numShadow(2) } },
          { kind: 'block', type: 'lj_bounce_edges' },
          { kind: 'block', type: 'lj_pos_x' },
          { kind: 'block', type: 'lj_pos_y' },
          { kind: 'block', type: 'lj_vel_x' },
          { kind: 'block', type: 'lj_vel_y' },
        ],
      },
      {
        kind: 'category',
        name: 'Comportam.',
        colour: CATEGORY_COLORS.behavior,
        contents: [
          {
            kind: 'block',
            type: 'lj_beh_platformer',
            inputs: { SPEED: numShadow(95), JUMP: numShadow(215), GRAV: numShadow(520) },
          },
          { kind: 'block', type: 'lj_beh_fourdir', inputs: { SPEED: numShadow(85) } },
          { kind: 'block', type: 'lj_beh_solid' },
          { kind: 'block', type: 'lj_beh_jump' },
          { kind: 'block', type: 'lj_beh_onground' },
        ],
      },
      {
        kind: 'category',
        name: 'Sensores',
        colour: CATEGORY_COLORS.sensing,
        contents: [
          { kind: 'block', type: 'lj_sense_touching' },
          { kind: 'block', type: 'lj_sense_button' },
          { kind: 'block', type: 'lj_sense_dist' },
          { kind: 'block', type: 'lj_sense_pointer_down' },
          { kind: 'block', type: 'lj_sense_tap_x' },
          { kind: 'block', type: 'lj_sense_tap_y' },
          { kind: 'block', type: 'lj_sense_timer' },
          { kind: 'block', type: 'lj_sense_reset_timer' },
          { kind: 'block', type: 'lj_random', inputs: { MIN: numShadow(1), MAX: numShadow(10) } },
        ],
      },
      {
        kind: 'category',
        name: 'Apariencia',
        colour: CATEGORY_COLORS.looks,
        contents: [
          { kind: 'block', type: 'lj_looks_show' },
          { kind: 'block', type: 'lj_looks_hide' },
          { kind: 'block', type: 'lj_looks_say', inputs: { TEXT: textShadow('¡Hola!'), SEC: numShadow(2) } },
          { kind: 'block', type: 'lj_looks_set_image' },
          { kind: 'block', type: 'lj_looks_flip' },
          { kind: 'block', type: 'lj_looks_scale', inputs: { PCT: numShadow(100) } },
          { kind: 'block', type: 'lj_looks_layer' },
        ],
      },
      {
        kind: 'category',
        name: 'Objetos',
        colour: CATEGORY_COLORS.objects,
        contents: [
          { kind: 'block', type: 'lj_obj_spawn', inputs: { X: numShadow(160), Y: numShadow(120) } },
          { kind: 'block', type: 'lj_obj_destroy' },
          { kind: 'block', type: 'lj_obj_destroy_touching' },
          { kind: 'block', type: 'lj_obj_count' },
        ],
      },
      {
        kind: 'category',
        name: 'Sonido',
        colour: CATEGORY_COLORS.sound,
        contents: [
          { kind: 'block', type: 'lj_sound_play' },
          { kind: 'block', type: 'lj_sound_loop' },
          { kind: 'block', type: 'lj_sound_stop' },
        ],
      },
      {
        kind: 'category',
        name: 'Operadores',
        colour: CATEGORY_COLORS.operators,
        contents: [
          { kind: 'block', type: 'math_number', fields: { NUM: 10 } },
          { kind: 'block', type: 'text', fields: { TEXT: 'hola' } },
          { kind: 'block', type: 'lj_bool' },
          { kind: 'block', type: 'lj_op_math', inputs: { A: numShadow(1), B: numShadow(1) } },
          { kind: 'block', type: 'lj_op_cmp', inputs: { A: numShadow(0), B: numShadow(0) } },
          { kind: 'block', type: 'lj_op_and' },
          { kind: 'block', type: 'lj_op_or' },
          { kind: 'block', type: 'lj_op_not' },
          { kind: 'block', type: 'lj_op_round', inputs: { NUM: numShadow(3.6) } },
          { kind: 'block', type: 'lj_text_join', inputs: { A: textShadow('Puntos: '), B: numShadow(0) } },
          { kind: 'block', type: 'lj_text_len', inputs: { TEXT: textShadow('hola') } },
          { kind: 'block', type: 'lj_text_letter', inputs: { IDX: numShadow(1), TEXT: textShadow('hola') } },
        ],
      },
      {
        kind: 'category',
        name: 'Variables',
        colour: CATEGORY_COLORS.variables,
        contents: varContents,
      },
      {
        kind: 'category',
        name: 'Listas',
        colour: CATEGORY_COLORS.lists,
        contents: listContents,
      },
      {
        kind: 'category',
        name: 'Funciones',
        colour: CATEGORY_COLORS.functions,
        contents: fnContents,
      },
    ],
  };
}

/**
 * Administra el espacio de trabajo Blockly (renderer Zelos) en la pestaña Código.
 */
export class BlocksWorkspaceController {
  readonly workspace: Blockly.WorkspaceSvg;
  private project: Project | null = null;
  private currentObj: ObjectType | null = null;
  private suppressSave = false;
  private readonly callbacks: BlocksWorkspaceCallbacks;
  private highlightedBlockId: string | null = null;

  constructor(container: HTMLElement, callbacks: BlocksWorkspaceCallbacks) {
    this.callbacks = callbacks;
    registerBlocks();

    this.workspace = Blockly.inject(container, {
      toolbox: buildToolbox(null, null),
      media: './blockly-media/',
      renderer: 'zelos',
      theme: DARK_ZELOS_THEME,
      trashcan: true,
      grid: {
        spacing: 24,
        length: 2,
        colour: '#2f3654',
        snap: false,
      },
      zoom: {
        controls: true,
        wheel: true,
        startScale: 0.9,
        maxScale: 1.6,
        minScale: 0.45,
        scaleSpeed: 1.15,
        pinch: true,
      },
      move: {
        scrollbars: { horizontal: true, vertical: true },
        drag: true,
        wheel: true,
      },
    });

    this.registerToolboxButtons();

    this.workspace.addChangeListener((event) => {
      if (this.suppressSave) return;
      if (event.isUiEvent) return;
      if (!this.currentObj) return;
      const saved = Blockly.serialization.workspaces.save(this.workspace) as SerializedWorkspace;
      this.currentObj.blocks = saved;
      this.callbacks.onWorkspaceChanged(this.currentObj, saved);
    });
  }

  private registerToolboxButtons(): void {
    this.workspace.registerButtonCallback('LJ_NEW_GLOBAL_VAR', () => {
      void this.callbacks.onCreateVariable('var', 'global').then(() => this.refreshToolbox());
    });
    this.workspace.registerButtonCallback('LJ_NEW_LOCAL_VAR', () => {
      void this.callbacks.onCreateVariable('var', 'local').then(() => this.refreshToolbox());
    });
    this.workspace.registerButtonCallback('LJ_NEW_GLOBAL_LIST', () => {
      void this.callbacks.onCreateVariable('list', 'global').then(() => this.refreshToolbox());
    });
    this.workspace.registerButtonCallback('LJ_NEW_LOCAL_LIST', () => {
      void this.callbacks.onCreateVariable('list', 'local').then(() => this.refreshToolbox());
    });
    this.workspace.registerButtonCallback('LJ_NEW_FN', () => {
      void this.callbacks.onCreateFunction().then((fn) => {
        this.refreshToolbox();
        if (fn && this.currentObj) {
          // Opcional: crear el bloque definición directamente si no está
          const b = this.workspace.newBlock('lj_fn_def');
          b.setFieldValue(fn.id, 'FN');
          b.initSvg();
          b.render();
          b.moveBy(40, 40);
        }
      });
    });
    this.workspace.registerButtonCallback('LJ_NEW_MSG', () => {
      void this.callbacks.onCreateMessage().then(() => this.refreshToolbox());
    });
  }

  load(project: Project, obj: ObjectType | null): void {
    this.saveNow();
    this.project = project;
    this.currentObj = obj;
    setBlockContext(project, obj);
    this.clearErrorHighlight();

    this.suppressSave = true;
    try {
      this.workspace.clear();
      this.workspace.updateToolbox(buildToolbox(project, obj));
      if (obj?.blocks) {
        Blockly.serialization.workspaces.load(
          obj.blocks as { [key: string]: unknown },
          this.workspace,
        );
      }
    } finally {
      this.suppressSave = false;
    }
    this.resize();
  }

  refreshToolbox(): void {
    setBlockContext(this.project, this.currentObj);
    this.workspace.updateToolbox(buildToolbox(this.project, this.currentObj));
  }

  saveNow(): void {
    if (!this.currentObj) return;
    const saved = Blockly.serialization.workspaces.save(this.workspace) as SerializedWorkspace;
    this.currentObj.blocks = saved;
  }

  resize(): void {
    requestAnimationFrame(() => {
      Blockly.svgResize(this.workspace);
    });
  }

  highlightErrorBlock(blockId: string, message: string): void {
    this.clearErrorHighlight();
    if (!blockId) return;
    const block = this.workspace.getBlockById(blockId);
    if (!block) return;
    this.highlightedBlockId = blockId;
    this.workspace.highlightBlock(blockId, true);
    block.setWarningText(message);
    this.workspace.centerOnBlock(blockId);
  }

  clearErrorHighlight(): void {
    if (this.highlightedBlockId) {
      this.workspace.highlightBlock(this.highlightedBlockId, false);
      const b = this.workspace.getBlockById(this.highlightedBlockId);
      b?.setWarningText(null);
      this.highlightedBlockId = null;
    }
  }

  dispose(): void {
    this.workspace.dispose();
  }
}
