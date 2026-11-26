import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type ShareOutcome = 'shared' | 'cancelled' | 'downloaded';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function canShareFileOnWeb(filename: string): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function' || typeof File === 'undefined') return false;
  try {
    const probe = new File([''], filename, { type: 'text/html' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

/**
 * Descarga el archivo HTML directamente desde el navegador web.
 */
export function downloadHtmlFile(filename: string, html: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Abre una pestaña nueva con el juego HTML autónomo para probarlo en el acto.
 */
export function openHtmlPreviewTab(html: string): boolean {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank');
  if (!win) {
    URL.revokeObjectURL(url);
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

function isCancelError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes('cancel') || msg.includes('abort');
}

/**
 * Comparte el archivo HTML usando la hoja nativa de Android (Capacitor) o Web Share API.
 */
export async function shareHtmlFile(
  filename: string,
  html: string,
  gameTitle: string,
): Promise<ShareOutcome> {
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: `exports/${filename}`,
      data: html,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    try {
      await Share.share({
        title: gameTitle,
        text: `¡Probá mi juego "${gameTitle}" hecho con Laboratorio de Juegos! Abrí el archivo en tu navegador.`,
        files: [written.uri],
        dialogTitle: `Compartir "${gameTitle}"`,
      });
      return 'shared';
    } catch (err) {
      if (isCancelError(err)) return 'cancelled';
      throw err;
    }
  }

  if (canShareFileOnWeb(filename)) {
    const file = new File([html], filename, { type: 'text/html' });
    try {
      await navigator.share({
        title: gameTitle,
        text: `¡Probá mi juego "${gameTitle}" hecho con Laboratorio de Juegos!`,
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if (isCancelError(err)) return 'cancelled';
      throw err;
    }
  }

  downloadHtmlFile(filename, html);
  return 'downloaded';
}
