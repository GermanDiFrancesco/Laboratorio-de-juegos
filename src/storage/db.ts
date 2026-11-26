import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { cloneProject, migrateProject, type Project } from '../model/types';

interface LabDB extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-updated': number };
  };
  blobs: {
    key: string;
    value: Uint8Array;
  };
}

const DB_NAME = 'laboratorio-juegos-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<LabDB>> | null = null;

function getDb(): Promise<IDBPDatabase<LabDB>> {
  if (!dbPromise) {
    dbPromise = openDB<LabDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const store = db.createObjectStore('projects', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('blobs')) {
          db.createObjectStore('blobs');
        }
      },
    });
  }
  return dbPromise;
}

/**
 * Reinicia la conexión en tests cuando cambia la instancia de fake-indexeddb.
 */
export function resetDbConnectionForTests(): void {
  dbPromise = null;
}

/**
 * Solicita persistencia de almacenamiento local al navegador/WebView.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    // Silencioso si no está soportado
  }
}

export async function listProjects(): Promise<Project[]> {
  const db = await getDb();
  const rows = await db.getAll('projects');
  return rows.map(migrateProject).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<Project | null> {
  const db = await getDb();
  const row = await db.get('projects', id);
  return row ? migrateProject(row) : null;
}

export async function saveProject(project: Project): Promise<void> {
  const db = await getDb();
  const normalized = migrateProject(project);
  normalized.updatedAt = Date.now();
  await db.put('projects', normalized);
}

export async function saveBlob(key: string, bytes: Uint8Array): Promise<void> {
  const db = await getDb();
  await db.put('blobs', bytes, key);
}

export async function getBlob(key: string): Promise<Uint8Array | null> {
  const db = await getDb();
  const res = await db.get('blobs', key);
  return res ?? null;
}

export async function deleteBlob(key: string): Promise<void> {
  const db = await getDb();
  await db.delete('blobs', key);
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDb();
  const existing = await db.get('projects', id);
  if (existing) {
    for (const s of existing.scenes) {
      if (s.background?.blobKey) {
        await db.delete('blobs', s.background.blobKey);
      }
    }
  }
  await db.delete('projects', id);
}

export async function duplicateProjectInDb(source: Project, newName: string): Promise<Project> {
  const { project, blobCopies } = cloneProject(source, newName);
  for (const pair of blobCopies) {
    const bytes = await getBlob(pair.from);
    if (bytes) {
      await saveBlob(pair.to, bytes);
    }
  }
  await saveProject(project);
  return project;
}

/**
 * Guardado automático con debounce y flush inmediato para cambios de pestaña / Play.
 */
export class DebouncedSaver {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: Project | null = null;
  private inFlight: Promise<void> | null = null;
  private readonly delayMs: number;
  private readonly onSaved?: (updatedAt: number) => void;

  constructor(delayMs = 800, onSaved?: (updatedAt: number) => void) {
    this.delayMs = delayMs;
    this.onSaved = onSaved;
  }

  schedule(project: Project): void {
    this.pending = project;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      void this.flush();
    }, this.delayMs);
  }

  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.inFlight) {
      await this.inFlight;
    }
    if (!this.pending) return;
    const toSave = this.pending;
    this.pending = null;
    this.inFlight = saveProject(toSave)
      .then(() => {
        this.onSaved?.(Date.now());
      })
      .finally(() => {
        this.inFlight = null;
      });
    await this.inFlight;
  }

  cancel(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.pending = null;
  }
}
