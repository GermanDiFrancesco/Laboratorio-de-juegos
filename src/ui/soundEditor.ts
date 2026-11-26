import { getSfxrPreset, synthesizeSfxr, type SfxrPresetName } from '../audio/sfxr';
import type { SoundPlayer } from '../audio/player';
import { uid, type Project, type SoundDef, type WaveType } from '../model/types';

export interface SoundEditorCallbacks {
  onChange: () => void;
  askName: (title: string, initial: string) => Promise<string | null>;
}

/**
 * Pestaña Sonidos: creador minimalista tipo sfxr con presets, 4 sliders y opción loop.
 */
export class SoundEditor {
  readonly root: HTMLElement;
  private project: Project | null = null;
  private selectedId: string | null = null;
  private readonly player: SoundPlayer;
  private readonly callbacks: SoundEditorCallbacks;

  private readonly listEl: HTMLElement;
  private readonly panelEl: HTMLElement;
  private readonly waveCanvas: HTMLCanvasElement;

  constructor(player: SoundPlayer, callbacks: SoundEditorCallbacks) {
    this.player = player;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'sound-editor';

    const left = document.createElement('div');
    left.className = 'sound-sidebar';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn primary';
    addBtn.textContent = '+ Nuevo sonido';
    addBtn.addEventListener('click', () => void this.createSound());

    this.listEl = document.createElement('div');
    this.listEl.className = 'sound-list';
    left.append(addBtn, this.listEl);

    this.panelEl = document.createElement('div');
    this.panelEl.className = 'sound-panel';
    this.waveCanvas = document.createElement('canvas');
    this.waveCanvas.width = 360;
    this.waveCanvas.height = 84;
    this.waveCanvas.className = 'sound-waveform';

    this.root.append(left, this.panelEl);
  }

  setProject(project: Project): void {
    this.project = project;
    this.player.setSounds(project.sounds);
    if (!this.selectedId || !project.sounds.some((s) => s.id === this.selectedId)) {
      this.selectedId = project.sounds[0]?.id ?? null;
    }
    this.render();
  }

  private getSelected(): SoundDef | null {
    if (!this.project || !this.selectedId) return null;
    return this.project.sounds.find((s) => s.id === this.selectedId) ?? null;
  }

  private async createSound(): Promise<void> {
    if (!this.project) return;
    const name = await this.callbacks.askName('Nombre del sonido', `Sonido ${this.project.sounds.length + 1}`);
    if (!name) return;
    const def: SoundDef = {
      id: uid('snd'),
      name,
      params: getSfxrPreset('moneda'),
      loop: false,
    };
    this.project.sounds.push(def);
    this.selectedId = def.id;
    this.player.setSounds(this.project.sounds);
    this.callbacks.onChange();
    this.render();
    this.player.playDef(def, def.loop);
  }

  private render(): void {
    this.listEl.innerHTML = '';
    const sounds = this.project?.sounds ?? [];

    for (const s of sounds) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'sound-item' + (s.id === this.selectedId ? ' active' : '');
      item.innerHTML = `<span>${s.loop ? '🔁' : '🔊'} ${s.name}</span>`;
      item.addEventListener('click', () => {
        this.selectedId = s.id;
        this.render();
      });
      this.listEl.appendChild(item);
    }

    this.panelEl.innerHTML = '';
    const cur = this.getSelected();
    if (!cur) {
      const empty = document.createElement('div');
      empty.className = 'empty-hint';
      empty.innerHTML =
        '<p>Todavía no hay sonidos.</p><p>Tocá <strong>+ Nuevo sonido</strong> para crear efectos retro o música en bucle.</p>';
      this.panelEl.appendChild(empty);
      return;
    }

    // Cabecera
    const head = document.createElement('div');
    head.className = 'sound-head';
    const title = document.createElement('h3');
    title.textContent = cur.name;

    const actions = document.createElement('div');
    actions.className = 'tool-group';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn primary';
    playBtn.textContent = '▶ Probar';
    playBtn.addEventListener('click', () => {
      this.player.stopAll();
      this.player.playDef(cur, cur.loop);
    });

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'btn';
    stopBtn.textContent = '⏹ Parar';
    stopBtn.addEventListener('click', () => this.player.stopAll());

    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'btn';
    renameBtn.textContent = '✏️ Renombrar';
    renameBtn.addEventListener('click', async () => {
      const next = await this.callbacks.askName('Renombrar sonido', cur.name);
      if (next) {
        cur.name = next;
        this.callbacks.onChange();
        this.render();
      }
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn danger';
    delBtn.textContent = '🗑 Borrar';
    delBtn.addEventListener('click', () => {
      if (!this.project) return;
      this.player.stopAll();
      this.project.sounds = this.project.sounds.filter((x) => x.id !== cur.id);
      this.selectedId = this.project.sounds[0]?.id ?? null;
      this.player.setSounds(this.project.sounds);
      this.callbacks.onChange();
      this.render();
    });

    actions.append(playBtn, stopBtn, renameBtn, delBtn);
    head.append(title, actions);

    // Presets rápidos
    const presetsWrap = document.createElement('div');
    presetsWrap.className = 'preset-grid';
    const presets: Array<{ id: SfxrPresetName; label: string; isLoop?: boolean }> = [
      { id: 'moneda', label: '🪙 Moneda' },
      { id: 'salto', label: '🦘 Salto' },
      { id: 'disparo', label: '🔫 Disparo' },
      { id: 'explosion', label: '💥 Explosión' },
      { id: 'golpe', label: '👊 Golpe' },
      { id: 'powerup', label: '⭐ Poder' },
      { id: 'melodiaLoop', label: '🎵 Melodía', isLoop: true },
      { id: 'azar', label: '🎲 Azar' },
    ];
    for (const p of presets) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn preset-btn';
      b.textContent = p.label;
      b.addEventListener('click', () => {
        cur.params = getSfxrPreset(p.id);
        cur.loop = Boolean(p.isLoop);
        this.commitSound(cur, true);
        this.render();
      });
      presetsWrap.appendChild(b);
    }

    // Tipo de onda + loop
    const waveRow = document.createElement('div');
    waveRow.className = 'tool-group';
    const waves: Array<{ id: WaveType; label: string }> = [
      { id: 'square', label: 'Cuadrada' },
      { id: 'sawtooth', label: 'Sierra' },
      { id: 'sine', label: 'Suave' },
      { id: 'noise', label: 'Ruido' },
    ];
    for (const w of waves) {
      const wb = document.createElement('button');
      wb.type = 'button';
      wb.className = 'btn' + (cur.params.wave === w.id ? ' active' : '');
      wb.textContent = w.label;
      wb.addEventListener('click', () => {
        cur.params.wave = w.id;
        cur.params.notes = undefined;
        this.commitSound(cur, true);
        this.render();
      });
      waveRow.appendChild(wb);
    }

    const loopLabel = document.createElement('label');
    loopLabel.className = 'check-pill';
    const loopCb = document.createElement('input');
    loopCb.type = 'checkbox';
    loopCb.checked = cur.loop;
    loopCb.addEventListener('change', () => {
      cur.loop = loopCb.checked;
      this.player.stopAll();
      this.callbacks.onChange();
      this.render();
    });
    loopLabel.append(loopCb, document.createTextNode(' 🔁 Repetir en bucle (música de fondo)'));
    waveRow.appendChild(loopLabel);

    // 4 sliders simples
    const sliders = document.createElement('div');
    sliders.className = 'sound-sliders';

    const makeSlider = (
      label: string,
      min: number,
      max: number,
      step: number,
      val: number,
      onInput: (n: number) => void,
    ) => {
      const row = document.createElement('label');
      row.className = 'slider-row';
      const span = document.createElement('span');
      span.textContent = label;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(val);
      input.addEventListener('input', () => {
        cur.params.notes = undefined;
        onInput(Number(input.value));
        this.drawWaveform(cur);
      });
      input.addEventListener('change', () => this.commitSound(cur, true));
      row.append(span, input);
      return row;
    };

    const duration = cur.params.sustain + cur.params.decay;
    sliders.append(
      makeSlider('Tono', 80, 1400, 10, cur.params.freq, (v) => {
        cur.params.freq = v;
      }),
      makeSlider('Duración', 0.06, 1.0, 0.02, duration, (v) => {
        cur.params.sustain = v * 0.4;
        cur.params.decay = v * 0.6;
      }),
      makeSlider('Deslizamiento', -1, 1, 0.05, cur.params.slide, (v) => {
        cur.params.slide = v;
      }),
      makeSlider('Volumen', 0.1, 1, 0.05, cur.params.volume, (v) => {
        cur.params.volume = v;
      }),
    );

    this.drawWaveform(cur);
    this.panelEl.append(head, presetsWrap, waveRow, sliders, this.waveCanvas);
  }

  private commitSound(def: SoundDef, playPreview: boolean): void {
    this.player.invalidate(def.id);
    if (this.project) this.player.setSounds(this.project.sounds);
    this.callbacks.onChange();
    this.drawWaveform(def);
    if (playPreview) {
      this.player.stopAll();
      this.player.playDef(def, false);
    }
  }

  private drawWaveform(def: SoundDef): void {
    const pcm = synthesizeSfxr(def.params, 8000);
    const w = this.waveCanvas.width;
    const h = this.waveCanvas.height;
    const ctx = this.waveCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#181425';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a4466';
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.strokeStyle = '#2ce8f5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(pcm.length / w));
    for (let x = 0; x < w; x++) {
      const sample = pcm[Math.min(pcm.length - 1, x * step)] ?? 0;
      const y = h / 2 - sample * (h * 0.42);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
