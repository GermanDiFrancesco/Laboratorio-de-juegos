import { encodePixels } from '../model/palette';

export function asciiSprite16(rows: string[], map: Record<string, number>): string {
  const arr = new Uint8Array(16 * 16);
  for (let y = 0; y < 16; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < 16; x++) {
      const ch = row[x] ?? '.';
      arr[y * 16 + x] = map[ch] ?? 0;
    }
  }
  return encodePixels(arr);
}
