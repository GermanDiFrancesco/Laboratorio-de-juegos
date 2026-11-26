import type { SfxrParams, WaveType } from '../model/types';

export type SfxrPresetName =
  | 'moneda'
  | 'salto'
  | 'disparo'
  | 'explosion'
  | 'golpe'
  | 'powerup'
  | 'melodiaLoop'
  | 'azar';

export function getSfxrPreset(name: SfxrPresetName): SfxrParams {
  switch (name) {
    case 'moneda':
      return {
        wave: 'square',
        freq: 880,
        slide: 0.45,
        attack: 0.005,
        sustain: 0.06,
        decay: 0.14,
        vibratoDepth: 0,
        vibratoSpeed: 0,
        volume: 0.55,
      };
    case 'salto':
      return {
        wave: 'square',
        freq: 260,
        slide: 0.65,
        attack: 0.005,
        sustain: 0.08,
        decay: 0.16,
        vibratoDepth: 0,
        vibratoSpeed: 0,
        volume: 0.5,
      };
    case 'disparo':
      return {
        wave: 'sawtooth',
        freq: 760,
        slide: -0.75,
        attack: 0.002,
        sustain: 0.04,
        decay: 0.14,
        vibratoDepth: 0,
        vibratoSpeed: 0,
        volume: 0.5,
      };
    case 'explosion':
      return {
        wave: 'noise',
        freq: 180,
        slide: -0.45,
        attack: 0.005,
        sustain: 0.15,
        decay: 0.38,
        vibratoDepth: 0,
        vibratoSpeed: 0,
        volume: 0.65,
      };
    case 'golpe':
      return {
        wave: 'noise',
        freq: 340,
        slide: -0.6,
        attack: 0.002,
        sustain: 0.03,
        decay: 0.12,
        vibratoDepth: 0,
        vibratoSpeed: 0,
        volume: 0.6,
      };
    case 'powerup':
      return {
        wave: 'triangle' as unknown as WaveType,
        freq: 440,
        slide: 0.7,
        attack: 0.01,
        sustain: 0.18,
        decay: 0.25,
        vibratoDepth: 25,
        vibratoSpeed: 18,
        volume: 0.55,
      };
    case 'melodiaLoop':
      return {
        wave: 'square',
        freq: 330,
        slide: 0,
        attack: 0.01,
        sustain: 0.14,
        decay: 0.06,
        vibratoDepth: 0,
        vibratoSpeed: 0,
        volume: 0.35,
        notes: [262, 330, 392, 523, 392, 330, 294, 392],
        noteSpeed: 0.2,
      };
    case 'azar': {
      const waves: WaveType[] = ['square', 'sawtooth', 'sine', 'noise'];
      return {
        wave: waves[Math.floor(Math.random() * waves.length)],
        freq: 140 + Math.round(Math.random() * 860),
        slide: Math.round((Math.random() * 1.6 - 0.8) * 100) / 100,
        attack: 0.005,
        sustain: Math.round((0.04 + Math.random() * 0.16) * 100) / 100,
        decay: Math.round((0.08 + Math.random() * 0.25) * 100) / 100,
        vibratoDepth: Math.random() > 0.65 ? 20 : 0,
        vibratoSpeed: 14,
        volume: 0.55,
      };
    }
  }
}

/**
 * Sintetiza un buffer mono estilo sfxr sin depender del DOM/WebAudio (testeable en Node).
 */
export function synthesizeSfxr(params: SfxrParams, sampleRate = 22050): Float32Array {
  // Si trae secuencia de notas (música de fondo en loop), concatenamos cada nota
  if (params.notes && params.notes.length > 0) {
    const noteSec = Math.max(0.08, params.noteSpeed ?? 0.2);
    const perNoteSamples = Math.max(1, Math.floor(noteSec * sampleRate));
    const total = perNoteSamples * params.notes.length;
    const out = new Float32Array(total);
    for (let n = 0; n < params.notes.length; n++) {
      const noteBuf = synthesizeSingleTone(
        {
          ...params,
          notes: undefined,
          freq: params.notes[n],
          attack: 0.008,
          sustain: noteSec * 0.55,
          decay: noteSec * 0.37,
        },
        sampleRate,
        perNoteSamples,
      );
      out.set(noteBuf, n * perNoteSamples);
    }
    return out;
  }

  return synthesizeSingleTone(params, sampleRate);
}

function synthesizeSingleTone(
  params: SfxrParams,
  sampleRate: number,
  fixedSamples?: number,
): Float32Array {
  const attack = Math.max(0.001, params.attack || 0.005);
  const sustain = Math.max(0.01, params.sustain || 0.08);
  const decay = Math.max(0.02, params.decay || 0.15);
  const totalSec = attack + sustain + decay;
  const numSamples = fixedSamples ?? Math.max(64, Math.floor(totalSec * sampleRate));
  const buf = new Float32Array(numSamples);

  const aSamples = Math.max(1, Math.floor(attack * sampleRate));
  const sSamples = Math.max(1, Math.floor(sustain * sampleRate));
  const dSamples = Math.max(1, numSamples - aSamples - sSamples);

  let phase = 0;
  let vibPhase = 0;
  let freq = Math.max(40, Math.min(4000, params.freq || 440));
  const slidePerSample = (params.slide || 0) * (freq / Math.max(1, numSamples)) * 1.5;

  // LFSR simple para ruido retro
  let lfsr = 0x5555;
  let noiseHold = 0;
  let noiseVal = 0;

  const wave = (params.wave as string) === 'triangle' ? 'sine' : params.wave;
  const vol = Math.max(0.05, Math.min(1, params.volume ?? 0.5));

  for (let i = 0; i < numSamples; i++) {
    // Envolvente ASD
    let env = 1;
    if (i < aSamples) {
      env = i / aSamples;
    } else if (i >= aSamples + sSamples) {
      const di = i - aSamples - sSamples;
      env = Math.max(0, 1 - di / dSamples);
    }

    freq = Math.max(35, Math.min(4500, freq + slidePerSample));
    let curFreq = freq;
    if (params.vibratoDepth > 0 && params.vibratoSpeed > 0) {
      vibPhase += (params.vibratoSpeed * Math.PI * 2) / sampleRate;
      curFreq = Math.max(35, curFreq + Math.sin(vibPhase) * params.vibratoDepth);
    }

    phase += curFreq / sampleRate;
    if (phase >= 1) phase -= Math.floor(phase);

    let sample = 0;
    if (wave === 'square') {
      sample = phase < 0.5 ? 1 : -1;
    } else if (wave === 'sawtooth') {
      sample = 2 * phase - 1;
    } else if (wave === 'sine') {
      sample = Math.sin(phase * Math.PI * 2);
    } else {
      const holdLimit = Math.max(1, Math.floor(sampleRate / Math.max(60, curFreq * 4)));
      if (++noiseHold >= holdLimit) {
        noiseHold = 0;
        const bit = ((lfsr >> 0) ^ (lfsr >> 2) ^ (lfsr >> 3) ^ (lfsr >> 5)) & 1;
        lfsr = (lfsr >> 1) | (bit << 15);
        noiseVal = lfsr & 1 ? 1 : -1;
      }
      sample = noiseVal;
    }

    buf[i] = sample * env * vol;
  }

  return buf;
}
