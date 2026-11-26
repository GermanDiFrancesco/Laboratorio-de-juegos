import { decodePixels, paletteIndexToRgba, type SpriteSize } from '../model/palette';
import type { ObjectType } from '../model/types';

interface CacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
}

/**
 * Convierte sprites indexados a canvases offscreen cacheados por ObjectType.
 */
export class SpriteCache {
  private readonly cache = new Map<string, CacheEntry>();

  getCanvas(obj: ObjectType): HTMLCanvasElement {
    const key = `${obj.size}:${obj.pixels}`;
    const existing = this.cache.get(obj.id);
    if (existing && existing.key === key) {
      return existing.canvas;
    }

    const canvas = document.createElement('canvas');
    canvas.width = obj.size;
    canvas.height = obj.size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const imgData = ctx.createImageData(obj.size, obj.size);
      const indices = decodePixels(obj.pixels, obj.size);
      for (let i = 0; i < indices.length; i++) {
        const [r, g, b, a] = paletteIndexToRgba(indices[i]);
        const o = i * 4;
        imgData.data[o] = r;
        imgData.data[o + 1] = g;
        imgData.data[o + 2] = b;
        imgData.data[o + 3] = a;
      }
      ctx.putImageData(imgData, 0, 0);
    }

    this.cache.set(obj.id, { key, canvas });
    return canvas;
  }

  invalidate(typeId: string): void {
    this.cache.delete(typeId);
  }

  clear(): void {
    this.cache.clear();
  }
}

export function renderPixelsToCanvas(
  pixels: Uint8Array,
  size: SpriteSize,
  target: HTMLCanvasElement,
): void {
  if (target.width !== size || target.height !== size) {
    target.width = size;
    target.height = size;
  }
  const ctx = target.getContext('2d');
  if (!ctx) return;
  const imgData = ctx.createImageData(size, size);
  for (let i = 0; i < pixels.length; i++) {
    const [r, g, b, a] = paletteIndexToRgba(pixels[i]);
    const o = i * 4;
    imgData.data[o] = r;
    imgData.data[o + 1] = g;
    imgData.data[o + 2] = b;
    imgData.data[o + 3] = a;
  }
  ctx.putImageData(imgData, 0, 0);
}
