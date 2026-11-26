export type SpriteSize = 16 | 32 | 64;

/**
 * Paleta Endesga 32 (índices 1..32). El índice 0 representa transparente.
 */
export const ENDESGA_32: readonly string[] = [
  '#be4a2f', '#d77643', '#ead4aa', '#e4a672', '#b86f50', '#733e39', '#3e2731', '#a22633',
  '#e43b44', '#f77622', '#feae34', '#fee761', '#63c74d', '#3e8948', '#265c42', '#193c3e',
  '#124e89', '#0099db', '#2ce8f5', '#ffffff', '#c0cbdc', '#8b9bb4', '#5a6988', '#3a4466',
  '#262b44', '#181425', '#ff0044', '#68386c', '#b55088', '#f6757a', '#e8b796', '#c28569',
];

const PALETTE_RGB: ReadonlyArray<readonly [number, number, number]> = ENDESGA_32.map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]);

/**
 * Convierte un índice de paleta (0..32) a tupla RGBA [0..255].
 */
export function paletteIndexToRgba(index: number): [number, number, number, number] {
  if (index <= 0 || index > ENDESGA_32.length) {
    return [0, 0, 0, 0];
  }
  const [r, g, b] = PALETTE_RGB[index - 1];
  return [r, g, b, 255];
}

/**
 * Convierte un índice de paleta a string CSS.
 */
export function paletteIndexToCss(index: number): string {
  if (index <= 0 || index > ENDESGA_32.length) {
    return 'transparent';
  }
  return ENDESGA_32[index - 1];
}

/**
 * Devuelve el índice de paleta (0..32) más cercano en distancia redmean ponderada.
 */
export function nearestPaletteIndex(r: number, g: number, b: number, a = 255): number {
  if (a < 128) return 0;
  let bestIdx = 1;
  let bestDist = Infinity;
  for (let i = 0; i < PALETTE_RGB.length; i++) {
    const [pr, pg, pb] = PALETTE_RGB[i];
    const rMean = (r + pr) * 0.5;
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist =
      (2 + rMean / 256) * dr * dr +
      4 * dg * dg +
      (2 + (255 - rMean) / 256) * db * db;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i + 1;
    }
  }
  return bestIdx;
}

/**
 * Codifica un Uint8Array de índices de paleta a Base64 de forma segura sin desbordar el stack.
 */
export function encodePixels(data: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < data.length; i++) {
    binary += String.fromCharCode(data[i]);
  }
  return btoa(binary);
}

/**
 * Decodifica Base64 a Uint8Array de tamaño size*size.
 */
export function decodePixels(b64: string, size: number): Uint8Array {
  const expected = size * size;
  const out = new Uint8Array(expected);
  if (!b64) return out;
  const binary = atob(b64);
  const len = Math.min(binary.length, expected);
  for (let i = 0; i < len; i++) {
    const v = binary.charCodeAt(i);
    out[i] = v <= ENDESGA_32.length ? v : 0;
  }
  return out;
}

/**
 * Redimensiona un sprite centrado (recorta si es menor, rellena con 0 si es mayor).
 */
export function resizePixels(src: Uint8Array, oldSize: SpriteSize, newSize: SpriteSize): Uint8Array {
  if (oldSize === newSize) {
    return new Uint8Array(src);
  }
  const dst = new Uint8Array(newSize * newSize);
  const offset = Math.floor((newSize - oldSize) / 2);
  for (let y = 0; y < oldSize; y++) {
    const ny = y + offset;
    if (ny < 0 || ny >= newSize) continue;
    for (let x = 0; x < oldSize; x++) {
      const nx = x + offset;
      if (nx < 0 || nx >= newSize) continue;
      dst[ny * newSize + nx] = src[y * oldSize + x];
    }
  }
  return dst;
}
