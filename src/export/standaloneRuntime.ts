import { SoundPlayer } from '../audio/player';
import { compileProject } from '../compiler/compile';
import { paletteIndexToCss } from '../model/palette';
import { migrateProject, type ControlsPreset, type Project } from '../model/types';
import { SpriteCache } from '../render/spriteCache';
import { FIXED_DT, GameEngine } from '../runtime/engine';
import type { ScriptErrorInfo } from '../runtime/errors';
import { GameRenderer } from '../runtime/renderer';
import { TouchControlsOverlay } from '../ui/touchControls';

interface EmbeddedPayload {
  project: Project;
  backgrounds?: Record<string, string>;
}

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Error al decodificar fondo'));
    img.src = url;
  });
}

function getControlsHint(controls: ControlsPreset): string {
  switch (controls.kind) {
    case 'none':
      return 'Tocá o hacé clic en la pantalla para jugar';
    case 'arrows2':
      return controls.axis === 'h'
        ? 'Controles: botones ◀ ▶ en pantalla o Flechas / A-D'
        : 'Controles: botones ▲ ▼ en pantalla o Flechas / W-S';
    case 'dpad':
      return 'Controles: cruceta + A/B en pantalla · Teclado: Flechas/WASD, Z/Espacio (A), X/Shift (B)';
  }
}

class StandaloneGamePlayer {
  private readonly project: Project;
  private readonly spriteCache = new SpriteCache();
  private readonly soundPlayer = new SoundPlayer();
  private readonly engine: GameEngine;
  private readonly renderer: GameRenderer;
  private readonly bgImages = new Map<string, HTMLImageElement>();

  private readonly stageEl: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly hudEl: HTMLElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly fsBtn: HTMLButtonElement | null = null;
  private readonly splashEl: HTMLElement;
  private readonly errorBanner: HTMLElement;
  private readonly errorMsgEl: HTMLElement;
  private readonly controls: TouchControlsOverlay;

  private started = false;
  private rafId = 0;
  private lastTime = 0;
  private acc = 0;

  constructor(payload: EmbeddedPayload) {
    this.project = migrateProject(payload.project);
    const compiled = compileProject(this.project);
    this.soundPlayer.setSounds(this.project.sounds);

    this.engine = new GameEngine(this.project, compiled, {
      audio: {
        play: (id) => this.soundPlayer.play(id),
        playLoop: (id) => this.soundPlayer.playLoop(id),
        stopAll: () => this.soundPlayer.stopAll(),
      },
      onError: (err) => this.showRuntimeError(err),
    });

    this.renderer = new GameRenderer(this.spriteCache, this.engine.width, this.engine.height);

    const mount = document.getElementById('app') ?? document.body;
    mount.innerHTML = '';

    this.stageEl = document.createElement('div');
    this.stageEl.className = 'ldj-stage';

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ldj-canvas';
    this.canvas.width = this.engine.width;
    this.canvas.height = this.engine.height;

    this.controls = new TouchControlsOverlay(this.project.controls, (btn, down) => {
      if (!this.started) return;
      this.soundPlayer.unlock();
      this.engine.setButtonState(btn, down);
    });
    this.controls.root.classList.add('hidden');

    // HUD minimalista
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'ldj-hud hidden';

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'ldj-hud-btn';
    restartBtn.textContent = '↻';
    restartBtn.title = 'Reiniciar';
    restartBtn.setAttribute('aria-label', 'Reiniciar');
    restartBtn.addEventListener('click', () => this.restartGame());

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'ldj-hud-btn';
    this.muteBtn.textContent = '🔊';
    this.muteBtn.title = 'Silenciar sonido';
    this.muteBtn.setAttribute('aria-label', 'Silenciar sonido');
    this.muteBtn.addEventListener('click', () => this.toggleMute());

    this.hudEl.append(restartBtn, this.muteBtn);

    if (document.fullscreenEnabled) {
      const fsBtn = document.createElement('button');
      fsBtn.type = 'button';
      fsBtn.className = 'ldj-hud-btn';
      fsBtn.textContent = '⛶';
      fsBtn.title = 'Pantalla completa';
      fsBtn.setAttribute('aria-label', 'Pantalla completa');
      fsBtn.addEventListener('click', () => void this.toggleFullscreen());
      this.fsBtn = fsBtn;
      this.hudEl.appendChild(fsBtn);
      document.addEventListener('fullscreenchange', () => this.syncFullscreenIcon());
    }

    // Banner de error
    this.errorBanner = document.createElement('div');
    this.errorBanner.className = 'ldj-error-banner hidden';
    this.errorMsgEl = document.createElement('span');
    const errRestartBtn = document.createElement('button');
    errRestartBtn.type = 'button';
    errRestartBtn.className = 'ldj-btn';
    errRestartBtn.textContent = '↻ Reiniciar';
    errRestartBtn.addEventListener('click', () => this.restartGame());
    this.errorBanner.append(this.errorMsgEl, errRestartBtn);

    // Portada rápida
    this.splashEl = document.createElement('div');
    this.splashEl.className = 'ldj-splash';
    const card = document.createElement('div');
    card.className = 'ldj-splash-card';

    const title = document.createElement('h1');
    title.className = 'ldj-splash-title';
    title.textContent = this.project.name;

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'ldj-play-btn';
    playBtn.textContent = '▶ Jugar';
    playBtn.addEventListener('click', () => this.startGame());

    const hint = document.createElement('p');
    hint.className = 'ldj-splash-hint';
    hint.textContent = getControlsHint(this.project.controls);

    const credit = document.createElement('div');
    credit.className = 'ldj-splash-credit';
    credit.textContent = 'Hecho con Laboratorio de Juegos';

    card.append(title, playBtn, hint, credit);
    this.splashEl.appendChild(card);

    this.stageEl.append(
      this.canvas,
      this.controls.root,
      this.hudEl,
      this.errorBanner,
      this.splashEl,
    );
    mount.appendChild(this.stageEl);

    this.bindStageTouch();
    this.fitCanvas();
    window.addEventListener('resize', () => this.fitCanvas());
    window.addEventListener('keydown', this.onSplashKey);

    void this.preloadBackgrounds(payload.backgrounds ?? {}).then(() => {
      if (!this.started) {
        this.renderStaticPreview();
      }
    });
  }

  private onSplashKey = (e: KeyboardEvent): void => {
    if (this.started) return;
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      this.startGame();
    }
  };

  private async preloadBackgrounds(backgrounds: Record<string, string>): Promise<void> {
    const entries = Object.entries(backgrounds);
    await Promise.all(
      entries.map(async ([blobKey, dataUrl]) => {
        try {
          const img = await loadImageFromUrl(dataUrl);
          this.bgImages.set(blobKey, img);
          this.renderer.setBackgroundImage(blobKey, img);
        } catch {
          // Si falla un fondo, el motor cae al bgColor sólido
        }
      }),
    );
  }

  private renderStaticPreview(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const w = this.engine.width;
    const h = this.engine.height;
    ctx.imageSmoothingEnabled = false;

    const scene =
      this.project.scenes.find((s) => s.id === this.project.startSceneId) ??
      this.project.scenes[0];

    ctx.fillStyle = paletteIndexToCss(scene?.bgColor ?? 26);
    ctx.fillRect(0, 0, w, h);

    if (scene?.background?.blobKey) {
      const bgImg = this.bgImages.get(scene.background.blobKey);
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, w, h);
      }
    }

    if (scene) {
      const sorted = scene.instances.slice().sort((a, b) => a.layer - b.layer);
      for (const inst of sorted) {
        const objType = this.engine.typeMap.get(inst.typeId);
        if (!objType) continue;
        ctx.drawImage(this.spriteCache.getCanvas(objType), Math.round(inst.x), Math.round(inst.y));
      }
    }
  }

  private startGame(): void {
    if (this.started) return;
    this.started = true;
    window.removeEventListener('keydown', this.onSplashKey);
    this.soundPlayer.unlock();
    this.splashEl.classList.add('hidden');
    this.hudEl.classList.remove('hidden');
    this.controls.root.classList.remove('hidden');
    this.hideRuntimeError();
    this.engine.start();
    this.lastTime = performance.now();
    this.acc = 0;
    this.rafId = requestAnimationFrame(this.loop);
  }

  private restartGame(): void {
    this.soundPlayer.unlock();
    this.soundPlayer.stopAll();
    this.hideRuntimeError();
    this.engine.start();
    this.lastTime = performance.now();
    this.acc = 0;
  }

  private toggleMute(): void {
    const nextMuted = !this.soundPlayer.isMuted();
    this.soundPlayer.setMuted(nextMuted);
    this.muteBtn.textContent = nextMuted ? '🔇' : '🔊';
    this.muteBtn.title = nextMuted ? 'Activar sonido' : 'Silenciar sonido';
    this.muteBtn.setAttribute('aria-label', this.muteBtn.title);
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignorar si el navegador rechaza pantalla completa
    }
  }

  private syncFullscreenIcon(): void {
    if (!this.fsBtn) return;
    const isFs = Boolean(document.fullscreenElement);
    this.fsBtn.textContent = isFs ? '🗗' : '⛶';
    this.fsBtn.title = isFs ? 'Salir de pantalla completa' : 'Pantalla completa';
    this.fsBtn.setAttribute('aria-label', this.fsBtn.title);
  }

  private bindStageTouch(): void {
    const toGameCoords = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const gx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.engine.width;
      const gy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.engine.height;
      return { gx, gy };
    };

    this.stageEl.addEventListener('pointerdown', (e) => {
      if (!this.started) return;
      if (
        (e.target as HTMLElement | null)?.closest?.(
          '.ldj-hud, .ldj-error-banner, .ldj-splash, [data-vbtn]',
        )
      ) {
        return;
      }
      this.soundPlayer.unlock();
      const { gx, gy } = toGameCoords(e);
      this.engine.setPointerState(true, gx, gy);
    });

    this.stageEl.addEventListener('pointermove', (e) => {
      if (!this.started || !this.engine.input.pointerDown) return;
      const { gx, gy } = toGameCoords(e);
      this.engine.setPointerState(true, gx, gy);
    });

    const up = (e: PointerEvent) => {
      if (!this.started) return;
      const { gx, gy } = toGameCoords(e);
      this.engine.setPointerState(false, gx, gy);
    };
    this.stageEl.addEventListener('pointerup', up);
    this.stageEl.addEventListener('pointercancel', up);
  }

  private fitCanvas(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gw = this.engine.width;
    const gh = this.engine.height;
    const scale = Math.min(vw / gw, vh / gh);
    const intScale = Math.floor(scale);
    const finalScale = intScale >= 1 && (intScale * gh) / vh >= 0.78 ? intScale : scale;
    this.canvas.style.width = `${Math.round(gw * finalScale)}px`;
    this.canvas.style.height = `${Math.round(gh * finalScale)}px`;
  }

  private loop = (now: number): void => {
    const elapsed = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.acc += elapsed;

    let steps = 0;
    while (this.acc >= FIXED_DT && steps < 5) {
      this.engine.stepFixed(FIXED_DT);
      this.acc -= FIXED_DT;
      steps++;
    }

    this.renderer.render(this.engine, this.canvas);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private showRuntimeError(err: ScriptErrorInfo): void {
    this.errorMsgEl.textContent = `⚠️ Error en "${err.objectName}": ${err.message}`;
    this.errorBanner.classList.remove('hidden');
  }

  private hideRuntimeError(): void {
    this.errorBanner.classList.add('hidden');
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.engine.stop();
    this.controls.destroy();
  }
}

function bootStandalonePlayer(): void {
  const dataEl = document.getElementById('ldj-game-data');
  if (!dataEl?.textContent) {
    return;
  }
  try {
    const payload = JSON.parse(dataEl.textContent) as EmbeddedPayload;
    new StandaloneGamePlayer(payload);
  } catch (err) {
    const mount = document.getElementById('app') ?? document.body;
    mount.textContent = `No se pudo iniciar el juego: ${err instanceof Error ? err.message : String(err)}`;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootStandalonePlayer, { once: true });
} else {
  bootStandalonePlayer();
}
