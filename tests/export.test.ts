// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { SoundPlayer } from '../src/audio/player';
import {
  buildStandaloneHtml,
  bytesToBase64DataUrl,
  collectProjectBackgrounds,
  escapeHtml,
  safeJsonForScript,
  sanitizeFilename,
} from '../src/export/exportHtml';
import { createSamplePlatformerProject } from '../src/samples/plataformas';
import { createSampleTopDownProject } from '../src/samples/topdown';

describe('Exportación a HTML autónomo', () => {
  it('sanitiza nombres de archivo con acentos, símbolos y vacíos', () => {
    expect(sanitizeFilename('¡Aventura Épica 2!')).toBe('aventura-epica-2.html');
    expect(sanitizeFilename('   ///???   ')).toBe('mi-juego.html');
    expect(sanitizeFilename('Mi_Juego: Nivel #1')).toBe('mi-juego-nivel-1.html');
    expect(sanitizeFilename('a'.repeat(100)).length).toBeLessThanOrEqual(65);
  });

  it('escapa texto HTML y JSON seguro para incrustar en <script>', () => {
    expect(escapeHtml('<script>"hola" & \'chau\'</script>')).toBe(
      '&lt;script&gt;&quot;hola&quot; &amp; &#39;chau&#39;&lt;/script&gt;',
    );

    const payload = {
      name: '</script><script>alert("xss")</script>',
      text: 'a\u2028b\u2029c & d',
    };
    const serialized = safeJsonForScript(payload);
    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('<');
    expect(serialized).not.toContain('>');
    expect(serialized).not.toContain('\u2028');
    expect(serialized).not.toContain('\u2029');
    expect(JSON.parse(serialized)).toEqual(payload);
  });

  it('codifica binarios pequeños y grandes (>100 KB) a Data URL base64 sin desbordar pila', () => {
    const small = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const urlSmall = bytesToBase64DataUrl(small, 'image/png');
    expect(urlSmall.startsWith('data:image/png;base64,')).toBe(true);
    const decodedSmall = Buffer.from(urlSmall.split(',')[1], 'base64');
    expect(new Uint8Array(decodedSmall)).toEqual(small);

    const large = new Uint8Array(120_000);
    for (let i = 0; i < large.length; i++) large[i] = i & 0xff;
    const urlLarge = bytesToBase64DataUrl(large);
    expect(urlLarge.startsWith('data:image/png;base64,')).toBe(true);
    const decodedLarge = Buffer.from(urlLarge.split(',')[1], 'base64');
    expect(decodedLarge.byteLength).toBe(120_000);
    expect(decodedLarge[119_999]).toBe(119_999 & 0xff);
  });

  it('recolecta fondos PNG referenciados deduplicando claves e ignorando faltantes', async () => {
    const proj = createSampleTopDownProject();
    proj.scenes[0].background = { blobKey: 'bg_1', usePalette: true };
    proj.scenes.push({
      id: 'esc_2',
      name: 'Escena 2',
      bgColor: 1,
      background: { blobKey: 'bg_missing', usePalette: false },
      instances: [],
    });

    const fakePng = new Uint8Array([1, 2, 3, 4]);
    const bgs = await collectProjectBackgrounds(proj, async (key) =>
      key === 'bg_1' ? fakePng : null,
    );

    expect(Object.keys(bgs)).toEqual(['bg_1']);
    expect(bgs.bg_1).toBe(bytesToBase64DataUrl(fakePng, 'image/png'));
  });

  it('genera un documento HTML5 completo con runtime IIFE y datos parseables', () => {
    const proj = createSamplePlatformerProject();
    proj.name = 'Salto & <Aventura>';
    const fakeBg = { bg_demo: 'data:image/png;base64,AAAA' };

    const html = buildStandaloneHtml(proj, fakeBg);

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<title>Salto &amp; &lt;Aventura&gt;</title>');
    expect(html).toContain('<div id="app"></div>');

    const dataMatch = html.match(
      /<script id="ldj-game-data" type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(dataMatch).not.toBeNull();
    const parsed = JSON.parse(dataMatch![1]) as {
      formatVersion: number;
      project: typeof proj;
      backgrounds: Record<string, string>;
    };
    expect(parsed.formatVersion).toBe(1);
    expect(parsed.project.name).toBe('Salto & <Aventura>');
    expect(parsed.project.objectTypes.length).toBe(proj.objectTypes.length);
    expect(parsed.backgrounds).toEqual(fakeBg);

    // Verifica que el runtime IIFE compilado se incrustó y no está vacío
    const afterData = html.slice(html.indexOf(dataMatch![0]) + dataMatch![0].length);
    const runtimeMatch = afterData.match(/<script>([\s\S]*?)<\/script>/);
    expect(runtimeMatch).not.toBeNull();
    expect(runtimeMatch![1].length).toBeGreaterThan(2000);
  });

  it('permite silenciar y reactivar SoundPlayer', () => {
    const player = new SoundPlayer();
    expect(player.isMuted()).toBe(false);
    player.setMuted(true);
    expect(player.isMuted()).toBe(true);
    player.setMuted(false);
    expect(player.isMuted()).toBe(false);
  });

  it('ejecuta el runtime exportado en DOM: muestra portada, arranca al tocar Jugar y silencia audio', () => {
    const proj = createSamplePlatformerProject();
    proj.name = 'Prueba Jugable';
    const html = buildStandaloneHtml(proj, {});

    const dataMatch = html.match(
      /<script id="ldj-game-data" type="application\/json">([\s\S]*?)<\/script>/,
    );
    const afterData = html.slice(html.indexOf(dataMatch![0]) + dataMatch![0].length);
    const runtimeMatch = afterData.match(/<script>([\s\S]*?)<\/script>/);
    expect(dataMatch).not.toBeNull();
    expect(runtimeMatch).not.toBeNull();

    // Stub mínimo de canvas 2D para jsdom
    const fakeCtx = {
      imageSmoothingEnabled: false,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      fillRect() {},
      strokeRect() {},
      clearRect() {},
      drawImage() {},
      save() {},
      restore() {},
      translate() {},
      scale() {},
      createImageData(w: number, h: number) {
        return { data: new Uint8ClampedArray(w * h * 4), width: w, height: h };
      },
      putImageData() {},
    };
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    const origRaf = window.requestAnimationFrame;
    const origCancelRaf = window.cancelAnimationFrame;
    let queuedFrame: FrameRequestCallback | null = null;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value: () => fakeCtx,
    });
    window.requestAnimationFrame = (cb: FrameRequestCallback) => {
      queuedFrame = cb;
      return 1;
    };
    window.cancelAnimationFrame = () => {
      queuedFrame = null;
    };

    try {
      document.body.innerHTML = `<div id="app"></div>${dataMatch![0]}`;
      // Ejecuta el bundle IIFE real del reproductor autónomo
      new Function(runtimeMatch![1])();

      const splash = document.querySelector('.ldj-splash');
      const title = document.querySelector('.ldj-splash-title');
      const playBtn = document.querySelector<HTMLButtonElement>('.ldj-play-btn');
      const hud = document.querySelector('.ldj-hud');

      expect(splash).not.toBeNull();
      expect(splash?.classList.contains('hidden')).toBe(false);
      expect(title?.textContent).toBe('Prueba Jugable');
      expect(playBtn?.textContent).toContain('Jugar');
      expect(hud?.classList.contains('hidden')).toBe(true);

      playBtn?.click();

      expect(splash?.classList.contains('hidden')).toBe(true);
      expect(hud?.classList.contains('hidden')).toBe(false);
      expect(queuedFrame).not.toBeNull();

      // Ejecuta un frame del loop del juego sin errores
      const firstFrame = queuedFrame!;
      queuedFrame = null;
      firstFrame(performance.now() + 20);
      expect(queuedFrame).not.toBeNull();

      const muteBtn = document.querySelector<HTMLButtonElement>(
        'button[aria-label="Silenciar sonido"]',
      );
      expect(muteBtn?.textContent).toBe('🔊');
      muteBtn?.click();
      expect(muteBtn?.textContent).toBe('🔇');
    } finally {
      window.requestAnimationFrame = origRaf;
      window.cancelAnimationFrame = origCancelRaf;
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: origGetContext,
      });
      document.body.innerHTML = '';
    }
  });
});
