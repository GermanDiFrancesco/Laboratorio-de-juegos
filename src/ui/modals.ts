import { ENDESGA_32, type SpriteSize } from '../model/palette';
import type { ControlsPreset, Resolution } from '../model/types';
import type { SampleEntry } from '../samples/catalog';

function createOverlay(title: string): {
  backdrop: HTMLElement;
  card: HTMLElement;
  body: HTMLElement;
  footer: HTMLElement;
  close: () => void;
} {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';

  const card = document.createElement('div');
  card.className = 'modal-card';

  const h = document.createElement('h2');
  h.className = 'modal-title';
  h.textContent = title;

  const body = document.createElement('div');
  body.className = 'modal-body';

  const footer = document.createElement('div');
  footer.className = 'modal-footer';

  card.append(h, body, footer);
  backdrop.appendChild(card);
  document.body.appendChild(backdrop);

  return {
    backdrop,
    card,
    body,
    footer,
    close: () => backdrop.remove(),
  };
}

export function showConfirmModal(title: string, message: string, confirmText = 'Aceptar', danger = false): Promise<boolean> {
  return new Promise((resolve) => {
    const m = createOverlay(title);
    const p = document.createElement('p');
    p.textContent = message;
    m.body.appendChild(p);

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', () => {
      m.close();
      resolve(false);
    });

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = `btn ${danger ? 'danger' : 'primary'}`;
    okBtn.textContent = confirmText;
    okBtn.addEventListener('click', () => {
      m.close();
      resolve(true);
    });

    m.footer.append(cancelBtn, okBtn);
  });
}

export function showTextModal(title: string, label: string, initial = ''): Promise<string | null> {
  return new Promise((resolve) => {
    const m = createOverlay(title);
    const lbl = document.createElement('label');
    lbl.className = 'field-label';
    lbl.textContent = label;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input';
    input.value = initial;
    m.body.append(lbl, input);

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', () => {
      m.close();
      resolve(null);
    });

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'btn primary';
    okBtn.textContent = 'Guardar';
    const submit = () => {
      const v = input.value.trim();
      if (!v) return;
      m.close();
      resolve(v);
    };
    okBtn.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });

    m.footer.append(cancelBtn, okBtn);
    setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  });
}

export function showNewObjectModal(defaultName: string): Promise<{ name: string; size: SpriteSize } | null> {
  return new Promise((resolve) => {
    const m = createOverlay('Nuevo objeto');
    let selectedSize: SpriteSize = 16;

    const lbl = document.createElement('label');
    lbl.className = 'field-label';
    lbl.textContent = 'Nombre';
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'text-input';
    input.value = defaultName;

    const sizeLbl = document.createElement('label');
    sizeLbl.className = 'field-label';
    sizeLbl.textContent = 'Tamaño del dibujo (píxeles)';
    const sizeRow = document.createElement('div');
    sizeRow.className = 'tool-group';
    const sizeBtns: HTMLButtonElement[] = [];

    for (const s of [16, 32, 64] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (s === selectedSize ? ' active' : '');
      b.textContent = `${s}×${s}`;
      b.addEventListener('click', () => {
        selectedSize = s;
        sizeBtns.forEach((btn, idx) => {
          btn.classList.toggle('active', [16, 32, 64][idx] === s);
        });
      });
      sizeBtns.push(b);
      sizeRow.appendChild(b);
    }

    m.body.append(lbl, input, sizeLbl, sizeRow);

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = 'Cancelar';
    cancel.addEventListener('click', () => {
      m.close();
      resolve(null);
    });

    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'btn primary';
    ok.textContent = 'Crear';
    ok.addEventListener('click', () => {
      const name = input.value.trim();
      if (!name) return;
      m.close();
      resolve({ name, size: selectedSize });
    });

    m.footer.append(cancel, ok);
    setTimeout(() => input.focus(), 30);
  });
}

export function showNewFunctionModal(): Promise<{
  name: string;
  params: string[];
  hasReturn: boolean;
} | null> {
  return new Promise((resolve) => {
    const m = createOverlay('Nueva función');

    const l1 = document.createElement('label');
    l1.className = 'field-label';
    l1.textContent = 'Nombre de la función';
    const nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.className = 'text-input';
    nameIn.placeholder = 'ej. calcularDaño';

    const l2 = document.createElement('label');
    l2.className = 'field-label';
    l2.textContent = 'Parámetros separados por coma (opcional)';
    const paramsIn = document.createElement('input');
    paramsIn.type = 'text';
    paramsIn.className = 'text-input';
    paramsIn.placeholder = 'ej. cantidad, fuerza';

    const retRow = document.createElement('label');
    retRow.className = 'check-pill';
    const retCb = document.createElement('input');
    retCb.type = 'checkbox';
    retRow.append(retCb, document.createTextNode(' Devuelve un valor (se encastra en expresiones)'));

    m.body.append(l1, nameIn, l2, paramsIn, retRow);

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = 'Cancelar';
    cancel.addEventListener('click', () => {
      m.close();
      resolve(null);
    });

    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'btn primary';
    ok.textContent = 'Crear función';
    ok.addEventListener('click', () => {
      const name = nameIn.value.trim();
      if (!name) return;
      const params = paramsIn.value
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      m.close();
      resolve({ name, params, hasReturn: retCb.checked });
    });

    m.footer.append(cancel, ok);
    setTimeout(() => nameIn.focus(), 30);
  });
}

export function showProjectSettingsModal(opts: {
  title: string;
  initialName: string;
  initialResolution: Resolution;
  initialControls: ControlsPreset;
  allowEditName?: boolean;
}): Promise<{ name: string; resolution: Resolution; controls: ControlsPreset } | null> {
  return new Promise((resolve) => {
    const m = createOverlay(opts.title);

    const nameLbl = document.createElement('label');
    nameLbl.className = 'field-label';
    nameLbl.textContent = 'Nombre del juego';
    const nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.className = 'text-input';
    nameIn.value = opts.initialName;

    let res: Resolution = opts.initialResolution;
    const resLbl = document.createElement('label');
    resLbl.className = 'field-label';
    resLbl.textContent = 'Resolución pixel-art (4:3)';
    const resRow = document.createElement('div');
    resRow.className = 'tool-group';
    const resValues: Array<{ id: Resolution; label: string }> = [
      { id: '160x120', label: '160×120 (Muy retro)' },
      { id: '320x240', label: '320×240 (Ideal)' },
      { id: '640x480', label: '640×480 (Detallado)' },
    ];
    const resBtns: HTMLButtonElement[] = [];
    for (const r of resValues) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (r.id === res ? ' active' : '');
      b.textContent = r.label;
      b.addEventListener('click', () => {
        res = r.id;
        resBtns.forEach((btn, idx) => btn.classList.toggle('active', resValues[idx].id === res));
      });
      resBtns.push(b);
      resRow.appendChild(b);
    }

    type CtrlKey = 'none' | 'arrows_h' | 'arrows_v' | 'dpad';
    const toKey = (c: ControlsPreset): CtrlKey =>
      c.kind === 'none' ? 'none' : c.kind === 'dpad' ? 'dpad' : c.axis === 'h' ? 'arrows_h' : 'arrows_v';
    const fromKey = (k: CtrlKey): ControlsPreset => {
      if (k === 'none') return { kind: 'none' };
      if (k === 'arrows_h') return { kind: 'arrows2', axis: 'h' };
      if (k === 'arrows_v') return { kind: 'arrows2', axis: 'v' };
      return { kind: 'dpad' };
    };

    let ctrlKey: CtrlKey = toKey(opts.initialControls);
    const ctrlLbl = document.createElement('label');
    ctrlLbl.className = 'field-label';
    ctrlLbl.textContent = 'Controles en pantalla al jugar';
    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'tool-group';
    const ctrlValues: Array<{ id: CtrlKey; label: string }> = [
      { id: 'dpad', label: '🎮 Cruceta 4 dir + A y B' },
      { id: 'arrows_h', label: '◀ ▶ 2 flechas horizontales' },
      { id: 'arrows_v', label: '▲ ▼ 2 flechas verticales' },
      { id: 'none', label: '👆 Sin botones (solo tocar)' },
    ];
    const ctrlBtns: HTMLButtonElement[] = [];
    for (const c of ctrlValues) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn' + (c.id === ctrlKey ? ' active' : '');
      b.textContent = c.label;
      b.addEventListener('click', () => {
        ctrlKey = c.id;
        ctrlBtns.forEach((btn, idx) => btn.classList.toggle('active', ctrlValues[idx].id === ctrlKey));
      });
      ctrlBtns.push(b);
      ctrlRow.appendChild(b);
    }

    if (opts.allowEditName !== false) {
      m.body.append(nameLbl, nameIn);
    }
    m.body.append(resLbl, resRow, ctrlLbl, ctrlRow);

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = 'Cancelar';
    cancel.addEventListener('click', () => {
      m.close();
      resolve(null);
    });

    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'btn primary';
    ok.textContent = 'Guardar';
    ok.addEventListener('click', () => {
      const name = nameIn.value.trim() || opts.initialName;
      m.close();
      resolve({ name, resolution: res, controls: fromKey(ctrlKey) });
    });

    m.footer.append(cancel, ok);
  });
}

export function showBgColorModal(currentColor: number): Promise<number | null> {
  return new Promise((resolve) => {
    const m = createOverlay('Color de fondo de la escena');
    const grid = document.createElement('div');
    grid.className = 'modal-palette-grid';
    for (let i = 1; i <= ENDESGA_32.length; i++) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'swatch big' + (i === currentColor ? ' active' : '');
      sw.style.backgroundColor = ENDESGA_32[i - 1];
      sw.addEventListener('click', () => {
        m.close();
        resolve(i);
      });
      grid.appendChild(sw);
    }
    m.body.appendChild(grid);

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = 'Cancelar';
    cancel.addEventListener('click', () => {
      m.close();
      resolve(null);
    });
    m.footer.appendChild(cancel);
  });
}

export function showTextViewModal(title: string, codeText: string): void {
  const m = createOverlay(title);
  m.card.classList.add('wide');
  const pre = document.createElement('pre');
  pre.className = 'pseudocode-view';
  pre.textContent = codeText;
  m.body.appendChild(pre);

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'btn primary';
  ok.textContent = 'Cerrar';
  ok.addEventListener('click', () => m.close());
  m.footer.appendChild(ok);
}

export function showBackgroundImportModal(
  file: File,
  targetW: number,
  targetH: number,
  processFn: (
    file: Blob,
    w: number,
    h: number,
    usePalette: boolean,
  ) => Promise<{ canvas: HTMLCanvasElement; pngBytes: Uint8Array }>,
): Promise<{ pngBytes: Uint8Array; usePalette: boolean } | null> {
  return new Promise((resolve) => {
    const m = createOverlay(`Importar fondo (${targetW}×${targetH})`);
    let usePalette = true;
    let latestBytes: Uint8Array | null = null;

    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = targetW;
    previewCanvas.height = targetH;
    previewCanvas.className = 'bg-import-preview';

    const checkRow = document.createElement('label');
    checkRow.className = 'check-pill';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = true;
    checkRow.append(cb, document.createTextNode(' Convertir colores a la paleta retro (32 colores)'));

    const status = document.createElement('div');
    status.className = 'muted-label';
    status.textContent = 'Procesando imagen...';

    m.body.append(previewCanvas, checkRow, status);

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'btn primary';
    okBtn.textContent = 'Usar este fondo';
    okBtn.disabled = true;

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', () => {
      m.close();
      resolve(null);
    });

    okBtn.addEventListener('click', () => {
      if (!latestBytes) return;
      m.close();
      resolve({ pngBytes: latestBytes, usePalette });
    });

    m.footer.append(cancelBtn, okBtn);

    const refresh = async () => {
      okBtn.disabled = true;
      status.textContent = 'Procesando imagen...';
      try {
        const res = await processFn(file, targetW, targetH, usePalette);
        latestBytes = res.pngBytes;
        const ctx = previewCanvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(res.canvas, 0, 0);
        }
        status.textContent = `Listo: ${targetW}×${targetH} px`;
        okBtn.disabled = false;
      } catch {
        status.textContent = 'No se pudo leer esa imagen.';
      }
    };

    cb.addEventListener('change', () => {
      usePalette = cb.checked;
      void refresh();
    });

    void refresh();
  });
}

export function showSamplesModal(samples: readonly SampleEntry[]): Promise<SampleEntry | null> {
  return new Promise((resolve) => {
    const m = createOverlay('⭐ Juegos de ejemplo');
    m.card.classList.add('wide');

    const intro = document.createElement('p');
    intro.className = 'muted-label';
    intro.textContent =
      'Elegí un juego listo para jugar, explorar sus bloques y cambiar lo que quieras:';

    const grid = document.createElement('div');
    grid.className = 'samples-grid';

    for (const s of samples) {
      const card = document.createElement('div');
      card.className = 'sample-card';

      const tag = document.createElement('span');
      tag.className = 'sample-tag';
      tag.textContent = s.tag;

      const title = document.createElement('h3');
      title.textContent = s.name;

      const desc = document.createElement('p');
      desc.className = 'muted-label';
      desc.textContent = s.description;

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn primary';
      loadBtn.textContent = 'Cargar ejemplo';
      loadBtn.addEventListener('click', () => {
        m.close();
        resolve(s);
      });

      card.append(tag, title, desc, loadBtn);
      grid.appendChild(card);
    }

    m.body.append(intro, grid);

    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn';
    cancel.textContent = 'Cerrar';
    cancel.addEventListener('click', () => {
      m.close();
      resolve(null);
    });
    m.footer.appendChild(cancel);
  });
}

export function showGuideModal(guideNode: HTMLElement): void {
  const m = createOverlay('📖 Guía de Laboratorio de Juegos');
  m.card.classList.add('guide-modal');
  m.body.classList.add('guide-modal-body');
  m.body.appendChild(guideNode);

  const ok = document.createElement('button');
  ok.type = 'button';
  ok.className = 'btn primary';
  ok.textContent = 'Cerrar';
  ok.addEventListener('click', () => m.close());
  m.footer.appendChild(ok);
}

