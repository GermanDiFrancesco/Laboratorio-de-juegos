import type { Project } from '../model/types';
import { getBlob } from '../storage/db';
import runtimeBundle from './generated/playerRuntime.iife.js?raw';

export interface ExportedGamePayload {
  formatVersion: 1;
  exportedAt: number;
  project: Project;
  backgrounds: Record<string, string>;
}

export interface ExportedHtmlResult {
  filename: string;
  html: string;
  sizeBytes: number;
}

const STANDALONE_CSS = `
:root {
  --bg: #141728;
  --surface: #1d2238;
  --border: #394269;
  --text: #f1f5f9;
  --muted: #94a3b8;
  --play: #22c55e;
  --danger: #e43b44;
}
* {
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
}
html, body, #app {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000000;
  color: var(--text);
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
.hidden { display: none !important; }
.ldj-stage {
  position: fixed;
  inset: 0;
  background: #000000;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
}
.ldj-canvas {
  image-rendering: pixelated;
  display: block;
}
.ldj-hud {
  position: fixed;
  top: max(10px, env(safe-area-inset-top));
  right: max(12px, env(safe-area-inset-right));
  z-index: 1020;
  display: flex;
  gap: 8px;
}
.ldj-hud-btn {
  min-width: 42px;
  min-height: 42px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 2px solid rgba(255, 255, 255, 0.25);
  background: rgba(20, 23, 40, 0.72);
  color: #ffffff;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  backdrop-filter: blur(4px);
}
.ldj-hud-btn:active { transform: scale(0.95); }
.ldj-splash {
  position: fixed;
  inset: 0;
  z-index: 1030;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(10, 12, 24, 0.68);
  backdrop-filter: blur(4px);
}
.ldj-splash-card {
  width: 100%;
  max-width: 420px;
  padding: 26px 24px 20px;
  border-radius: 18px;
  background: rgba(29, 34, 56, 0.94);
  border: 2px solid var(--border);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 16px;
}
.ldj-splash-title {
  margin: 0;
  font-size: clamp(22px, 5vw, 30px);
  line-height: 1.2;
  word-break: break-word;
}
.ldj-play-btn {
  min-width: 180px;
  min-height: 54px;
  padding: 12px 28px;
  border-radius: 14px;
  border: 2px solid #86efac;
  background: var(--play);
  color: #052e16;
  font: inherit;
  font-size: 20px;
  font-weight: 800;
  cursor: pointer;
  touch-action: manipulation;
  box-shadow: 0 6px 20px rgba(34, 197, 94, 0.35);
}
.ldj-play-btn:active { transform: scale(0.97); }
.ldj-splash-hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--muted);
}
.ldj-splash-credit {
  font-size: 11px;
  color: rgba(148, 163, 184, 0.72);
  letter-spacing: 0.02em;
}
.ldj-error-banner {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: max(12px, env(safe-area-inset-left));
  right: 170px;
  z-index: 1025;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(127, 29, 29, 0.94);
  border: 2px solid var(--danger);
  font-size: 14px;
  font-weight: 600;
}
.ldj-btn {
  min-height: 36px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 2px solid rgba(255, 255, 255, 0.35);
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}
.touch-controls-layer {
  position: fixed;
  inset: 0;
  z-index: 1010;
  pointer-events: none;
}
.vbtn {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.16);
  border: 2px solid rgba(255, 255, 255, 0.35);
  color: rgba(255, 255, 255, 0.9);
  font-size: 22px;
  font-weight: 800;
  touch-action: none;
}
.vbtn.pressed {
  background: rgba(44, 232, 245, 0.45);
  border-color: #2ce8f5;
  transform: scale(0.95);
}
.vpad-dpad {
  position: fixed;
  left: max(18px, env(safe-area-inset-left));
  bottom: max(18px, env(safe-area-inset-bottom));
  width: clamp(138px, 32vw, 174px);
  height: clamp(138px, 32vw, 174px);
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  gap: 6px;
}
.d-up { grid-column: 2; grid-row: 1; }
.d-left { grid-column: 1; grid-row: 2; }
.d-right { grid-column: 3; grid-row: 2; }
.d-down { grid-column: 2; grid-row: 3; }
.vpad-actions {
  position: fixed;
  right: max(18px, env(safe-area-inset-right));
  bottom: max(22px, env(safe-area-inset-bottom));
  display: flex;
  gap: clamp(12px, 3vw, 18px);
  align-items: flex-end;
}
.vbtn-a, .vbtn-b {
  width: clamp(60px, 16vw, 74px);
  height: clamp(60px, 16vw, 74px);
  border-radius: 50%;
}
.vbtn-a {
  margin-bottom: 16px;
  background: rgba(34, 197, 94, 0.3);
  border-color: rgba(134, 239, 172, 0.6);
}
.vbtn-b {
  background: rgba(239, 68, 68, 0.28);
  border-color: rgba(252, 165, 165, 0.6);
}
.vpad-arrows2.h {
  position: fixed;
  left: max(18px, env(safe-area-inset-left));
  bottom: max(20px, env(safe-area-inset-bottom));
  display: flex;
  gap: 14px;
}
.vpad-arrows2.v {
  position: fixed;
  left: max(18px, env(safe-area-inset-left));
  bottom: max(20px, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.vbtn-dir {
  width: clamp(60px, 16vw, 72px);
  height: clamp(60px, 16vw, 72px);
}
`.trim();

/**
 * Convierte el nombre de un proyecto en un nombre de archivo seguro terminado en `.html`.
 */
export function sanitizeFilename(projectName: string): string {
  const slug = projectName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'mi-juego'}.html`;
}

/**
 * Escapa texto para insertarlo de forma segura en contenido o atributos HTML.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Serializa JSON escapando caracteres que podrían romper un tag <script>.
 */
export function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * Convierte bytes binarios a Data URL base64 en bloques para evitar desbordar la pila.
 */
export function bytesToBase64DataUrl(bytes: Uint8Array, mime = 'image/png'): string {
  const chunkSize = 8192;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(bytes.length, i + chunkSize));
    let part = '';
    for (let j = 0; j < slice.length; j++) {
      part += String.fromCharCode(slice[j]);
    }
    binary += part;
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return `data:${mime};base64,${b64}`;
}

/**
 * Recolecta todos los fondos PNG referenciados por las escenas del proyecto.
 */
export async function collectProjectBackgrounds(
  project: Project,
  readBlob: (key: string) => Promise<Uint8Array | null> = getBlob,
): Promise<Record<string, string>> {
  const backgrounds: Record<string, string> = {};
  const seen = new Set<string>();
  for (const scene of project.scenes) {
    const key = scene.background?.blobKey;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const bytes = await readBlob(key);
    if (bytes && bytes.byteLength > 0) {
      backgrounds[key] = bytesToBase64DataUrl(bytes, 'image/png');
    }
  }
  return backgrounds;
}

/**
 * Genera el documento HTML5 autónomo completo con el motor y los datos del juego embebidos.
 */
export function buildStandaloneHtml(
  project: Project,
  backgrounds: Record<string, string>,
  runtimeScript: string = runtimeBundle,
): string {
  const payload: ExportedGamePayload = {
    formatVersion: 1,
    exportedAt: Date.now(),
    project,
    backgrounds,
  };
  const safeJson = safeJsonForScript(payload);
  const safeRuntime = runtimeScript.replace(/<\/script/gi, '<\\/script');
  const safeTitle = escapeHtml(project.name || 'Mi Juego');

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
<title>${safeTitle}</title>
<style>${STANDALONE_CSS}</style>
</head>
<body>
<div id="app"></div>
<script id="ldj-game-data" type="application/json">${safeJson}</script>
<script>${safeRuntime}</script>
</body>
</html>
`;
}

/**
 * Exporta un proyecto (incluyendo sus fondos en IndexedDB) a un archivo HTML autónomo.
 */
export async function exportProjectToHtml(project: Project): Promise<ExportedHtmlResult> {
  const backgrounds = await collectProjectBackgrounds(project);
  const html = buildStandaloneHtml(project, backgrounds);
  const sizeBytes = new TextEncoder().encode(html).byteLength;
  return {
    filename: sanitizeFilename(project.name),
    html,
    sizeBytes,
  };
}
