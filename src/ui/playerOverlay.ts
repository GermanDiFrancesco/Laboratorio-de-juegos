import type { SoundPlayer } from '../audio/player';
import { compileProject } from '../compiler/compile';
import { bytesToImageElement } from '../image/importBackground';
import type { Project } from '../model/types';
import type { SpriteCache } from '../render/spriteCache';
import type { ScriptErrorInfo } from '../runtime/errors';
import { FIXED_DT, GameEngine } from '../runtime/engine';
import { GameRenderer } from '../runtime/renderer';
import { getBlob } from '../storage/db';
import { TouchControlsOverlay } from './touchControls';

export interface PlayerOverlayCallbacks {
  onExit: (errorToInspect: ScriptErrorInfo | null) => void;
}

/**
 * Pantalla completa de ejecución del juego con loop fijo 60 Hz y controles virtuales.
 */
export class PlayerOverlay {
  readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: GameEngine;
  private readonly renderer: GameRenderer;
  private readonly controls: TouchControlsOverlay;
  private readonly errorBanner: HTMLElement;
  private readonly errorMsgEl: HTMLElement;
  private readonly callbacks: PlayerOverlayCallbacks;

  private rafId = 0;
  private lastTime = 0;
  private acc = 0;
  private lastError: ScriptErrorInfo | null = null;
  private disposed = false;

  constructor(
    project: Project,
    spriteCache: SpriteCache,
    soundPlayer: SoundPlayer,
    callbacks: PlayerOverlayCallbacks,
  ) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'player-overlay';

    const compiled = compileProject(project);
    soundPlayer.setSounds(project.sounds);

    this.engine = new GameEngine(project, compiled, {
      audio: {
        play: (id) => soundPlayer.play(id),
        playLoop: (id) => soundPlayer.playLoop(id),
        stopAll: () => soundPlayer.stopAll(),
      },
      onError: (err) => this.showRuntimeError(err),
    });

    this.renderer = new GameRenderer(spriteCache, this.engine.width, this.engine.height);

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'player-canvas';
    this.canvas.width = this.engine.width;
    this.canvas.height = this.engine.height;

    const topBar = document.createElement('div');
    topBar.className = 'player-topbar';

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'btn player-top-btn';
    restartBtn.textContent = '↻ Reiniciar';
    restartBtn.addEventListener('click', () => {
      soundPlayer.stopAll();
      this.hideRuntimeError();
      this.engine.start();
    });

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'btn danger player-top-btn';
    exitBtn.textContent = '✕ Salir';
    exitBtn.addEventListener('click', () => this.close(null));

    topBar.append(restartBtn, exitBtn);

    this.errorBanner = document.createElement('div');
    this.errorBanner.className = 'runtime-error-banner hidden';
    this.errorMsgEl = document.createElement('span');
    const fixBtn = document.createElement('button');
    fixBtn.type = 'button';
    fixBtn.className = 'btn primary';
    fixBtn.textContent = 'Ir al bloque';
    fixBtn.addEventListener('click', () => this.close(this.lastError));
    this.errorBanner.append(this.errorMsgEl, fixBtn);

    this.controls = new TouchControlsOverlay(project.controls, (btn, down) => {
      soundPlayer.unlock();
      this.engine.setButtonState(btn, down);
    });

    this.root.append(this.canvas, this.controls.root, topBar, this.errorBanner);
    document.body.appendChild(this.root);

    this.bindStageTouch(soundPlayer);
    this.fitCanvas();
    window.addEventListener('resize', this.onResize);

    void this.preloadBackgrounds(project).then(() => {
      if (this.disposed) return;
      this.engine.start();
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    });
  }

  private async preloadBackgrounds(project: Project): Promise<void> {
    for (const s of project.scenes) {
      if (s.background?.blobKey) {
        const bytes = await getBlob(s.background.blobKey);
        if (bytes) {
          const img = await bytesToImageElement(bytes);
          this.renderer.setBackgroundImage(s.background.blobKey, img);
        }
      }
    }
  }

  private bindStageTouch(soundPlayer: SoundPlayer): void {
    const toGameCoords = (e: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      const gx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.engine.width;
      const gy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.engine.height;
      return { gx, gy };
    };

    this.root.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement | null)?.closest?.('.player-topbar, .runtime-error-banner, [data-vbtn]')) {
        return;
      }
      soundPlayer.unlock();
      const { gx, gy } = toGameCoords(e);
      this.engine.setPointerState(true, gx, gy);
    });

    this.root.addEventListener('pointermove', (e) => {
      if (!this.engine.input.pointerDown) return;
      const { gx, gy } = toGameCoords(e);
      this.engine.setPointerState(true, gx, gy);
    });

    const up = (e: PointerEvent) => {
      const { gx, gy } = toGameCoords(e);
      this.engine.setPointerState(false, gx, gy);
    };
    this.root.addEventListener('pointerup', up);
    this.root.addEventListener('pointercancel', up);
  }

  private onResize = (): void => {
    this.fitCanvas();
  };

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
    if (this.disposed) return;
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
    this.lastError = err;
    this.errorMsgEl.textContent = `⚠️ Error en "${err.objectName}": ${err.message}`;
    this.errorBanner.classList.remove('hidden');
  }

  private hideRuntimeError(): void {
    this.lastError = null;
    this.errorBanner.classList.add('hidden');
  }

  private close(err: ScriptErrorInfo | null): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.engine.stop();
    this.controls.destroy();
    this.root.remove();
    this.callbacks.onExit(err);
  }
}
