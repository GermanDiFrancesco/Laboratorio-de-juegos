import { describe, expect, it } from 'vitest';
import { getSfxrPreset, synthesizeSfxr, type SfxrPresetName } from '../src/audio/sfxr';

describe('sfxr', () => {
  const presets: SfxrPresetName[] = [
    'moneda',
    'salto',
    'disparo',
    'explosion',
    'golpe',
    'powerup',
    'melodiaLoop',
    'azar',
  ];

  it('genera buffers no vacíos ni silenciosos para todos los presets', () => {
    for (const p of presets) {
      const params = getSfxrPreset(p);
      const buf = synthesizeSfxr(params, 22050);
      expect(buf.length).toBeGreaterThan(200);
      let maxAbs = 0;
      for (let i = 0; i < buf.length; i++) {
        expect(Number.isFinite(buf[i])).toBe(true);
        const a = Math.abs(buf[i]);
        if (a > maxAbs) maxAbs = a;
      }
      expect(maxAbs).toBeGreaterThan(0.05);
    }
  });
});
