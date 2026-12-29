import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createEmptyPage,
  createFolder,
  db,
  exportFullBackup,
  getDocumentPages,
  importFullBackup,
  searchDocuments,
  seedInitialWorkspaceIfEmpty,
} from '../db/database';

describe('database & backup', () => {
  beforeEach(async () => {
    await db.folders.clear();
    await db.documents.clear();
    await db.pages.clear();
    await db.blobs.clear();
    await db.audioClips.clear();
    await db.decks.clear();
    await db.settings.clear();
  });

  it('seeds starter Goodnotes-style workspace once', async () => {
    await seedInitialWorkspaceIfEmpty();
    const docs = await db.documents.toArray();
    expect(docs.length).toBeGreaterThanOrEqual(4);
    expect(docs.some((d) => d.title.includes('Chemical Bonding'))).toBe(true);
    expect(docs.some((d) => d.title.includes('Five-Year Planner'))).toBe(true);
    expect(docs.some((d) => d.type === 'whiteboard')).toBe(true);
    expect(docs.some((d) => d.type === 'textdoc')).toBe(true);
    const decks = await db.decks.toArray();
    expect(decks[0].cards.length).toBeGreaterThanOrEqual(5);

    // Calling again is idempotent
    await seedInitialWorkspaceIfEmpty();
    expect(await db.documents.count()).toBe(docs.length);
  });

  it('supports search, backup export, wipe, and full restore', async () => {
    await seedInitialWorkspaceIfEmpty();
    await createFolder('Universidad', null, '#60A5FA');
    const hits = await searchDocuments('covalent');
    expect(hits.some((d) => d.title.includes('Chemical Bonding'))).toBe(true);

    const backupJson = await exportFullBackup();
    const parsed = JSON.parse(backupJson);
    expect(parsed.version).toBe(1);

    await db.documents.clear();
    await db.pages.clear();
    expect(await db.documents.count()).toBe(0);

    const res = await importFullBackup(backupJson);
    expect(res.docs).toBeGreaterThanOrEqual(4);
    expect((await getDocumentPages('doc-chemical-bonding')).length).toBe(2);

    const extra = createEmptyPage('doc-chemical-bonding', 2, 'grid', 'cream');
    await db.pages.put(extra);
    expect((await getDocumentPages('doc-chemical-bonding')).length).toBe(3);
  });
});
