import { paletteIndexToCss } from '../model/palette';
import { createEmptyProject, parseResolution, type Project } from '../model/types';
import type { SpriteCache } from '../render/spriteCache';
import { SAMPLE_GAMES } from '../samples/catalog';
import { deleteProject, duplicateProjectInDb, listProjects, saveProject } from '../storage/db';
import { GuideView } from './guideView';
import {
  showConfirmModal,
  showExportModal,
  showGuideModal,
  showProjectSettingsModal,
  showSamplesModal,
  showTextModal,
} from './modals';

export interface HomeScreenCallbacks {
  onOpenProject: (project: Project) => void;
}

/**
 * Pantalla de inicio con tarjetas de proyectos guardados en la tablet.
 */
export class HomeScreen {
  readonly root: HTMLElement;
  private readonly gridEl: HTMLElement;
  private readonly spriteCache: SpriteCache;
  private readonly callbacks: HomeScreenCallbacks;

  constructor(spriteCache: SpriteCache, callbacks: HomeScreenCallbacks) {
    this.spriteCache = spriteCache;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'home-screen';

    const header = document.createElement('header');
    header.className = 'home-header';
    header.innerHTML = `
      <div class="brand">
        <span class="brand-logo">🎮</span>
        <div>
          <h1>Laboratorio de Juegos</h1>
          <p class="muted-label">Creá tus propios juegos pixel-art</p>
        </div>
      </div>
    `;

    const actions = document.createElement('div');
    actions.className = 'tool-group';

    const guideBtn = document.createElement('button');
    guideBtn.type = 'button';
    guideBtn.className = 'btn-flat';
    guideBtn.textContent = '📖 Guía';
    guideBtn.addEventListener('click', () => this.openGuide());

    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn';
    sampleBtn.textContent = '⭐ Ejemplos';
    sampleBtn.addEventListener('click', () => void this.pickSample());

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'btn primary';
    newBtn.textContent = '+ Nuevo juego';
    newBtn.addEventListener('click', () => void this.createNew());

    actions.append(guideBtn, sampleBtn, newBtn);
    header.appendChild(actions);

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'projects-grid';

    this.root.append(header, this.gridEl);
  }

  async refresh(): Promise<void> {
    const projects = await listProjects();
    this.renderList(projects);
  }

  private renderList(projects: Project[]): void {
    this.gridEl.innerHTML = '';

    if (projects.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'home-empty';
      empty.innerHTML = `
        <div class="home-empty-ico">🕹️</div>
        <h2>Todavía no hay juegos guardados</h2>
        <p class="muted-label">Arrancá un proyecto en blanco o cargá uno de los ejemplos (plataformas, calabozo, laberinto o disparos) para ver cómo está hecho.</p>
      `;
      const row = document.createElement('div');
      row.className = 'tool-group';

      const newBtn = document.createElement('button');
      newBtn.type = 'button';
      newBtn.className = 'btn primary';
      newBtn.textContent = '+ Nuevo juego';
      newBtn.addEventListener('click', () => void this.createNew());

      const smpBtn = document.createElement('button');
      smpBtn.type = 'button';
      smpBtn.className = 'btn';
      smpBtn.textContent = '⭐ Cargar un ejemplo';
      smpBtn.addEventListener('click', () => void this.pickSample());

      const gdBtn = document.createElement('button');
      gdBtn.type = 'button';
      gdBtn.className = 'btn-flat';
      gdBtn.textContent = '📖 Leer guía';
      gdBtn.addEventListener('click', () => this.openGuide());

      row.append(newBtn, smpBtn, gdBtn);
      empty.appendChild(row);
      this.gridEl.appendChild(empty);
      return;
    }

    for (const proj of projects) {
      const card = document.createElement('div');
      card.className = 'project-card';

      const thumb = this.renderThumbnail(proj);
      thumb.addEventListener('click', () => this.callbacks.onOpenProject(proj));

      const info = document.createElement('div');
      info.className = 'project-card-info';
      const title = document.createElement('h3');
      title.textContent = proj.name;
      const meta = document.createElement('span');
      meta.className = 'muted-label';
      meta.textContent = `${proj.resolution} · ${proj.scenes.length} escena(s) · ${proj.objectTypes.length} obj.`;
      info.append(title, meta);
      info.addEventListener('click', () => this.callbacks.onOpenProject(proj));

      const cardBtns = document.createElement('div');
      cardBtns.className = 'project-card-actions';

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn primary';
      openBtn.textContent = 'Abrir';
      openBtn.addEventListener('click', () => this.callbacks.onOpenProject(proj));

      const expBtn = document.createElement('button');
      expBtn.type = 'button';
      expBtn.className = 'btn';
      expBtn.textContent = '📤';
      expBtn.title = 'Exportar juego (.html)';
      expBtn.setAttribute('aria-label', 'Exportar juego (.html)');
      expBtn.addEventListener('click', () => showExportModal(proj));

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'btn';
      dupBtn.textContent = '📋';
      dupBtn.title = 'Duplicar';
      dupBtn.addEventListener('click', async () => {
        const name = await showTextModal('Duplicar juego', 'Nombre de la copia', `${proj.name} (copia)`);
        if (!name) return;
        await duplicateProjectInDb(proj, name);
        await this.refresh();
      });

      const renBtn = document.createElement('button');
      renBtn.type = 'button';
      renBtn.className = 'btn';
      renBtn.textContent = '✏️';
      renBtn.title = 'Renombrar';
      renBtn.addEventListener('click', async () => {
        const name = await showTextModal('Renombrar juego', 'Nuevo nombre', proj.name);
        if (!name) return;
        proj.name = name;
        await saveProject(proj);
        await this.refresh();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn danger';
      delBtn.textContent = '🗑';
      delBtn.title = 'Borrar';
      delBtn.addEventListener('click', async () => {
        const ok = await showConfirmModal(
          'Borrar juego',
          `¿Seguro que querés borrar "${proj.name}"? No se puede deshacer.`,
          'Borrar',
          true,
        );
        if (!ok) return;
        await deleteProject(proj.id);
        await this.refresh();
      });

      cardBtns.append(openBtn, expBtn, dupBtn, renBtn, delBtn);
      card.append(thumb, info, cardBtns);
      this.gridEl.appendChild(card);
    }
  }

  private renderThumbnail(proj: Project): HTMLCanvasElement {
    const { width, height } = parseResolution(proj.resolution);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.className = 'project-thumb';
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      const scene = proj.scenes.find((s) => s.id === proj.startSceneId) ?? proj.scenes[0];
      ctx.fillStyle = paletteIndexToCss(scene?.bgColor ?? 26);
      ctx.fillRect(0, 0, width, height);
      if (scene) {
        const sorted = scene.instances.slice().sort((a, b) => a.layer - b.layer);
        for (const inst of sorted) {
          const t = proj.objectTypes.find((o) => o.id === inst.typeId);
          if (!t) continue;
          ctx.drawImage(this.spriteCache.getCanvas(t), inst.x, inst.y);
        }
      }
    }
    return canvas;
  }

  private async createNew(): Promise<void> {
    const cfg = await showProjectSettingsModal({
      title: 'Nuevo juego',
      initialName: 'Mi Juego Nuevo',
      initialResolution: '320x240',
      initialControls: { kind: 'dpad' },
    });
    if (!cfg) return;
    const proj = createEmptyProject(cfg.name, cfg.resolution, cfg.controls);
    await saveProject(proj);
    this.callbacks.onOpenProject(proj);
  }

  private async pickSample(): Promise<void> {
    const chosen = await showSamplesModal(SAMPLE_GAMES);
    if (!chosen) return;
    const sample = chosen.create();
    await saveProject(sample);
    this.callbacks.onOpenProject(sample);
  }

  private openGuide(): void {
    const gv = new GuideView();
    showGuideModal(gv.root);
  }
}
