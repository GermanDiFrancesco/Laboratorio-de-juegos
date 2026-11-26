import type { SoundDef } from '../model/types';
import { synthesizeSfxr } from './sfxr';

const SAMPLE_RATE = 22050;

export class SoundPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private bufferCache = new Map<string, { key: string; buffer: AudioBuffer }>();
  private activeLoops = new Map<string, AudioBufferSourceNode>();
  private activeOneShots = new Set<AudioBufferSourceNode>();
  private sounds = new Map<string, SoundDef>();

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : 1;
    }
  }

  setSounds(list: SoundDef[]): void {
    this.sounds.clear();
    for (const s of list) {
      this.sounds.set(s.id, s);
    }
  }

  invalidate(soundId: string): void {
    this.bufferCache.delete(soundId);
  }

  unlock(): void {
    try {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume();
      }
    } catch {
      // Sin soporte WebAudio
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      if (typeof this.ctx.createGain === 'function') {
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    return this.ctx;
  }

  private getBuffer(def: SoundDef): AudioBuffer | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    const key = JSON.stringify(def.params);
    const cached = this.bufferCache.get(def.id);
    if (cached && cached.key === key) {
      return cached.buffer;
    }

    const pcm = synthesizeSfxr(def.params, SAMPLE_RATE);
    const audioBuf = ctx.createBuffer(1, pcm.length, SAMPLE_RATE);
    audioBuf.copyToChannel(new Float32Array(pcm), 0);
    this.bufferCache.set(def.id, { key, buffer: audioBuf });
    return audioBuf;
  }

  play(soundId: string): void {
    const def = this.sounds.get(soundId);
    if (!def) return;
    if (def.loop) {
      this.playLoop(soundId);
      return;
    }
    this.playDef(def, false);
  }

  playLoop(soundId: string): void {
    const def = this.sounds.get(soundId);
    if (!def) return;
    if (this.activeLoops.has(soundId)) return;
    this.playDef(def, true);
  }

  playDef(def: SoundDef, loop: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const buf = this.getBuffer(def);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.connect(this.masterGain ?? ctx.destination);

    if (loop) {
      const prev = this.activeLoops.get(def.id);
      if (prev) {
        try {
          prev.stop();
        } catch {
          // ignore
        }
      }
      this.activeLoops.set(def.id, src);
      src.onended = () => {
        if (this.activeLoops.get(def.id) === src) {
          this.activeLoops.delete(def.id);
        }
      };
    } else {
      this.activeOneShots.add(src);
      src.onended = () => {
        this.activeOneShots.delete(src);
      };
    }
    src.start(0);
  }

  stopAll(): void {
    for (const src of this.activeLoops.values()) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeLoops.clear();
    for (const src of this.activeOneShots) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeOneShots.clear();
  }
}
