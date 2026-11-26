import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyProject } from '../src/model/types';
import {
  deleteProject,
  duplicateProjectInDb,
  getBlob,
  getProject,
  listProjects,
  resetDbConnectionForTests,
  saveBlob,
  saveProject,
} from '../src/storage/db';

describe('IndexedDB storage', () => {
  beforeEach(() => {
    resetDbConnectionForTests();
  });

  it('guarda, lista, duplica y borra proyectos y blobs', async () => {
    const p = createEmptyProject('Aventura', '320x240', { kind: 'dpad' });
    const bytes = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    p.scenes[0].background = { blobKey: 'bg_1', usePalette: true };
    await saveBlob('bg_1', bytes);
    await saveProject(p);

    const loaded = await getProject(p.id);
    expect(loaded).not.toBeNull();
    expect(loaded!.name).toBe('Aventura');

    const loadedBlob = await getBlob('bg_1');
    expect(loadedBlob).toEqual(bytes);

    const dup = await duplicateProjectInDb(loaded!, 'Aventura 2');
    const all = await listProjects();
    expect(all.length).toBeGreaterThanOrEqual(2);
    expect(dup.scenes[0].background?.blobKey).not.toBe('bg_1');
    expect(await getBlob(dup.scenes[0].background!.blobKey)).toEqual(bytes);

    await deleteProject(p.id);
    expect(await getProject(p.id)).toBeNull();
    expect(await getBlob('bg_1')).toBeNull();
  });
});
