import { describe, expect, it } from 'vitest';
import {
  ENDESGA_32,
  decodePixels,
  encodePixels,
  nearestPaletteIndex,
  paletteIndexToRgba,
  resizePixels,
} from '../src/model/palette';

describe('palette', () => {
  it('mapea transparencia y colores exactos de Endesga 32', () => {
    expect(nearestPaletteIndex(255, 0, 0, 0)).toBe(0);
    expect(nearestPaletteIndex(255, 255, 255, 255)).toBe(20); // #ffffff
    expect(nearestPaletteIndex(0x18, 0x14, 0x25, 255)).toBe(26); // #181425
    expect(ENDESGA_32).toHaveLength(32);
    expect(paletteIndexToRgba(0)).toEqual([0, 0, 0, 0]);
    expect(paletteIndexToRgba(20)).toEqual([255, 255, 255, 255]);
  });

  it('cuantiza un gradiente siempre dentro de 1..32', () => {
    for (let r = 0; r <= 255; r += 51) {
      for (let g = 0; g <= 255; g += 51) {
        for (let b = 0; b <= 255; b += 85) {
          const idx = nearestPaletteIndex(r, g, b, 255);
          expect(idx).toBeGreaterThanOrEqual(1);
          expect(idx).toBeLessThanOrEqual(32);
        }
      }
    }
  });

  it('encodePixels/decodePixels preserva datos para 16, 32 y 64', () => {
    for (const size of [16, 32, 64] as const) {
      const src = new Uint8Array(size * size);
      for (let i = 0; i < src.length; i++) {
        src[i] = i % 33;
      }
      const b64 = encodePixels(src);
      const out = decodePixels(b64, size);
      expect(out).toEqual(src);
    }
  });

  it('resizePixels centra el dibujo al agrandar o achicar', () => {
    const src = new Uint8Array(16 * 16);
    src[0] = 12; // esquina sup izq del 16x16
    const bigger = resizePixels(src, 16, 32);
    expect(bigger.length).toBe(32 * 32);
    expect(bigger[8 * 32 + 8]).toBe(12);

    const smaller = resizePixels(bigger, 32, 16);
    expect(smaller[0]).toBe(12);
  });
});
