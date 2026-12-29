import { useCallback, useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type {
  AISettings,
  AppSettings,
  DocumentItem,
  Flashcard,
  FlashcardDeck,
  Folder,
} from './types/models';
import {
  DEFAULT_APP_SETTINGS,
  createEmptyPage,
  createFolder,
  db,
  deleteDocumentPermanently,
  deleteFolderPermanently,
  duplicateDocument,
  exportFullBackup,
  getAppSettings,
  getDocumentPages,
  importFullBackup,
  loadAISettings,
  requestPersistentStorage,
  saveAISettings,
  saveAppSettings,
  seedInitialWorkspaceIfEmpty,
} from './db/database';
import { exportDocumentToPdf, inspectPdfBuffer, triggerBlobDownload } from './engine/pdfService';
import { AI_SETTINGS_UPDATED_EVENT } from './services/aiClient';
import { TabBar } from './components/TabBar';
import { LibraryView, type LibrarySection } from './components/Library/LibraryView';
import { NewDocumentDialog, type NewItemKind, type NewItemPayload } from './components/Library/NewDocumentDialog';
import { SettingsDialog } from './components/Library/SettingsDialog';
import { NotebookWorkspace } from './components/Editor/NotebookWorkspace';
import { WhiteboardWorkspace } from './components/Whiteboard/WhiteboardWorkspace';
import { TextDocWorkspace } from './components/TextDoc/TextDocWorkspace';
import { StudySetsWorkspace } from './components/StudySets/StudySetsWorkspace';

export function App() {
  const [ready, setReady] = useState(false);
  const [appSettings, setAppSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [aiSettings, setAiSettings] = useState<AISettings>(() => loadAISettings());
  const [folders, setFolders] = useState<Folder[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [pageCounts, setPageCounts] = useState<Record<string, number>>({});

  const [librarySection, setLibrarySection] = useState<LibrarySection>('documents');
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);

  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [newDialogKind, setNewDialogKind] = useState<NewItemKind>('notebook');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const [fList, dList, deckList, allPages] = await Promise.all([
      db.folders.toArray(),
      db.documents.toArray(),
      db.decks.toArray(),
      db.pages.toArray(),
    ]);
    const counts: Record<string, number> = {};
    for (const p of allPages) {
      counts[p.documentId] = (counts[p.documentId] ?? 0) + 1;
    }
    setFolders(fList);
    setDocuments(dList);
    setDecks(deckList);
    setPageCounts(counts);
  }, []);

  useEffect(() => {
    (async () => {
      await requestPersistentStorage();
      await seedInitialWorkspaceIfEmpty();
      const s = await getAppSettings();
      setAppSettings(s);
      await refreshWorkspace();
      setReady(true);
    })();
  }, [refreshWorkspace]);

  // Apply explicit theme override on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (appSettings.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', appSettings.theme);
    }
    root.lang = appSettings.language;
  }, [appSettings.theme, appSettings.language]);

  const handleUpdateAppSettings = async (patch: Partial<AppSettings>) => {
    const next = await saveAppSettings(patch);
    setAppSettings(next);
  };

  const handleUpdateAISettings = (next: AISettings) => {
    setAiSettings(next);
    saveAISettings(next);
  };

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const custom = e as CustomEvent<AISettings>;
      if (custom.detail) setAiSettings(custom.detail);
    };
    window.addEventListener(AI_SETTINGS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(AI_SETTINGS_UPDATED_EVENT, onUpdated);
  }, []);

  const openDocument = (docId: string) => {
    setActiveDeckId(null);
    setOpenTabIds((tabs) => (tabs.includes(docId) ? tabs : [...tabs, docId]));
    setActiveDocId(docId);
  };

  const closeTab = (docId: string) => {
    setOpenTabIds((tabs) => {
      const remaining = tabs.filter((id) => id !== docId);
      if (activeDocId === docId) {
        setActiveDocId(remaining[remaining.length - 1] ?? null);
      }
      return remaining;
    });
  };

  const handleCreateItem = async (payload: NewItemPayload) => {
    const now = Date.now();
    if (payload.kind === 'folder') {
      await createFolder(payload.title, null, payload.folderColor);
      await refreshWorkspace();
      notify('Carpeta creada');
      return;
    }

    if (payload.kind === 'studyset') {
      const deck: FlashcardDeck = {
        id: uuidv4(),
        title: payload.title,
        description: 'Mazo personalizado',
        color: '#007AFF',
        cards: [],
        createdAt: now,
        updatedAt: now,
      };
      await db.decks.put(deck);
      await refreshWorkspace();
      setLibrarySection('studysets');
      setActiveDeckId(deck.id);
      setActiveDocId(null);
      return;
    }

    if (payload.kind === 'pdf' && payload.pdfFile) {
      const buffer = await payload.pdfFile.arrayBuffer();
      const meta = await inspectPdfBuffer(buffer);
      const blobId = uuidv4();
      const docId = uuidv4();
      await db.blobs.put({ id: blobId, mimeType: 'application/pdf', data: buffer });
      const pages = meta.pages.map((mp, idx) => ({
        ...createEmptyPage(docId, idx, 'blank', 'white', mp.width || 612, mp.height || 792),
        pdfPageIndex: idx,
        pdfText: mp.text,
      }));
      const doc: DocumentItem = {
        id: docId,
        title: payload.title,
        type: 'pdf',
        folderId: null,
        coverId: 'minimal-blue',
        favorite: false,
        createdAt: now,
        updatedAt: now,
        trashedAt: null,
        pdfBlobId: blobId,
        outlines: [],
      };
      await db.transaction('rw', db.documents, db.pages, async () => {
        await db.documents.put(doc);
        if (pages.length) await db.pages.bulkPut(pages);
      });
      await refreshWorkspace();
      openDocument(doc.id);
      notify(`PDF importado (${pages.length} págs.)`);
      return;
    }

    if (payload.kind === 'whiteboard') {
      const docId = uuidv4();
      const doc: DocumentItem = {
        id: docId,
        title: payload.title,
        type: 'whiteboard',
        folderId: null,
        coverId: 'academic-teal',
        favorite: false,
        createdAt: now,
        updatedAt: now,
        trashedAt: null,
        outlines: [],
        whiteboardViewport: { x: 860, y: 460, zoom: 1 },
      };
      const page = createEmptyPage(docId, 0, 'dot-grid', 'white', 2400, 1600);
      await db.documents.put(doc);
      await db.pages.put(page);
      await refreshWorkspace();
      openDocument(doc.id);
      return;
    }

    if (payload.kind === 'textdoc') {
      const doc: DocumentItem = {
        id: uuidv4(),
        title: payload.title,
        type: 'textdoc',
        folderId: null,
        coverId: 'minimal-blue',
        favorite: false,
        createdAt: now,
        updatedAt: now,
        trashedAt: null,
        outlines: [],
        textBlocks: [
          { id: uuidv4(), type: 'h1', content: payload.title },
          { id: uuidv4(), type: 'p', content: '' },
        ],
      };
      await db.documents.put(doc);
      await refreshWorkspace();
      openDocument(doc.id);
      return;
    }

    // Notebook or Planner 2027
    const docId = uuidv4();
    const doc: DocumentItem = {
      id: docId,
      title: payload.title,
      type: payload.kind === 'planner' ? 'planner' : 'notebook',
      folderId: null,
      coverId: payload.coverId,
      customCoverDataUrl: payload.customCoverDataUrl,
      favorite: false,
      createdAt: now,
      updatedAt: now,
      trashedAt: null,
      outlines: [],
    };
    const pages =
      payload.kind === 'planner'
        ? [
            createEmptyPage(docId, 0, 'planner-year-2027', payload.paperColor),
            createEmptyPage(docId, 1, 'planner-month', payload.paperColor),
            createEmptyPage(docId, 2, 'planner-week', payload.paperColor),
            createEmptyPage(docId, 3, 'planner-day', payload.paperColor),
            createEmptyPage(docId, 4, 'planner-five-year', payload.paperColor),
          ]
        : [createEmptyPage(docId, 0, payload.templateId, payload.paperColor)];

    await db.transaction('rw', db.documents, db.pages, async () => {
      await db.documents.put(doc);
      await db.pages.bulkPut(pages);
    });
    await refreshWorkspace();
    openDocument(doc.id);
  };

  const handleUpdateDoc = async (next: DocumentItem) => {
    await db.documents.put(next);
    setDocuments((list) => list.map((d) => (d.id === next.id ? next : d)));
  };

  const handleExportBackup = async () => {
    const json = await exportFullBackup();
    const date = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), `maria-app-backup-${date}.json`);
    notify('Respaldo descargado (.json)');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const txt = await file.text();
      const res = await importFullBackup(txt);
      await refreshWorkspace();
      notify(`Respaldo restaurado: ${res.docs} docs, ${res.pages} págs.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error al restaurar respaldo');
    }
  };

  const handleExportDocumentPdf = async (doc: DocumentItem) => {
    const pages = await getDocumentPages(doc.id);
    const pdfBlob = doc.pdfBlobId ? await db.blobs.get(doc.pdfBlobId) : undefined;
    const bytes = await exportDocumentToPdf(doc, pages, pdfBlob?.data);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    triggerBlobDownload(new Blob([copy], { type: 'application/pdf' }), `${doc.title}.pdf`);
    notify('PDF exportado');
  };

  const handleCreateDeckFromAI = async (title: string, cards: Array<Pick<Flashcard, 'frontText' | 'backText'>>) => {
    const now = Date.now();
    const deck: FlashcardDeck = {
      id: uuidv4(),
      title,
      description: 'Generado con MARIA AI',
      color: '#7C3AED',
      createdAt: now,
      updatedAt: now,
      cards: cards.map((c) => ({ ...c, id: uuidv4(), mastery: 0, lastReviewedAt: null })),
    };
    await db.decks.put(deck);
    await refreshWorkspace();
  };

  if (!ready) {
    return (
      <div className="app-shell" style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <img src="./icons/icon-192.png" alt="MARIA APP" style={{ width: 64, height: 64, borderRadius: 16 }} />
        <strong style={{ fontSize: 16 }}>MARIA APP</strong>
      </div>
    );
  }

  const openDocs = openTabIds
    .map((id) => documents.find((d) => d.id === id))
    .filter((d): d is DocumentItem => Boolean(d));
  const activeDoc = activeDocId ? documents.find((d) => d.id === activeDocId) ?? null : null;
  const activeDeck = activeDeckId ? decks.find((d) => d.id === activeDeckId) ?? null : null;

  return (
    <div className="app-shell">
      <TabBar
        lang={appSettings.language}
        openDocs={openDocs}
        activeDocId={activeDoc ? activeDoc.id : null}
        onGoHome={() => {
          setActiveDocId(null);
          setActiveDeckId(null);
          refreshWorkspace();
        }}
        onSelectDoc={(id) => {
          setActiveDeckId(null);
          setActiveDocId(id);
        }}
        onCloseDoc={closeTab}
        onNewClick={() => {
          setNewDialogKind('notebook');
          setNewDialogOpen(true);
        }}
      />

      {activeDoc ? (
        activeDoc.type === 'whiteboard' ? (
          <WhiteboardWorkspace
            doc={activeDoc}
            appSettings={appSettings}
            onUpdateDoc={handleUpdateDoc}
            onNotify={notify}
          />
        ) : activeDoc.type === 'textdoc' ? (
          <TextDocWorkspace
            doc={activeDoc}
            lang={appSettings.language}
            aiSettings={aiSettings}
            onUpdateDoc={handleUpdateDoc}
            onOpenSettings={() => setSettingsOpen(true)}
            onNotify={notify}
          />
        ) : (
          <NotebookWorkspace
            doc={activeDoc}
            appSettings={appSettings}
            aiSettings={aiSettings}
            onUpdateAppSettings={handleUpdateAppSettings}
            onUpdateDoc={handleUpdateDoc}
            onOpenSettings={() => setSettingsOpen(true)}
            onCreateDeckFromAI={handleCreateDeckFromAI}
            onExportBackup={handleExportBackup}
            onNotify={notify}
          />
        )
      ) : activeDeck ? (
        <StudySetsWorkspace
          deck={activeDeck}
          lang={appSettings.language}
          onUpdateDeck={async (next) => {
            await db.decks.put(next);
            setDecks((list) => list.map((d) => (d.id === next.id ? next : d)));
          }}
          onBack={() => setActiveDeckId(null)}
        />
      ) : (
        <LibraryView
          lang={appSettings.language}
          folders={folders}
          documents={documents}
          decks={decks}
          pageCounts={pageCounts}
          applePencilOnly={appSettings.applePencilOnly}
          activeSection={librarySection}
          onChangeSection={setLibrarySection}
          onOpenDocument={openDocument}
          onNewClick={(kind) => {
            setNewDialogKind(kind ?? 'notebook');
            setNewDialogOpen(true);
          }}
          onToggleFavorite={async (doc) => {
            await handleUpdateDoc({ ...doc, favorite: !doc.favorite, updatedAt: Date.now() });
          }}
          onRenameDocument={async (doc) => {
            const next = window.prompt('Nuevo nombre:', doc.title);
            if (next && next.trim()) {
              await handleUpdateDoc({ ...doc, title: next.trim(), updatedAt: Date.now() });
            }
          }}
          onDuplicateDocument={async (doc) => {
            await duplicateDocument(doc.id);
            await refreshWorkspace();
            notify('Documento duplicado');
          }}
          onTrashDocument={async (doc) => {
            await handleUpdateDoc({ ...doc, trashedAt: Date.now() });
            closeTab(doc.id);
            await refreshWorkspace();
          }}
          onRestoreDocument={async (doc) => {
            await handleUpdateDoc({ ...doc, trashedAt: null });
            await refreshWorkspace();
          }}
          onDeleteDocumentForever={async (doc) => {
            await deleteDocumentPermanently(doc.id);
            closeTab(doc.id);
            await refreshWorkspace();
          }}
          onExportDocumentPdf={handleExportDocumentPdf}
          onTrashFolder={async (folder) => {
            await db.folders.update(folder.id, { trashedAt: Date.now() });
            await refreshWorkspace();
          }}
          onRestoreFolder={async (folder) => {
            await db.folders.update(folder.id, { trashedAt: null });
            await refreshWorkspace();
          }}
          onDeleteFolderForever={async (folder) => {
            await deleteFolderPermanently(folder.id);
            await refreshWorkspace();
          }}
          onEmptyTrash={async () => {
            for (const d of documents.filter((x) => x.trashedAt !== null)) {
              await deleteDocumentPermanently(d.id);
            }
            for (const f of folders.filter((x) => x.trashedAt !== null)) {
              await deleteFolderPermanently(f.id);
            }
            await refreshWorkspace();
            notify('Papelera vaciada');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onExportBackup={handleExportBackup}
          onOpenStudyDeck={(deckId) => setActiveDeckId(deckId)}
          onDeleteDeck={async (deckId) => {
            await db.decks.delete(deckId);
            await refreshWorkspace();
          }}
          onTogglePalmRejection={() => handleUpdateAppSettings({ applePencilOnly: !appSettings.applePencilOnly })}
        />
      )}

      <NewDocumentDialog
        open={newDialogOpen}
        lang={appSettings.language}
        initialKind={newDialogKind}
        onClose={() => setNewDialogOpen(false)}
        onSubmit={handleCreateItem}
      />

      <SettingsDialog
        open={settingsOpen}
        appSettings={appSettings}
        aiSettings={aiSettings}
        onClose={() => setSettingsOpen(false)}
        onUpdateAppSettings={handleUpdateAppSettings}
        onUpdateAISettings={handleUpdateAISettings}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <p role="status" className="sr-only">
        {toast ?? ''}
      </p>
      {toast && <div className="toast-status" aria-hidden="true">{toast}</div>}
    </div>
  );
}
