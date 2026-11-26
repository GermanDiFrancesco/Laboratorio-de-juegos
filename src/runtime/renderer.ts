import { paletteIndexToCss } from '../model/palette';
import { drawBitmapText, measureBitmapText } from '../render/bitmapFont';
import type { SpriteCache } from '../render/spriteCache';
import type { GameEngine } from './engine';
import type { RuntimeInstance } from './instance';

/**
 * Renderiza el estado actual del motor al canvas interno de baja resolución
 * y luego lo escala nítidamente al canvas visible en pantalla.
 */
export class GameRenderer {
  readonly bufferCanvas: HTMLCanvasElement;
  private readonly bufferCtx: CanvasRenderingContext2D;
  private readonly spriteCache: SpriteCache;
  private readonly bgImages = new Map<string, HTMLImageElement>();

  constructor(spriteCache: SpriteCache, width: number, height: number) {
    this.spriteCache = spriteCache;
    this.bufferCanvas = document.createElement('canvas');
    this.bufferCanvas.width = width;
    this.bufferCanvas.height = height;
    this.bufferCtx = this.bufferCanvas.getContext('2d')!;
    this.bufferCtx.imageSmoothingEnabled = false;
  }

  setBackgroundImage(blobKey: string, img: HTMLImageElement): void {
    this.bgImages.set(blobKey, img);
  }

  render(engine: GameEngine, targetCanvas: HTMLCanvasElement): void {
    const w = engine.width;
    const h = engine.height;
    if (this.bufferCanvas.width !== w || this.bufferCanvas.height !== h) {
      this.bufferCanvas.width = w;
      this.bufferCanvas.height = h;
    }

    const ctx = this.bufferCtx;
    ctx.imageSmoothingEnabled = false;

    // 1. Fondo
    const scene = engine.currentScene;
    ctx.fillStyle = paletteIndexToCss(scene?.bgColor ?? 26);
    ctx.fillRect(0, 0, w, h);

    if (scene?.background?.blobKey) {
      const bgImg = this.bgImages.get(scene.background.blobKey);
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, w, h);
      }
    }

    // 2. Instancias ordenadas por capa (manteniendo orden de creación)
    const sorted = engine.instances.slice().sort((a, b) => a.layer - b.layer || a.id - b.id);
    for (let i = 0; i < sorted.length; i++) {
      const inst = sorted[i];
      if (!inst.visible || inst.destroyed) continue;
      const spriteType = engine.typeMap.get(inst.imageTypeId) ?? engine.typeMap.get(inst.typeId);
      if (!spriteType) continue;
      const spriteCanvas = this.spriteCache.getCanvas(spriteType);

      const drawX = Math.round(inst.x);
      const drawY = Math.round(inst.y);
      const drawW = Math.max(1, Math.round(inst.width));
      const drawH = Math.max(1, Math.round(inst.height));

      if (inst.flipX) {
        ctx.save();
        ctx.translate(drawX + drawW, drawY);
        ctx.scale(-1, 1);
        ctx.drawImage(spriteCanvas, 0, 0, drawW, drawH);
        ctx.restore();
      } else {
        ctx.drawImage(spriteCanvas, drawX, drawY, drawW, drawH);
      }
    }

    // 3. Globos de "decir"
    for (let i = 0; i < sorted.length; i++) {
      const inst = sorted[i];
      if (!inst.visible || inst.destroyed || !inst.say) continue;
      this.drawSpeechBubble(ctx, inst, w);
    }

    // 4. Monitores de variables globales
    let monY = 4;
    for (const v of engine.project.globals) {
      if (!v.monitor) continue;
      let text: string;
      if (v.kind === 'var') {
        text = `${v.name}: ${engine.rt.g[v.id] ?? 0}`;
      } else {
        const list = engine.rt.gl[v.id] ?? [];
        text = `${v.name}: [${list.slice(0, 4).join(', ')}${list.length > 4 ? '...' : ''}]`;
      }
      const m = measureBitmapText(text, 1);
      ctx.fillStyle = 'rgba(24, 20, 37, 0.8)';
      ctx.fillRect(3, monY - 1, m.width + 6, m.height + 4);
      ctx.strokeStyle = '#0099db';
      ctx.lineWidth = 1;
      ctx.strokeRect(3.5, monY - 0.5, m.width + 5, m.height + 3);
      drawBitmapText(ctx, text, 6, monY + 1, '#ffffff', 1);
      monY += m.height + 7;
    }

    // 5. Escalar al canvas visible manteniendo píxel nítido
    const tCtx = targetCanvas.getContext('2d');
    if (tCtx) {
      tCtx.imageSmoothingEnabled = false;
      tCtx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
      tCtx.drawImage(this.bufferCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  private drawSpeechBubble(
    ctx: CanvasRenderingContext2D,
    inst: RuntimeInstance,
    sceneWidth: number,
  ): void {
    if (!inst.say) return;
    const text = inst.say.text;
    const { width: tw, height: th } = measureBitmapText(text, 1);
    const padX = 4;
    const padY = 3;
    const boxW = tw + padX * 2;
    const boxH = th + padY * 2;

    let bx = Math.round(inst.x + inst.width * 0.5 - boxW * 0.5);
    bx = Math.max(2, Math.min(sceneWidth - boxW - 2, bx));
    let by = Math.round(inst.y - boxH - 3);
    if (by < 2) {
      by = Math.round(inst.y + inst.height + 3);
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = '#181425';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
    drawBitmapText(ctx, text, bx + padX, by + padY, '#181425', 1);
  }
}
