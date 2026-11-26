import {
  ENDESGA_32,
  decodePixels,
  encodePixels,
  paletteIndexToCss,
  resizePixels,
  type SpriteSize,
} from '../model/palette';
import type { ObjectType } from '../model/types';
import { renderPixelsToCanvas } from '../render/spriteCache';

type PixelTool = 'pencil' | 'eraser' | 'bucket' | 'eyedropper';

export interface PixelEditorCallbacks {
  onChange: (obj: ObjectType) => void;
  confirmResize: (from: SpriteSize, to: SpriteSize) => Promise<boolean>;
}

/**
 * Editor pixel-art minimalista táctil (16/32/64 px, paleta Endesga 32 + transparente).
 */
export class PixelEditor {
  readonly root: HTMLElement;
  private obj: ObjectType | null = null;
  private pixels: Uint8Array = new Uint8Array(16 * 16);
  private size: SpriteSize = 16;
  private tool: PixelTool = 'pencil';
  private selectedColor = 18;
  private mirrorX = false;

  private undoStack: Uint8Array[] = [];
  private redoStack: Uint8Array[] = [];
  private beforeStroke: Uint8Array | null = null;
  private activePointerId: number | null = null;
  private lastCell: { x: number; y: number } | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly previewCanvas: HTMLCanvasElement;
  private readonly sizeButtons = new Map<SpriteSize, HTMLButtonElement>();
  private readonly toolButtons = new Map<PixelTool, HTMLButtonElement>();
  private readonly mirrorBtn: HTMLButtonElement;
  private readonly undoBtn: HTMLButtonElement;
  private readonly redoBtn: HTMLButtonElement;
  private readonly colorButtons: HTMLButtonElement[] = [];
  private readonly callbacks: PixelEditorCallbacks;
  private readonly resizeObserver: ResizeObserver;

  constructor(callbacks: PixelEditorCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'pixel-editor';

    // Barra de herramientas compacta
    const toolbar = document.createElement('div');
    toolbar.className = 'sub-toolbar pixel-toolbar';

    const toolsGroup = document.createElement('div');
    toolsGroup.className = 'seg-group';
    const tools: Array<{ id: PixelTool; label: string; icon: string }> = [
      { id: 'pencil', label: 'Lápiz', icon: '✏️' },
      { id: 'eraser', label: 'Borrar', icon: '🧽' },
      { id: 'bucket', label: 'Balde', icon: '🪣' },
      { id: 'eyedropper', label: 'Gotero', icon: '💧' },
    ];
    for (const t of tools) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn tool-btn';
      btn.innerHTML = `<span class="ico">${t.icon}</span><span>${t.label}</span>`;
      btn.addEventListener('click', () => this.setTool(t.id));
      this.toolButtons.set(t.id, btn);
      toolsGroup.appendChild(btn);
    }

    this.mirrorBtn = document.createElement('button');
    this.mirrorBtn.type = 'button';
    this.mirrorBtn.className = 'btn-flat tool-btn';
    this.mirrorBtn.innerHTML = `<span class="ico">🪞</span><span>Espejo</span>`;
    this.mirrorBtn.addEventListener('click', () => {
      this.mirrorX = !this.mirrorX;
      this.mirrorBtn.classList.toggle('active', this.mirrorX);
    });

    const historyGroup = document.createElement('div');
    historyGroup.className = 'tool-group';
    this.undoBtn = document.createElement('button');
    this.undoBtn.type = 'button';
    this.undoBtn.className = 'btn-flat tool-btn';
    this.undoBtn.textContent = '↩';
    this.undoBtn.title = 'Deshacer';
    this.undoBtn.addEventListener('click', () => this.undo());

    this.redoBtn = document.createElement('button');
    this.redoBtn.type = 'button';
    this.redoBtn.className = 'btn-flat tool-btn';
    this.redoBtn.textContent = '↪';
    this.redoBtn.title = 'Rehacer';
    this.redoBtn.addEventListener('click', () => this.redo());

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn-flat danger-text';
    clearBtn.textContent = '🗑 Limpiar';
    clearBtn.addEventListener('click', () => this.clearAll());

    historyGroup.append(this.undoBtn, this.redoBtn, clearBtn);

    const sizeGroup = document.createElement('div');
    sizeGroup.className = 'seg-group';
    for (const s of [16, 32, 64] as const) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'seg-btn size-btn';
      btn.textContent = `${s}×${s}`;
      btn.addEventListener('click', () => void this.changeSize(s));
      this.sizeButtons.set(s, btn);
      sizeGroup.appendChild(btn);
    }

    const previewWrap = document.createElement('div');
    previewWrap.className = 'pixel-preview-wrap';
    previewWrap.innerHTML = `<span class="muted-label">1:1</span>`;
    this.previewCanvas = document.createElement('canvas');
    this.previewCanvas.className = 'pixel-preview-canvas';
    previewWrap.appendChild(this.previewCanvas);

    const sep1 = document.createElement('span');
    sep1.className = 'toolbar-sep';
    const sep2 = document.createElement('span');
    sep2.className = 'toolbar-sep';
    const sep3 = document.createElement('span');
    sep3.className = 'toolbar-sep';

    toolbar.append(toolsGroup, this.mirrorBtn, sep1, historyGroup, sep2, sizeGroup, sep3, previewWrap);

    // Área central de lienzo
    const canvasWrap = document.createElement('div');
    canvasWrap.className = 'pixel-canvas-wrap';
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'pixel-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    canvasWrap.appendChild(this.canvas);

    // Paleta de 32 colores + transparente
    const paletteBar = document.createElement('div');
    paletteBar.className = 'pixel-palette';

    const transpBtn = document.createElement('button');
    transpBtn.type = 'button';
    transpBtn.className = 'swatch swatch-transparent';
    transpBtn.title = 'Transparente';
    transpBtn.addEventListener('click', () => this.setColor(0));
    this.colorButtons.push(transpBtn);
    paletteBar.appendChild(transpBtn);

    for (let i = 1; i <= ENDESGA_32.length; i++) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'swatch';
      sw.style.backgroundColor = ENDESGA_32[i - 1];
      sw.title = `Color ${i}`;
      sw.addEventListener('click', () => this.setColor(i));
      this.colorButtons.push(sw);
      paletteBar.appendChild(sw);
    }

    this.root.append(toolbar, canvasWrap, paletteBar);

    this.bindCanvasEvents();
    this.setTool('pencil');
    this.setColor(18);
    this.updateHistoryButtons();

    this.resizeObserver = new ResizeObserver(() => this.fitCanvas(canvasWrap));
    this.resizeObserver.observe(canvasWrap);
  }

  setObject(obj: ObjectType | null): void {
    this.obj = obj;
    this.undoStack = [];
    this.redoStack = [];
    this.beforeStroke = null;
    if (!obj) {
      this.size = 16;
      this.pixels = new Uint8Array(16 * 16);
    } else {
      this.size = obj.size;
      this.pixels = decodePixels(obj.pixels, obj.size);
    }
    this.updateSizeButtons();
    this.updateHistoryButtons();
    this.redraw();
  }

  destroy(): void {
    this.resizeObserver.disconnect();
  }

  private fitCanvas(wrap: HTMLElement): void {
    const rect = wrap.getBoundingClientRect();
    const side = Math.max(160, Math.floor(Math.min(rect.width - 16, rect.height - 16)));
    const snapped = Math.max(this.size, Math.floor(side / this.size) * this.size);
    if (this.canvas.width !== snapped || this.canvas.height !== snapped) {
      this.canvas.width = snapped;
      this.canvas.height = snapped;
      this.redraw();
    }
  }

  private setTool(tool: PixelTool): void {
    this.tool = tool;
    for (const [id, btn] of this.toolButtons) {
      btn.classList.toggle('active', id === tool);
    }
  }

  private setColor(index: number): void {
    this.selectedColor = index;
    if (index === 0 && this.tool === 'pencil') {
      this.setTool('eraser');
    } else if (index > 0 && this.tool === 'eraser') {
      this.setTool('pencil');
    }
    for (let i = 0; i < this.colorButtons.length; i++) {
      this.colorButtons[i].classList.toggle('active', i === index);
    }
  }

  private updateSizeButtons(): void {
    for (const [s, btn] of this.sizeButtons) {
      btn.classList.toggle('active', s === this.size);
    }
  }

  private updateHistoryButtons(): void {
    this.undoBtn.disabled = this.undoStack.length === 0;
    this.redoBtn.disabled = this.redoStack.length === 0;
  }

  private pushUndoSnapshot(snapshot: Uint8Array): void {
    this.undoStack.push(new Uint8Array(snapshot));
    if (this.undoStack.length > 50) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    this.updateHistoryButtons();
  }

  private undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(new Uint8Array(this.pixels));
    this.pixels = prev;
    this.commit();
    this.updateHistoryButtons();
  }

  private redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(new Uint8Array(this.pixels));
    this.pixels = next;
    this.commit();
    this.updateHistoryButtons();
  }

  private clearAll(): void {
    if (!this.obj) return;
    this.pushUndoSnapshot(this.pixels);
    this.pixels = new Uint8Array(this.size * this.size);
    this.commit();
  }

  private async changeSize(newSize: SpriteSize): Promise<void> {
    if (!this.obj || newSize === this.size) return;
    const ok = await this.callbacks.confirmResize(this.size, newSize);
    if (!ok) return;
    this.pushUndoSnapshot(this.pixels);
    this.pixels = resizePixels(this.pixels, this.size, newSize);
    this.size = newSize;
    this.obj.size = newSize;
    this.updateSizeButtons();
    const wrap = this.canvas.parentElement;
    if (wrap) this.fitCanvas(wrap);
    this.commit();
  }

  private commit(): void {
    if (!this.obj) return;
    this.obj.pixels = encodePixels(this.pixels);
    this.redraw();
    this.callbacks.onChange(this.obj);
  }

  private bindCanvasEvents(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.obj) return;
      if (this.activePointerId !== null) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.canvas.setPointerCapture(e.pointerId);

      const cell = this.eventToCell(e);
      if (!cell) return;

      if (this.tool === 'eyedropper') {
        const picked = this.pixels[cell.y * this.size + cell.x];
        this.setColor(picked);
        if (picked > 0) this.setTool('pencil');
        return;
      }

      if (this.tool === 'bucket') {
        this.pushUndoSnapshot(this.pixels);
        this.floodFill(cell.x, cell.y, this.selectedColor);
        if (this.mirrorX) {
          this.floodFill(this.size - 1 - cell.x, cell.y, this.selectedColor);
        }
        this.commit();
        return;
      }

      this.beforeStroke = new Uint8Array(this.pixels);
      this.lastCell = cell;
      this.paintPoint(cell.x, cell.y);
      this.redraw();
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId || !this.beforeStroke) return;
      const cell = this.eventToCell(e);
      if (!cell) return;
      if (this.lastCell) {
        this.paintLine(this.lastCell.x, this.lastCell.y, cell.x, cell.y);
      } else {
        this.paintPoint(cell.x, cell.y);
      }
      this.lastCell = cell;
      this.redraw();
    });

    const finishStroke = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      this.activePointerId = null;
      this.lastCell = null;
      if (this.beforeStroke) {
        let changed = false;
        for (let i = 0; i < this.pixels.length; i++) {
          if (this.pixels[i] !== this.beforeStroke[i]) {
            changed = true;
            break;
          }
        }
        if (changed) {
          this.pushUndoSnapshot(this.beforeStroke);
          this.commit();
        }
        this.beforeStroke = null;
      }
    };

    this.canvas.addEventListener('pointerup', finishStroke);
    this.canvas.addEventListener('pointercancel', finishStroke);
  }

  private eventToCell(e: PointerEvent): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * this.size);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * this.size);
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return null;
    return { x, y };
  }

  private paintPoint(x: number, y: number): void {
    const val = this.tool === 'eraser' ? 0 : this.selectedColor;
    this.pixels[y * this.size + x] = val;
    if (this.mirrorX) {
      const mx = this.size - 1 - x;
      this.pixels[y * this.size + mx] = val;
    }
  }

  private paintLine(x0: number, y0: number, x1: number, y1: number): void {
    let cx = x0;
    let cy = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      this.paintPoint(cx, cy);
      if (cx === x1 && cy === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
  }

  private floodFill(startX: number, startY: number, replacement: number): void {
    const target = this.pixels[startY * this.size + startX];
    if (target === replacement) return;
    const queue: number[] = [startX, startY];
    const visited = new Uint8Array(this.size * this.size);
    visited[startY * this.size + startX] = 1;

    while (queue.length > 0) {
      const y = queue.pop()!;
      const x = queue.pop()!;
      this.pixels[y * this.size + x] = replacement;

      const neighbors = [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ];
      for (const [nx, ny] of neighbors) {
        if (nx < 0 || ny < 0 || nx >= this.size || ny >= this.size) continue;
        const idx = ny * this.size + nx;
        if (visited[idx]) continue;
        if (this.pixels[idx] !== target) continue;
        visited[idx] = 1;
        queue.push(nx, ny);
      }
    }
  }

  private redraw(): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    const cell = w / this.size;

    ctx.clearRect(0, 0, w, h);

    // Damero de transparencia
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#2b3048' : '#23273b';
        ctx.fillRect(x * cell, y * cell, cell, cell);
        const idx = this.pixels[y * this.size + x];
        if (idx > 0) {
          ctx.fillStyle = paletteIndexToCss(idx);
          ctx.fillRect(x * cell, y * cell, cell, cell);
        }
      }
    }

    // Grilla sutil
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < this.size; i++) {
      const pos = Math.round(i * cell) + 0.5;
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, h);
      ctx.moveTo(0, pos);
      ctx.lineTo(w, pos);
    }
    ctx.stroke();

    if (this.mirrorX) {
      ctx.strokeStyle = 'rgba(44, 232, 245, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const mid = Math.round(w / 2) + 0.5;
      ctx.moveTo(mid, 0);
      ctx.lineTo(mid, h);
      ctx.stroke();
    }

    renderPixelsToCanvas(this.pixels, this.size, this.previewCanvas);
  }
}
