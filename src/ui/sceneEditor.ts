import { bytesToImageElement, processBackgroundImage } from '../image/importBackground';
import { paletteIndexToCss } from '../model/palette';
import { parseResolution, uid, type ObjectType, type Project, type Scene, type SceneInstance } from '../model/types';
import type { SpriteCache } from '../render/spriteCache';
import { getBlob, saveBlob } from '../storage/db';
import { showBackgroundImportModal, showBgColorModal, showConfirmModal, showTextModal } from './modals';

type SceneMode = 'place' | 'move' | 'erase';

export interface SceneEditorCallbacks {
  onChange: () => void;
  onSelectObjectType: (typeId: string) => void;
}

/**
 * Pestaña Escena: colocar/mover instancias con imán, administrar escenas y fondos pixelados.
 */
export class SceneEditor {
  readonly root: HTMLElement;
  private project: Project | null = null;
  private currentSceneId: string | null = null;
  private selectedTypeId: string | null = null;
  private selectedInstId: string | null = null;
  private mode: SceneMode = 'place';
  private snapGrid = 16;

  private bgImageCache = new Map<string, HTMLImageElement>();
  private draggingInst: SceneInstance | null = null;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private activePointerId: number | null = null;
  private lastPlacedCell = '';

  private readonly sceneSelect: HTMLSelectElement;
  private readonly startBadge: HTMLButtonElement;
  private readonly modeBtns = new Map<SceneMode, HTMLButtonElement>();
  private readonly snapBtns = new Map<number, HTMLButtonElement>();
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly inspectorEl: HTMLElement;
  private readonly fileInput: HTMLInputElement;
  private readonly clearImgBgBtn: HTMLButtonElement;
  private readonly spriteCache: SpriteCache;
  private readonly callbacks: SceneEditorCallbacks;
  private readonly resizeObserver: ResizeObserver;

  constructor(spriteCache: SpriteCache, callbacks: SceneEditorCallbacks) {
    this.spriteCache = spriteCache;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'scene-editor';

    // Barra superior de la escena
    const bar = document.createElement('div');
    bar.className = 'sub-toolbar scene-toolbar';

    const sceneGroup = document.createElement('div');
    sceneGroup.className = 'tool-group';
    this.sceneSelect = document.createElement('select');
    this.sceneSelect.className = 'select-input';
    this.sceneSelect.addEventListener('change', () => {
      this.currentSceneId = this.sceneSelect.value;
      this.selectedInstId = null;
      void this.ensureBackgroundLoaded();
      this.renderAll();
    });

    const addSceneBtn = document.createElement('button');
    addSceneBtn.type = 'button';
    addSceneBtn.className = 'btn-flat';
    addSceneBtn.textContent = '+ Escena';
    addSceneBtn.addEventListener('click', () => void this.addScene());

    const renSceneBtn = document.createElement('button');
    renSceneBtn.type = 'button';
    renSceneBtn.className = 'btn-flat';
    renSceneBtn.textContent = '✏️';
    renSceneBtn.title = 'Renombrar escena';
    renSceneBtn.addEventListener('click', () => void this.renameScene());

    const delSceneBtn = document.createElement('button');
    delSceneBtn.type = 'button';
    delSceneBtn.className = 'btn-flat danger-text';
    delSceneBtn.textContent = '🗑';
    delSceneBtn.title = 'Borrar escena';
    delSceneBtn.addEventListener('click', () => void this.deleteScene());

    this.startBadge = document.createElement('button');
    this.startBadge.type = 'button';
    this.startBadge.className = 'btn-flat';
    this.startBadge.addEventListener('click', () => this.setAsStartScene());

    sceneGroup.append(this.sceneSelect, addSceneBtn, renSceneBtn, delSceneBtn, this.startBadge);

    const modeGroup = document.createElement('div');
    modeGroup.className = 'seg-group';
    for (const m of [
      { id: 'place' as SceneMode, label: '➕ Colocar' },
      { id: 'move' as SceneMode, label: '✋ Mover' },
      { id: 'erase' as SceneMode, label: '🧽 Quitar' },
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn';
      b.textContent = m.label;
      b.addEventListener('click', () => this.setMode(m.id));
      this.modeBtns.set(m.id, b);
      modeGroup.appendChild(b);
    }

    const snapGroup = document.createElement('div');
    snapGroup.className = 'seg-group';
    for (const g of [0, 8, 16]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn';
      b.textContent = g === 0 ? 'Libre' : `${g}px`;
      b.addEventListener('click', () => {
        this.snapGrid = g;
        this.updateSnapButtons();
        this.redraw();
      });
      this.snapBtns.set(g, b);
      snapGroup.appendChild(b);
    }

    const bgGroup = document.createElement('div');
    bgGroup.className = 'tool-group';
    const colorBgBtn = document.createElement('button');
    colorBgBtn.type = 'button';
    colorBgBtn.className = 'btn-flat';
    colorBgBtn.textContent = '🎨 Color';
    colorBgBtn.addEventListener('click', () => void this.pickBgColor());

    const imgBgBtn = document.createElement('button');
    imgBgBtn.type = 'button';
    imgBgBtn.className = 'btn-flat';
    imgBgBtn.textContent = '🖼️ Fondo';
    imgBgBtn.addEventListener('click', () => this.fileInput.click());

    const clearImgBgBtn = document.createElement('button');
    clearImgBgBtn.type = 'button';
    clearImgBgBtn.className = 'btn-flat danger-text hidden';
    clearImgBgBtn.textContent = 'Quitar imagen';
    clearImgBgBtn.addEventListener('click', () => this.clearBgImage());
    this.clearImgBgBtn = clearImgBgBtn;

    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'image/*';
    this.fileInput.hidden = true;
    this.fileInput.addEventListener('change', () => void this.handleBgFile());

    bgGroup.append(colorBgBtn, imgBgBtn, clearImgBgBtn, this.fileInput);

    const sep1 = document.createElement('span');
    sep1.className = 'toolbar-sep';
    const sep2 = document.createElement('span');
    sep2.className = 'toolbar-sep';
    const sep3 = document.createElement('span');
    sep3.className = 'toolbar-sep';
    bar.append(sceneGroup, sep1, modeGroup, sep2, snapGroup, sep3, bgGroup);

    // Stage + inspector
    const stageArea = document.createElement('div');
    stageArea.className = 'scene-stage-area';

    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'scene-canvas-wrap';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'scene-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    canvasWrap.appendChild(this.canvas);

    this.inspectorEl = document.createElement('div');
    this.inspectorEl.className = 'scene-inspector';

    stageArea.append(canvasWrap, this.inspectorEl);
    this.root.append(bar, stageArea);

    this.bindCanvasEvents();
    this.setMode('place');
    this.updateSnapButtons();

    this.resizeObserver = new ResizeObserver(() => this.fitCanvas(canvasWrap));
    this.resizeObserver.observe(canvasWrap);
  }

  setProject(project: Project, selectedTypeId: string | null): void {
    this.project = project;
    this.selectedTypeId = selectedTypeId;
    if (!this.currentSceneId || !project.scenes.some((s) => s.id === this.currentSceneId)) {
      this.currentSceneId = project.startSceneId || project.scenes[0]?.id || null;
    }
    void this.ensureBackgroundLoaded();
    this.renderAll();
  }

  setSelectedType(typeId: string | null): void {
    this.selectedTypeId = typeId;
  }

  refreshCanvas(): void {
    this.redraw();
    this.renderInspector();
  }

  destroy(): void {
    this.resizeObserver.disconnect();
  }

  private getScene(): Scene | null {
    if (!this.project || !this.currentSceneId) return null;
    return this.project.scenes.find((s) => s.id === this.currentSceneId) ?? null;
  }

  private async ensureBackgroundLoaded(): Promise<void> {
    const scene = this.getScene();
    if (!scene?.background?.blobKey) return;
    const key = scene.background.blobKey;
    if (this.bgImageCache.has(key)) return;
    const bytes = await getBlob(key);
    if (!bytes) return;
    const img = await bytesToImageElement(bytes);
    this.bgImageCache.set(key, img);
    this.redraw();
  }

  private fitCanvas(wrap: HTMLElement): void {
    if (!this.project) return;
    const { width: gw, height: gh } = parseResolution(this.project.resolution);
    const rect = wrap.getBoundingClientRect();
    const maxW = Math.max(200, rect.width - 16);
    const maxH = Math.max(150, rect.height - 16);
    const scale = Math.min(maxW / gw, maxH / gh);
    const intScale = Math.floor(scale);
    const finalScale = intScale >= 1 && (intScale * gh) / maxH >= 0.7 ? intScale : scale;
    this.canvas.style.width = `${Math.round(gw * finalScale)}px`;
    this.canvas.style.height = `${Math.round(gh * finalScale)}px`;
    if (this.canvas.width !== gw || this.canvas.height !== gh) {
      this.canvas.width = gw;
      this.canvas.height = gh;
    }
    this.redraw();
  }

  private setMode(mode: SceneMode): void {
    this.mode = mode;
    for (const [m, btn] of this.modeBtns) {
      btn.classList.toggle('active', m === mode);
    }
  }

  private updateSnapButtons(): void {
    for (const [g, btn] of this.snapBtns) {
      btn.classList.toggle('active', g === this.snapGrid);
    }
  }

  private async addScene(): Promise<void> {
    if (!this.project) return;
    const name = await showTextModal('Nueva escena', 'Nombre de la escena', `Nivel ${this.project.scenes.length + 1}`);
    if (!name) return;
    const scene: Scene = {
      id: uid('esc'),
      name,
      bgColor: 26,
      background: null,
      instances: [],
    };
    this.project.scenes.push(scene);
    this.currentSceneId = scene.id;
    this.selectedInstId = null;
    this.callbacks.onChange();
    this.renderAll();
  }

  private async renameScene(): Promise<void> {
    const s = this.getScene();
    if (!s) return;
    const name = await showTextModal('Renombrar escena', 'Nuevo nombre', s.name);
    if (!name) return;
    s.name = name;
    this.callbacks.onChange();
    this.renderAll();
  }

  private async deleteScene(): Promise<void> {
    const s = this.getScene();
    if (!this.project || !s || this.project.scenes.length <= 1) return;
    const ok = await showConfirmModal('Borrar escena', `¿Querés borrar "${s.name}"?`, 'Borrar', true);
    if (!ok) return;
    this.project.scenes = this.project.scenes.filter((x) => x.id !== s.id);
    if (this.project.startSceneId === s.id) {
      this.project.startSceneId = this.project.scenes[0].id;
    }
    this.currentSceneId = this.project.scenes[0].id;
    this.selectedInstId = null;
    this.callbacks.onChange();
    this.renderAll();
  }

  private setAsStartScene(): void {
    const s = this.getScene();
    if (!this.project || !s) return;
    this.project.startSceneId = s.id;
    this.callbacks.onChange();
    this.renderAll();
  }

  private async pickBgColor(): Promise<void> {
    const s = this.getScene();
    if (!s) return;
    const picked = await showBgColorModal(s.bgColor);
    if (picked === null) return;
    s.bgColor = picked;
    this.callbacks.onChange();
    this.redraw();
  }

  private async handleBgFile(): Promise<void> {
    const file = this.fileInput.files?.[0];
    this.fileInput.value = '';
    const s = this.getScene();
    if (!file || !s || !this.project) return;
    const { width, height } = parseResolution(this.project.resolution);
    const res = await showBackgroundImportModal(file, width, height, processBackgroundImage);
    if (!res) return;
    const key = uid('bg');
    await saveBlob(key, res.pngBytes);
    s.background = { blobKey: key, usePalette: res.usePalette };
    const img = await bytesToImageElement(res.pngBytes);
    this.bgImageCache.set(key, img);
    this.clearImgBgBtn.classList.remove('hidden');
    this.callbacks.onChange();
    this.redraw();
  }

  private clearBgImage(): void {
    const s = this.getScene();
    if (!s || !s.background) return;
    s.background = null;
    this.clearImgBgBtn.classList.add('hidden');
    this.callbacks.onChange();
    this.redraw();
  }

  private snap(val: number): number {
    if (this.snapGrid <= 0) return Math.round(val);
    return Math.round(val / this.snapGrid) * this.snapGrid;
  }

  private eventToGamePos(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.canvas.width;
    const gy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.canvas.height;
    return { x: gx, y: gy };
  }

  private findInstanceAt(scene: Scene, gx: number, gy: number): SceneInstance | null {
    if (!this.project) return null;
    const sorted = scene.instances.slice().sort((a, b) => a.layer - b.layer);
    for (let i = sorted.length - 1; i >= 0; i--) {
      const inst = sorted[i];
      const t = this.project.objectTypes.find((o) => o.id === inst.typeId);
      const size = t?.size ?? 16;
      if (gx >= inst.x && gx <= inst.x + size && gy >= inst.y && gy <= inst.y + size) {
        return inst;
      }
    }
    return null;
  }

  private placeAt(scene: Scene, objType: ObjectType, gx: number, gy: number): void {
    const px =
      this.snapGrid > 0
        ? Math.floor(gx / this.snapGrid) * this.snapGrid
        : Math.round(gx - objType.size / 2);
    const py =
      this.snapGrid > 0
        ? Math.floor(gy / this.snapGrid) * this.snapGrid
        : Math.round(gy - objType.size / 2);

    const cellKey = `${objType.id}:${px}:${py}`;
    if (this.lastPlacedCell === cellKey) return;
    this.lastPlacedCell = cellKey;

    if (this.snapGrid > 0) {
      const dup = scene.instances.some(
        (i) => i.typeId === objType.id && i.x === px && i.y === py,
      );
      if (dup) return;
    }

    const inst: SceneInstance = {
      id: uid('inst'),
      typeId: objType.id,
      x: px,
      y: py,
      layer: 0,
    };
    scene.instances.push(inst);
    this.selectedInstId = inst.id;
    this.callbacks.onChange();
    this.redraw();
    this.renderInspector();
  }

  private bindCanvasEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      const scene = this.getScene();
      if (!scene || !this.project || this.activePointerId !== null) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.canvas.setPointerCapture(e.pointerId);
      this.lastPlacedCell = '';

      const pos = this.eventToGamePos(e);

      if (this.mode === 'erase') {
        const hit = this.findInstanceAt(scene, pos.x, pos.y);
        if (hit) {
          scene.instances = scene.instances.filter((i) => i.id !== hit.id);
          if (this.selectedInstId === hit.id) this.selectedInstId = null;
          this.callbacks.onChange();
          this.redraw();
          this.renderInspector();
        }
        return;
      }

      if (this.mode === 'move') {
        const hit = this.findInstanceAt(scene, pos.x, pos.y);
        this.selectedInstId = hit?.id ?? null;
        if (hit) {
          this.draggingInst = hit;
          this.dragOffsetX = pos.x - hit.x;
          this.dragOffsetY = pos.y - hit.y;
          this.callbacks.onSelectObjectType(hit.typeId);
        }
        this.redraw();
        this.renderInspector();
        return;
      }

      // Modo place
      const objType =
        this.project.objectTypes.find((t) => t.id === this.selectedTypeId) ??
        this.project.objectTypes[0];
      if (objType) {
        this.placeAt(scene, objType, pos.x, pos.y);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      const scene = this.getScene();
      if (!scene || !this.project) return;
      const pos = this.eventToGamePos(e);

      if (this.mode === 'move' && this.draggingInst) {
        this.draggingInst.x = this.snap(pos.x - this.dragOffsetX);
        this.draggingInst.y = this.snap(pos.y - this.dragOffsetY);
        this.redraw();
        this.renderInspector();
      } else if (this.mode === 'place' && this.snapGrid > 0) {
        const objType =
          this.project.objectTypes.find((t) => t.id === this.selectedTypeId) ??
          this.project.objectTypes[0];
        if (objType) this.placeAt(scene, objType, pos.x, pos.y);
      } else if (this.mode === 'erase') {
        const hit = this.findInstanceAt(scene, pos.x, pos.y);
        if (hit) {
          scene.instances = scene.instances.filter((i) => i.id !== hit.id);
          this.callbacks.onChange();
          this.redraw();
        }
      }
    });

    const endPtr = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      if (this.draggingInst) {
        this.draggingInst = null;
        this.callbacks.onChange();
      }
      this.lastPlacedCell = '';
    };
    this.canvas.addEventListener('pointerup', endPtr);
    this.canvas.addEventListener('pointercancel', endPtr);
  }

  private renderAll(): void {
    if (!this.project) return;
    this.sceneSelect.innerHTML = '';
    for (const s of this.project.scenes) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.name;
      if (s.id === this.currentSceneId) opt.selected = true;
      this.sceneSelect.appendChild(opt);
    }

    const isStart = this.project.startSceneId === this.currentSceneId;
    this.startBadge.textContent = isStart ? '⭐ Escena inicial' : '☆ Hacer inicial';
    this.startBadge.classList.toggle('active', isStart);

    const curScene = this.getScene();
    this.clearImgBgBtn.classList.toggle('hidden', !curScene?.background);

    const wrap = this.canvas.parentElement;
    if (wrap) this.fitCanvas(wrap);
    this.renderInspector();
  }

  private renderInspector(): void {
    this.inspectorEl.innerHTML = '';
    const scene = this.getScene();
    if (!scene || !this.project) return;
    const inst = scene.instances.find((i) => i.id === this.selectedInstId);

    if (!inst) {
      this.inspectorEl.innerHTML = `<span class="muted-label">Tocá el escenario para colocar objetos. Usá ✋ Mover para seleccionar uno (${scene.instances.length} en escena).</span>`;
      return;
    }

    const type = this.project.objectTypes.find((t) => t.id === inst.typeId);
    const info = document.createElement('span');
    info.innerHTML = `<strong>${type?.name ?? 'Objeto'}</strong> · x: ${inst.x}, y: ${inst.y} · capa: ${inst.layer}`;

    const btns = document.createElement('div');
    btns.className = 'tool-group';

    const dupBtn = document.createElement('button');
    dupBtn.type = 'button';
    dupBtn.className = 'btn';
    dupBtn.textContent = '📋 Duplicar';
    dupBtn.addEventListener('click', () => {
      const copy: SceneInstance = {
        id: uid('inst'),
        typeId: inst.typeId,
        x: inst.x + (this.snapGrid || 8),
        y: inst.y,
        layer: inst.layer,
      };
      scene.instances.push(copy);
      this.selectedInstId = copy.id;
      this.callbacks.onChange();
      this.redraw();
      this.renderInspector();
    });

    const frontBtn = document.createElement('button');
    frontBtn.type = 'button';
    frontBtn.className = 'btn';
    frontBtn.textContent = '⬆ Al frente';
    frontBtn.addEventListener('click', () => {
      inst.layer += 1;
      this.callbacks.onChange();
      this.redraw();
      this.renderInspector();
    });

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'btn';
    backBtn.textContent = '⬇ Al fondo';
    backBtn.addEventListener('click', () => {
      inst.layer -= 1;
      this.callbacks.onChange();
      this.redraw();
      this.renderInspector();
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn danger';
    delBtn.textContent = '🗑 Borrar';
    delBtn.addEventListener('click', () => {
      scene.instances = scene.instances.filter((i) => i.id !== inst.id);
      this.selectedInstId = null;
      this.callbacks.onChange();
      this.redraw();
      this.renderInspector();
    });

    btns.append(dupBtn, frontBtn, backBtn, delBtn);
    this.inspectorEl.append(info, btns);
  }

  private redraw(): void {
    const scene = this.getScene();
    if (!scene || !this.project) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = paletteIndexToCss(scene.bgColor);
    ctx.fillRect(0, 0, w, h);

    if (scene.background?.blobKey) {
      const img = this.bgImageCache.get(scene.background.blobKey);
      if (img) ctx.drawImage(img, 0, 0, w, h);
    }

    // Grilla sutil del imán
    if (this.snapGrid > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = this.snapGrid; x < w; x += this.snapGrid) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = this.snapGrid; y < h; y += this.snapGrid) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
    }

    const sorted = scene.instances.slice().sort((a, b) => a.layer - b.layer);
    for (const inst of sorted) {
      const objType = this.project.objectTypes.find((t) => t.id === inst.typeId);
      if (!objType) continue;
      const sprite = this.spriteCache.getCanvas(objType);
      ctx.drawImage(sprite, Math.round(inst.x), Math.round(inst.y));

      if (inst.id === this.selectedInstId) {
        ctx.strokeStyle = '#2ce8f5';
        ctx.lineWidth = 1;
        ctx.strokeRect(inst.x + 0.5, inst.y + 0.5, objType.size - 1, objType.size - 1);
      }
    }
  }
}
