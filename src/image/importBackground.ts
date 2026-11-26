import { ENDESGA_32, nearestPaletteIndex, paletteIndexToRgba } from '../model/palette';

export interface ProcessedBackground {
  canvas: HTMLCanvasElement;
  pngBytes: Uint8Array;
}

/**
 * Decodifica un archivo de imagen y lo recorta en modo "cover" hacia la resolución destino,
 * reduciendo en pasos de ½ y aplicando cuantización opcional a la paleta Endesga 32.
 */
export async function processBackgroundImage(
  file: Blob,
  targetWidth: number,
  targetHeight: number,
  usePalette: boolean,
): Promise<ProcessedBackground> {
  const bitmap = await createImageBitmap(file);
  try {
    return processImageSource(bitmap, bitmap.width, bitmap.height, targetWidth, targetHeight, usePalette);
  } finally {
    bitmap.close();
  }
}

export async function processImageSource(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  targetWidth: number,
  targetHeight: number,
  usePalette: boolean,
): Promise<ProcessedBackground> {
  // Recorte centrado manteniendo relación de aspecto (cover)
  const targetRatio = targetWidth / targetHeight;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > targetRatio) {
    sw = Math.max(1, Math.round(srcH * targetRatio));
    sx = Math.floor((srcW - sw) / 2);
  } else if (srcRatio < targetRatio) {
    sh = Math.max(1, Math.round(srcW / targetRatio));
    sy = Math.floor((srcH - sh) / 2);
  }

  let curCanvas = document.createElement('canvas');
  curCanvas.width = sw;
  curCanvas.height = sh;
  const curCtx = curCanvas.getContext('2d')!;
  curCtx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);

  // Reducción progresiva en pasos de ½ para evitar aliasing fuerte
  while (curCanvas.width * 0.5 >= targetWidth && curCanvas.height * 0.5 >= targetHeight) {
    const nextW = Math.max(targetWidth, Math.floor(curCanvas.width * 0.5));
    const nextH = Math.max(targetHeight, Math.floor(curCanvas.height * 0.5));
    const next = document.createElement('canvas');
    next.width = nextW;
    next.height = nextH;
    const nCtx = next.getContext('2d')!;
    nCtx.imageSmoothingEnabled = true;
    nCtx.imageSmoothingQuality = 'medium';
    nCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
    curCanvas = next;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetWidth;
  outCanvas.height = targetHeight;
  const outCtx = outCanvas.getContext('2d')!;
  outCtx.imageSmoothingEnabled = curCanvas.width > targetWidth;
  outCtx.drawImage(curCanvas, 0, 0, targetWidth, targetHeight);

  if (usePalette) {
    const imgData = outCtx.getImageData(0, 0, targetWidth, targetHeight);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const idx = nearestPaletteIndex(data[i], data[i + 1], data[i + 2], 255);
      const [r, g, b] = paletteIndexToRgba(idx);
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
    outCtx.putImageData(imgData, 0, 0);
  }

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo exportar la imagen de fondo.'));
    }, 'image/png');
  });
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
  return { canvas: outCanvas, pngBytes };
}

export async function bytesToImageElement(bytes: Uint8Array): Promise<HTMLImageElement> {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], { type: 'image/png' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Error al cargar fondo'));
      img.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function getPaletteHex(index: number): string {
  return ENDESGA_32[Math.max(0, Math.min(ENDESGA_32.length - 1, index - 1))];
}
