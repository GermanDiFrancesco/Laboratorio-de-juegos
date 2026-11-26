import { SoundPlayer } from '../audio/player';
import { BlocksWorkspaceController } from '../blocks/workspace';
import { generatePseudocode } from '../compiler/pseudocode';
import { createBlankPixels, uid, type FunctionDef, type ObjectType, type Project, type VarDef } from '../model/types';
import type { SpriteCache } from '../render/spriteCache';
import type { ScriptErrorInfo } from '../runtime/errors';
import { DebouncedSaver } from '../storage/db';
import {
  showConfirmModal,
  showExportModal,
  showNewFunctionModal,
  showNewObjectModal,
  showProjectSettingsModal,
  showTextModal,
  showTextViewModal,
} from './modals';
import { PixelEditor } from './pixelEditor';
import { PlayerOverlay } from './playerOverlay';
import { SceneEditor } from './sceneEditor';
import { SoundEditor } from './soundEditor';
import { GuideView } from './guideView';

type TabId = 'scene' | 'code' | 'draw' | 'sound' | 'guide';

export interface EditorShellCallbacks {
  onBackHome: () => void;
}

/**
 * Shell principal del editor: barra superior, lista izquierda de objetos y 4 pestañas.
 */
export class EditorShell {
  readonly root: HTMLElement;
  private project: Project | null = null;
  private selectedTypeId: string | null = null;

  private readonly spriteCache: SpriteCache;
  private readonly soundPlayer = new SoundPlayer();
  private readonly saver: DebouncedSaver;
  private readonly callbacks: EditorShellCallbacks;

  private readonly titleEl: HTMLElement;
  private readonly saveDotEl: HTMLElement;
  private readonly sidebarEl: HTMLElement;
  private readonly objectListEl: HTMLElement;
  private readonly objectPropsEl: HTMLElement;
  private readonly tabBtns = new Map<TabId, HTMLButtonElement>();
  private readonly tabPanels = new Map<TabId, HTMLElement>();

  private readonly sceneEditor: SceneEditor;
  private readonly pixelEditor: PixelEditor;
  private readonly soundEditor: SoundEditor;
  private readonly guideView: GuideView;
  private readonly blocksCtrl: BlocksWorkspaceController;
  private readonly codeObjEl: HTMLElement;
  private readonly codeErrorBar: HTMLElement;
  private readonly codeErrorText: HTMLElement;
  private readonly varMonitorPanel: HTMLElement;

  constructor(spriteCache: SpriteCache, callbacks: EditorShellCallbacks) {
    this.spriteCache = spriteCache;
    this.callbacks = callbacks;
    this.saver = new DebouncedSaver(750, () => {
      this.saveDotEl.classList.remove('saving');
      this.saveDotEl.title = 'Guardado';
    });

    this.root = document.createElement('div');
    this.root.className = 'editor-shell';

    // Barra superior minimalista (1 fila)
    const topBar = document.createElement('header');
    topBar.className = 'editor-topbar';

    const leftNav = document.createElement('div');
    leftNav.className = 'topbar-left';
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'icon-ghost-btn';
    backBtn.textContent = '←';
    backBtn.title = 'Volver a Proyectos';
    backBtn.setAttribute('aria-label', 'Volver a Proyectos');
    backBtn.addEventListener('click', () => void this.exitToHome());

    this.titleEl = document.createElement('span');
    this.titleEl.className = 'project-title';
    this.saveDotEl = document.createElement('span');
    this.saveDotEl.className = 'save-dot';
    this.saveDotEl.title = 'Guardado';
    leftNav.append(backBtn, this.titleEl, this.saveDotEl);

    const tabsNav = document.createElement('nav');
    tabsNav.className = 'tabs-segmented';
    for (const t of [
      { id: 'scene' as TabId, label: '🗺️ Escena' },
      { id: 'code' as TabId, label: '🧩 Código' },
      { id: 'draw' as TabId, label: '🎨 Dibujo' },
      { id: 'sound' as TabId, label: '🔊 Sonidos' },
      { id: 'guide' as TabId, label: '📖 Guía' },
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-tab';
      b.textContent = t.label;
      b.addEventListener('click', () => this.switchTab(t.id));
      this.tabBtns.set(t.id, b);
      tabsNav.appendChild(b);
    }

    const rightNav = document.createElement('div');
    rightNav.className = 'topbar-right';
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'icon-ghost-btn';
    exportBtn.textContent = '📤';
    exportBtn.title = 'Exportar juego (.html)';
    exportBtn.setAttribute('aria-label', 'Exportar juego (.html)');
    exportBtn.addEventListener('click', () => void this.exportProject());

    const settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'icon-ghost-btn';
    settingsBtn.textContent = '⚙';
    settingsBtn.title = 'Ajustes del juego';
    settingsBtn.setAttribute('aria-label', 'Ajustes del juego');
    settingsBtn.addEventListener('click', () => void this.openSettings());

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn play-cta';
    playBtn.textContent = '▶ Jugar';
    playBtn.addEventListener('click', () => void this.launchPlay());

    rightNav.append(exportBtn, settingsBtn, playBtn);
    topBar.append(leftNav, tabsNav, rightNav);

    // Cuerpo: barra lateral de tipos + contenido de pestaña
    const body = document.createElement('div');
    body.className = 'editor-body';

    const sidebar = document.createElement('aside');
    sidebar.className = 'objects-sidebar';
    this.sidebarEl = sidebar;
    const sbHead = document.createElement('div');
    sbHead.className = 'sidebar-head';
    sbHead.innerHTML = '<span>Objetos</span>';
    const addObjBtn = document.createElement('button');
    addObjBtn.type = 'button';
    addObjBtn.className = 'btn primary';
    addObjBtn.textContent = '+ Nuevo';
    addObjBtn.addEventListener('click', () => void this.createObjectType());
    sbHead.appendChild(addObjBtn);

    this.objectListEl = document.createElement('div');
    this.objectListEl.className = 'objects-list';
    this.objectPropsEl = document.createElement('div');
    this.objectPropsEl.className = 'object-props';

    sidebar.append(sbHead, this.objectListEl, this.objectPropsEl);

    const mainStage = document.createElement('main');
    mainStage.className = 'editor-stage';

    // Pestaña Escena
    this.sceneEditor = new SceneEditor(this.spriteCache, {
      onChange: () => this.markDirty(),
      onSelectObjectType: (typeId) => this.selectObjectType(typeId),
    });

    // Pestaña Dibujo
    this.pixelEditor = new PixelEditor({
      onChange: (obj) => {
        this.spriteCache.invalidate(obj.id);
        this.markDirty();
        this.renderObjectList();
        this.sceneEditor.refreshCanvas();
      },
      confirmResize: (from, to) =>
        showConfirmModal(
          'Cambiar tamaño del dibujo',
          `¿Cambiar este dibujo de ${from}×${from} a ${to}×${to} px? Si lo achicás se pueden recortar bordes.`,
          'Cambiar',
        ),
    });

    // Pestaña Código
    const codePanel = document.createElement('div');
    codePanel.className = 'code-panel';

    const codeBar = document.createElement('div');
    codeBar.className = 'sub-toolbar code-toolbar';
    this.codeObjEl = document.createElement('span');
    this.codeObjEl.className = 'code-obj-pill';

    const codeActions = document.createElement('div');
    codeActions.className = 'tool-group';
    const pseudoBtn = document.createElement('button');
    pseudoBtn.type = 'button';
    pseudoBtn.className = 'btn-flat';
    pseudoBtn.textContent = '📄 Ver como texto';
    pseudoBtn.addEventListener('click', () => this.showPseudocode());

    const monitorsToggleBtn = document.createElement('button');
    monitorsToggleBtn.type = 'button';
    monitorsToggleBtn.className = 'btn-flat';
    monitorsToggleBtn.textContent = '📊 Variables';
    monitorsToggleBtn.addEventListener('click', () => {
      this.varMonitorPanel.classList.toggle('hidden');
      this.renderVarMonitors();
    });

    codeActions.append(monitorsToggleBtn, pseudoBtn);
    codeBar.append(this.codeObjEl, codeActions);

    this.varMonitorPanel = document.createElement('div');
    this.varMonitorPanel.className = 'var-monitors-drawer hidden';

    this.codeErrorBar = document.createElement('div');
    this.codeErrorBar.className = 'code-error-bar hidden';
    this.codeErrorText = document.createElement('span');
    const clearErrBtn = document.createElement('button');
    clearErrBtn.type = 'button';
    clearErrBtn.className = 'btn';
    clearErrBtn.textContent = 'Entendido';
    clearErrBtn.addEventListener('click', () => {
      this.codeErrorBar.classList.add('hidden');
      this.blocksCtrl.clearErrorHighlight();
    });
    this.codeErrorBar.append(this.codeErrorText, clearErrBtn);

    const blocklyHost = document.createElement('div');
    blocklyHost.className = 'blockly-host';

    codePanel.append(codeBar, this.varMonitorPanel, this.codeErrorBar, blocklyHost);

    this.blocksCtrl = new BlocksWorkspaceController(blocklyHost, {
      onWorkspaceChanged: () => this.markDirty(),
      onCreateVariable: (kind, scope) => this.createVariable(kind, scope),
      onToggleMonitor: () => {},
      onCreateFunction: () => this.createFunction(),
      onCreateMessage: () => this.createMessage(),
    });

    // Pestaña Sonidos
    this.soundEditor = new SoundEditor(this.soundPlayer, {
      onChange: () => {
        this.markDirty();
        this.blocksCtrl.refreshToolbox();
      },
      askName: (t, init) => showTextModal(t, 'Nombre', init),
    });

    this.guideView = new GuideView();

    this.tabPanels.set('scene', this.sceneEditor.root);
    this.tabPanels.set('code', codePanel);
    this.tabPanels.set('draw', this.pixelEditor.root);
    this.tabPanels.set('sound', this.soundEditor.root);
    this.tabPanels.set('guide', this.guideView.root);

    for (const panel of this.tabPanels.values()) {
      mainStage.appendChild(panel);
    }

    body.append(sidebar, mainStage);
    this.root.append(topBar, body);
    this.switchTab('scene');
  }

  openProject(project: Project): void {
    this.project = project;
    this.selectedTypeId = project.objectTypes[0]?.id ?? null;
    this.titleEl.textContent = project.name;
    this.saveDotEl.classList.remove('saving');
    this.saveDotEl.title = 'Guardado';
    this.codeErrorBar.classList.add('hidden');

    const obj = this.getSelectedObject();
    this.codeObjEl.textContent = obj ? `Bloques de: ${obj.name}` : '';
    this.sceneEditor.setProject(project, this.selectedTypeId);
    this.pixelEditor.setObject(obj);
    this.soundEditor.setProject(project);
    this.blocksCtrl.load(project, obj);

    this.renderObjectList();
    this.renderObjectProps();
    this.switchTab('scene');
  }

  private getSelectedObject(): ObjectType | null {
    if (!this.project || !this.selectedTypeId) return null;
    return this.project.objectTypes.find((t) => t.id === this.selectedTypeId) ?? null;
  }

  private markDirty(): void {
    if (!this.project) return;
    this.saveDotEl.classList.add('saving');
    this.saveDotEl.title = 'Guardando...';
    this.saver.schedule(this.project);
  }

  private switchTab(tab: TabId): void {
    this.blocksCtrl.saveNow();
    void this.saver.flush();
    this.soundPlayer.stopAll();

    for (const [id, btn] of this.tabBtns) {
      btn.classList.toggle('active', id === tab);
    }
    for (const [id, panel] of this.tabPanels) {
      panel.classList.toggle('hidden', id !== tab);
    }
    this.sidebarEl.classList.toggle('hidden', tab === 'sound' || tab === 'guide');

    if (tab === 'code') {
      this.blocksCtrl.refreshToolbox();
      this.blocksCtrl.resize();
    } else if (tab === 'scene') {
      this.sceneEditor.refreshCanvas();
    }
  }

  private selectObjectType(typeId: string): void {
    if (this.selectedTypeId === typeId) return;
    this.blocksCtrl.saveNow();
    this.selectedTypeId = typeId;
    const obj = this.getSelectedObject();
    this.codeObjEl.textContent = obj ? `Bloques de: ${obj.name}` : '';
    this.sceneEditor.setSelectedType(typeId);
    this.pixelEditor.setObject(obj);
    if (this.project) {
      this.blocksCtrl.load(this.project, obj);
    }
    this.renderObjectList();
    this.renderObjectProps();
    this.renderVarMonitors();
  }

  private renderObjectList(): void {
    this.objectListEl.innerHTML = '';
    if (!this.project) return;
    for (const obj of this.project.objectTypes) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'object-item' + (obj.id === this.selectedTypeId ? ' active' : '');

      const thumb = document.createElement('canvas');
      thumb.width = obj.size;
      thumb.height = obj.size;
      thumb.className = 'object-thumb';
      const ctx = thumb.getContext('2d');
      ctx?.drawImage(this.spriteCache.getCanvas(obj), 0, 0);

      const name = document.createElement('span');
      name.textContent = obj.name;

      item.append(thumb, name);
      item.addEventListener('click', () => this.selectObjectType(obj.id));
      this.objectListEl.appendChild(item);
    }
  }

  private renderObjectProps(): void {
    this.objectPropsEl.innerHTML = '';
    const obj = this.getSelectedObject();
    if (!obj || !this.project) return;

    const head = document.createElement('div');
    head.className = 'props-head';
    head.innerHTML = `<strong>${obj.name}</strong>`;

    const headBtns = document.createElement('div');
    headBtns.className = 'tool-group';
    const ren = document.createElement('button');
    ren.type = 'button';
    ren.className = 'btn mini';
    ren.textContent = '✏️';
    ren.title = 'Renombrar objeto';
    ren.addEventListener('click', async () => {
      const next = await showTextModal('Renombrar objeto', 'Nombre', obj.name);
      if (!next) return;
      obj.name = next;
      this.codeObjEl.textContent = `Bloques de: ${obj.name}`;
      this.markDirty();
      this.renderObjectList();
      this.renderObjectProps();
      this.blocksCtrl.refreshToolbox();
    });

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn mini danger';
    del.textContent = '🗑';
    del.title = 'Borrar objeto';
    del.disabled = this.project.objectTypes.length <= 1;
    del.addEventListener('click', async () => {
      if (!this.project || this.project.objectTypes.length <= 1) return;
      const ok = await showConfirmModal(
        'Borrar objeto',
        `¿Borrar "${obj.name}" y todas sus copias en las escenas?`,
        'Borrar',
        true,
      );
      if (!ok) return;
      this.project.objectTypes = this.project.objectTypes.filter((t) => t.id !== obj.id);
      for (const s of this.project.scenes) {
        s.instances = s.instances.filter((i) => i.typeId !== obj.id);
      }
      this.selectedTypeId = this.project.objectTypes[0].id;
      this.markDirty();
      const next = this.getSelectedObject();
      this.sceneEditor.setSelectedType(this.selectedTypeId);
      this.sceneEditor.refreshCanvas();
      this.pixelEditor.setObject(next);
      this.blocksCtrl.load(this.project, next);
      this.renderObjectList();
      this.renderObjectProps();
    });

    headBtns.append(ren, del);
    head.appendChild(headBtns);

    // Sólido
    const solidRow = document.createElement('label');
    solidRow.className = 'check-pill compact';
    const solidCb = document.createElement('input');
    solidCb.type = 'checkbox';
    solidCb.checked = obj.solid;
    solidCb.addEventListener('change', () => {
      obj.solid = solidCb.checked;
      this.markDirty();
    });
    solidRow.append(solidCb, document.createTextNode('Es solido'));

    // Comportamiento por defecto
    const behLbl = document.createElement('label');
    behLbl.className = 'field-label';
    behLbl.textContent = 'Comportamiento';
    const behSel = document.createElement('select');
    behSel.className = 'select-input';
    behSel.innerHTML = `
      <option value="none">Ninguno</option>
      <option value="platformer">salta y cae</option>
      <option value="fourDir">4 direcciones</option>
    `;
    behSel.value = obj.defaultBehavior.kind;
    behSel.addEventListener('change', () => {
      const k = behSel.value;
      if (k === 'platformer') {
        obj.defaultBehavior = {
          kind: 'platformer',
          speed: 95,
          jump: 225,
          gravity: 540,
          useControls: true,
        };
      } else if (k === 'fourDir') {
        obj.defaultBehavior = { kind: 'fourDir', speed: 85, useControls: true };
      } else {
        obj.defaultBehavior = { kind: 'none' };
      }
      this.markDirty();
      this.renderObjectProps();
    });

    this.objectPropsEl.append(head, solidRow, behLbl, behSel);

    if (obj.defaultBehavior.kind === 'platformer') {
      const b = obj.defaultBehavior;
      this.objectPropsEl.append(
        this.numParamRow('Velocidad', b.speed, (v) => (b.speed = v)),
        this.numParamRow('Salto', b.jump, (v) => (b.jump = v)),
        this.numParamRow('Gravedad', b.gravity, (v) => (b.gravity = v)),
      );
    } else if (obj.defaultBehavior.kind === 'fourDir') {
      const b = obj.defaultBehavior;
      this.objectPropsEl.append(this.numParamRow('Velocidad', b.speed, (v) => (b.speed = v)));
    }
  }

  private numParamRow(label: string, val: number, onSet: (n: number) => void): HTMLElement {
    const row = document.createElement('label');
    row.className = 'param-row';
    const span = document.createElement('span');
    span.textContent = label;
    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'num-input';
    input.value = String(val);
    input.addEventListener('change', () => {
      onSet(Number(input.value) || 0);
      this.markDirty();
    });
    row.append(span, input);
    return row;
  }

  private async createObjectType(): Promise<void> {
    if (!this.project) return;
    const res = await showNewObjectModal(`Objeto ${this.project.objectTypes.length + 1}`);
    if (!res) return;
    const next: ObjectType = {
      id: uid('obj'),
      name: res.name,
      size: res.size,
      pixels: createBlankPixels(res.size),
      solid: false,
      defaultBehavior: { kind: 'none' },
      blocks: null,
      locals: [],
      functions: [],
    };
    this.project.objectTypes.push(next);
    this.markDirty();
    this.selectObjectType(next.id);
    this.blocksCtrl.refreshToolbox();
    this.switchTab('draw');
  }

  private async createVariable(kind: 'var' | 'list', scope: 'global' | 'local'): Promise<VarDef | null> {
    if (!this.project) return null;
    const title =
      kind === 'var'
        ? scope === 'global'
          ? 'Nueva variable global'
          : 'Nueva variable de este objeto'
        : scope === 'global'
          ? 'Nueva lista global'
          : 'Nueva lista de este objeto';
    const name = await showTextModal(title, 'Nombre');
    if (!name) return null;
    const def: VarDef = {
      id: uid(kind),
      name,
      kind,
      scope,
      initialValue: 0,
      monitor: scope === 'global',
    };
    if (scope === 'global') {
      this.project.globals.push(def);
    } else {
      const obj = this.getSelectedObject();
      if (!obj) return null;
      obj.locals.push(def);
    }
    this.markDirty();
    this.renderVarMonitors();
    return def;
  }

  private async createFunction(): Promise<FunctionDef | null> {
    const obj = this.getSelectedObject();
    if (!obj) return null;
    const res = await showNewFunctionModal();
    if (!res) return null;
    const fn: FunctionDef = {
      id: uid('fn'),
      name: res.name,
      params: res.params,
      hasReturn: res.hasReturn,
    };
    obj.functions.push(fn);
    this.markDirty();
    return fn;
  }

  private async createMessage(): Promise<string | null> {
    if (!this.project) return null;
    const msg = await showTextModal('Nuevo mensaje', 'Nombre del mensaje');
    if (!msg) return null;
    if (!this.project.messages.includes(msg)) {
      this.project.messages.push(msg);
      this.markDirty();
    }
    return msg;
  }

  private renderVarMonitors(): void {
    this.varMonitorPanel.innerHTML = '';
    if (!this.project) return;
    if (this.project.globals.length === 0) {
      this.varMonitorPanel.innerHTML =
        '<span class="muted-label">Creá una variable o lista global en "Variables" o "Listas" para poder mostrarla en pantalla.</span>';
      return;
    }
    const lbl = document.createElement('span');
    lbl.className = 'muted-label';
    lbl.textContent = 'Mostrar en pantalla al jugar:';
    this.varMonitorPanel.appendChild(lbl);

    for (const v of this.project.globals) {
      const pill = document.createElement('label');
      pill.className = 'check-pill compact';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = v.monitor;
      cb.addEventListener('change', () => {
        v.monitor = cb.checked;
        this.markDirty();
      });
      pill.append(cb, document.createTextNode(` ${v.kind === 'list' ? '📋' : '🔢'} ${v.name}`));
      this.varMonitorPanel.appendChild(pill);
    }
  }

  private showPseudocode(): void {
    if (!this.project) return;
    this.blocksCtrl.saveNow();
    const obj = this.getSelectedObject();
    if (!obj) return;
    const txt = generatePseudocode(this.project, obj);
    showTextViewModal(`Pseudocódigo de "${obj.name}"`, txt);
  }

  private async openSettings(): Promise<void> {
    if (!this.project) return;
    const cfg = await showProjectSettingsModal({
      title: 'Ajustes del juego',
      initialName: this.project.name,
      initialResolution: this.project.resolution,
      initialControls: this.project.controls,
    });
    if (!cfg) return;
    this.project.name = cfg.name;
    this.project.resolution = cfg.resolution;
    this.project.controls = cfg.controls;
    this.titleEl.textContent = cfg.name;
    this.markDirty();
    this.sceneEditor.setProject(this.project, this.selectedTypeId);
  }

  private async exportProject(): Promise<void> {
    if (!this.project) return;
    this.blocksCtrl.saveNow();
    await this.saver.flush();
    this.soundPlayer.stopAll();
    showExportModal(this.project);
  }

  private async launchPlay(): Promise<void> {
    if (!this.project) return;
    this.blocksCtrl.saveNow();
    await this.saver.flush();
    this.soundPlayer.stopAll();
    this.codeErrorBar.classList.add('hidden');
    this.blocksCtrl.clearErrorHighlight();

    new PlayerOverlay(this.project, this.spriteCache, this.soundPlayer, {
      onExit: (err) => {
        this.soundPlayer.stopAll();
        if (err) {
          this.inspectScriptError(err);
        }
      },
    });
  }

  private inspectScriptError(err: ScriptErrorInfo): void {
    this.selectObjectType(err.objectTypeId);
    this.switchTab('code');
    this.codeErrorText.textContent = `⚠️ Error en "${err.objectName}": ${err.message}`;
    this.codeErrorBar.classList.remove('hidden');
    requestAnimationFrame(() => {
      this.blocksCtrl.highlightErrorBlock(err.blockId, err.message);
    });
  }

  private async exitToHome(): Promise<void> {
    this.blocksCtrl.saveNow();
    await this.saver.flush();
    this.soundPlayer.stopAll();
    this.callbacks.onBackHome();
  }
}
