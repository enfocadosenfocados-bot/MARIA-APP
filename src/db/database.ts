import Dexie, { type Table } from 'dexie';
import { v4 as uuidv4 } from 'uuid';
import type {
  AISettings,
  AppSettings,
  AudioClip,
  BlobRecord,
  DocumentItem,
  FlashcardDeck,
  Folder,
  PageData,
  PaperColor,
  PaperTemplateId,
} from '../types/models';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'app-settings',
  language: 'es',
  theme: 'system',
  applePencilOnly: true,
  pressureSensitivity: 1.0,
  autoAdvanceZoom: true,
  quickColors: ['#111827', '#007AFF', '#E11D48'],
  quickWidths: [2.2, 4.0, 7.0],
};

export const AI_SETTINGS_STORAGE_KEY = 'maria_app_ai_settings_v1';

export const DEPRECATED_GEMINI_MODELS = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-2.0-flash',
]);

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'gemini',
  geminiApiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
};

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AI_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    const rawGeminiModel =
      typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
        ? parsed.geminiModel.trim()
        : DEFAULT_GEMINI_MODEL;
    const migrated = DEPRECATED_GEMINI_MODELS.has(rawGeminiModel);
    const next: AISettings = {
      provider: parsed.provider === 'openai' ? 'openai' : 'gemini',
      geminiApiKey: typeof parsed.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
      geminiModel: migrated ? DEFAULT_GEMINI_MODEL : rawGeminiModel,
      openaiApiKey: typeof parsed.openaiApiKey === 'string' ? parsed.openaiApiKey : '',
      openaiModel:
        typeof parsed.openaiModel === 'string' && parsed.openaiModel
          ? parsed.openaiModel
          : DEFAULT_AI_SETTINGS.openaiModel,
    };
    if (migrated) {
      localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(next));
    }
    return next;
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

export function saveAISettings(settings: AISettings): void {
  localStorage.setItem(AI_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export class MariaDatabase extends Dexie {
  folders!: Table<Folder, string>;
  documents!: Table<DocumentItem, string>;
  pages!: Table<PageData, string>;
  blobs!: Table<BlobRecord, string>;
  audioClips!: Table<AudioClip, string>;
  decks!: Table<FlashcardDeck, string>;
  settings!: Table<AppSettings, string>;

  constructor() {
    super('MariaAppDB_v1');
    this.version(1).stores({
      folders: 'id, parentId, trashedAt, updatedAt',
      documents: 'id, folderId, type, favorite, trashedAt, updatedAt',
      pages: 'id, documentId, [documentId+order], bookmarked',
      blobs: 'id',
      audioClips: 'id, documentId, pageId, createdAt',
      decks: 'id, updatedAt',
      settings: 'id',
    });
  }
}

export const db = new MariaDatabase();

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore Safari restriction errors
  }
  return false;
}

export function createEmptyPage(
  documentId: string,
  order: number,
  templateId: PaperTemplateId = 'lined-medium',
  paperColor: PaperColor = 'white',
  width = 768,
  height = 1024
): PageData {
  return {
    id: uuidv4(),
    documentId,
    order,
    width,
    height,
    rotation: 0,
    templateId,
    paperColor,
    bookmarked: false,
    strokes: [],
    shapes: [],
    textBoxes: [],
    stickyNotes: [],
    images: [],
    stickers: [],
    tapes: [],
    updatedAt: Date.now(),
  };
}

export async function getAppSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('app-settings');
  if (!existing) {
    await db.settings.put(DEFAULT_APP_SETTINGS);
    return { ...DEFAULT_APP_SETTINGS };
  }
  return {
    ...DEFAULT_APP_SETTINGS,
    ...existing,
    quickColors:
      existing.quickColors?.length === 3
        ? existing.quickColors
        : DEFAULT_APP_SETTINGS.quickColors,
    quickWidths:
      existing.quickWidths?.length === 3
        ? existing.quickWidths
        : DEFAULT_APP_SETTINGS.quickWidths,
  };
}

export async function saveAppSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const next: AppSettings = { ...current, ...patch, id: 'app-settings' };
  await db.settings.put(next);
  return next;
}

export async function createFolder(name: string, parentId: string | null, color = '#60A5FA'): Promise<Folder> {
  const now = Date.now();
  const folder: Folder = {
    id: uuidv4(),
    name: name.trim() || 'Carpeta',
    parentId,
    color,
    createdAt: now,
    updatedAt: now,
    trashedAt: null,
  };
  await db.folders.put(folder);
  return folder;
}

export async function getDocumentPages(documentId: string): Promise<PageData[]> {
  const list = await db.pages.where('documentId').equals(documentId).toArray();
  return list.sort((a, b) => a.order - b.order);
}

export async function savePage(page: PageData): Promise<void> {
  const updated = { ...page, updatedAt: Date.now() };
  await db.pages.put(updated);
  await db.documents.update(page.documentId, { updatedAt: updated.updatedAt });
}

export async function duplicateDocument(docId: string): Promise<DocumentItem | null> {
  const orig = await db.documents.get(docId);
  if (!orig) return null;
  const now = Date.now();
  const newDocId = uuidv4();
  let newPdfBlobId = orig.pdfBlobId;
  if (orig.pdfBlobId) {
    const blob = await db.blobs.get(orig.pdfBlobId);
    if (blob) {
      newPdfBlobId = uuidv4();
      await db.blobs.put({ id: newPdfBlobId, mimeType: blob.mimeType, data: blob.data.slice(0) });
    }
  }
  const origPages = await getDocumentPages(docId);
  const pageMap = new Map<string, string>();
  const newPages = origPages.map((p) => {
    const nid = uuidv4();
    pageMap.set(p.id, nid);
    return {
      ...structuredClone(p),
      id: nid,
      documentId: newDocId,
      updatedAt: now,
    };
  });
  const newDoc: DocumentItem = {
    ...structuredClone(orig),
    id: newDocId,
    title: `${orig.title} (Copia)`,
    pdfBlobId: newPdfBlobId,
    createdAt: now,
    updatedAt: now,
    trashedAt: null,
    outlines: (orig.outlines || []).map((o) => ({
      ...o,
      id: uuidv4(),
      pageId: pageMap.get(o.pageId) ?? newPages[0]?.id ?? o.pageId,
    })),
  };
  await db.transaction('rw', db.documents, db.pages, async () => {
    await db.documents.put(newDoc);
    if (newPages.length) await db.pages.bulkPut(newPages);
  });
  return newDoc;
}

export async function deleteDocumentPermanently(docId: string): Promise<void> {
  const doc = await db.documents.get(docId);
  const clips = await db.audioClips.where('documentId').equals(docId).toArray();
  await db.transaction('rw', db.documents, db.pages, db.audioClips, db.blobs, async () => {
    await db.pages.where('documentId').equals(docId).delete();
    await db.audioClips.where('documentId').equals(docId).delete();
    if (doc?.pdfBlobId) {
      await db.blobs.delete(doc.pdfBlobId);
    }
    for (const c of clips) {
      await db.blobs.delete(c.blobId);
    }
    await db.documents.delete(docId);
  });
}

export async function deleteFolderPermanently(folderId: string): Promise<void> {
  const childDocs = await db.documents.where('folderId').equals(folderId).toArray();
  for (const d of childDocs) {
    await deleteDocumentPermanently(d.id);
  }
  const childFolders = await db.folders.where('parentId').equals(folderId).toArray();
  for (const f of childFolders) {
    await deleteFolderPermanently(f.id);
  }
  await db.folders.delete(folderId);
}

export async function searchDocuments(query: string): Promise<DocumentItem[]> {
  const q = query.trim().toLowerCase();
  const docs = (await db.documents.toArray()).filter((d) => !d.trashedAt);
  if (!q) return docs.sort((a, b) => b.updatedAt - a.updatedAt);

  const pages = await db.pages.toArray();
  const matchedDocIds = new Set<string>();
  for (const d of docs) {
    if (d.title.toLowerCase().includes(q)) matchedDocIds.add(d.id);
    if (d.textBlocks?.some((b) => b.content.toLowerCase().includes(q))) {
      matchedDocIds.add(d.id);
    }
  }
  for (const p of pages) {
    if (p.pdfText?.toLowerCase().includes(q)) matchedDocIds.add(p.documentId);
    if (p.textBoxes?.some((tb) => tb.text.toLowerCase().includes(q))) {
      matchedDocIds.add(p.documentId);
    }
    if (p.stickyNotes?.some((sn) => sn.text.toLowerCase().includes(q))) {
      matchedDocIds.add(p.documentId);
    }
  }
  return docs.filter((d) => matchedDocIds.has(d.id)).sort((a, b) => b.updatedAt - a.updatedAt);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  folders: Folder[];
  documents: DocumentItem[];
  pages: PageData[];
  audioClips: AudioClip[];
  decks: FlashcardDeck[];
  settings: AppSettings[];
  blobs: Array<{ id: string; mimeType: string; dataBase64: string }>;
}

export async function exportFullBackup(): Promise<string> {
  const [folders, documents, pages, audioClips, decks, settings, rawBlobs] = await Promise.all([
    db.folders.toArray(),
    db.documents.toArray(),
    db.pages.toArray(),
    db.audioClips.toArray(),
    db.decks.toArray(),
    db.settings.toArray(),
    db.blobs.toArray(),
  ]);
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    folders,
    documents,
    pages,
    audioClips,
    decks,
    settings,
    blobs: rawBlobs.map((b) => ({
      id: b.id,
      mimeType: b.mimeType,
      dataBase64: arrayBufferToBase64(b.data),
    })),
  };
  return JSON.stringify(payload);
}

export async function importFullBackup(jsonText: string): Promise<{ docs: number; pages: number }> {
  const data = JSON.parse(jsonText) as Partial<BackupPayload>;
  if (!data || data.version !== 1 || !Array.isArray(data.documents)) {
    throw new Error('Archivo de respaldo inválido.');
  }
  await db.transaction(
    'rw',
    [db.folders, db.documents, db.pages, db.audioClips, db.decks, db.settings, db.blobs],
    async () => {
      if (Array.isArray(data.folders) && data.folders.length) await db.folders.bulkPut(data.folders);
      if (Array.isArray(data.documents) && data.documents.length) await db.documents.bulkPut(data.documents);
      if (Array.isArray(data.pages) && data.pages.length) await db.pages.bulkPut(data.pages);
      if (Array.isArray(data.audioClips) && data.audioClips.length) await db.audioClips.bulkPut(data.audioClips);
      if (Array.isArray(data.decks) && data.decks.length) await db.decks.bulkPut(data.decks);
      if (Array.isArray(data.settings) && data.settings.length) await db.settings.bulkPut(data.settings);
      if (Array.isArray(data.blobs) && data.blobs.length) {
        await db.blobs.bulkPut(
          data.blobs.map((b) => ({
            id: b.id,
            mimeType: b.mimeType,
            data: base64ToArrayBuffer(b.dataBase64),
          }))
        );
      }
    }
  );
  return {
    docs: data.documents.length,
    pages: Array.isArray(data.pages) ? data.pages.length : 0,
  };
}

export async function seedInitialWorkspaceIfEmpty(): Promise<void> {
  const existingDocs = await db.documents.count();
  const existingFolders = await db.folders.count();
  if (existingDocs > 0 || existingFolders > 0) return;

  const now = Date.now();

  const classesFolder: Folder = {
    id: 'folder-classes',
    name: 'Clases y Estudio',
    parentId: null,
    color: '#FBBF24',
    createdAt: now - 360000,
    updatedAt: now - 360000,
    trashedAt: null,
  };

  // Sample Notebook 1: Chemical Bonding (inspired by screenshot)
  const chemDocId = 'doc-chemical-bonding';
  const chemPage1 = createEmptyPage(chemDocId, 0, 'dot-grid', 'white', 768, 1024);
  chemPage1.bookmarked = true;
  chemPage1.textBoxes = [
    {
      id: 'tb-chem-title',
      x: 56,
      y: 44,
      width: 650,
      height: 76,
      text: 'Chemical Bonding',
      fontSize: 42,
      fontFamily: 'Georgia, serif',
      color: '#1E293B',
      bold: true,
      italic: false,
      bgColor: 'transparent',
    },
    {
      id: 'tb-chem-sub',
      x: 58,
      y: 122,
      width: 600,
      height: 36,
      text: 'Apuntes listos para escribir con Apple Pencil · Toca la cinta rosa para repasar',
      fontSize: 15,
      fontFamily: 'system-ui, sans-serif',
      color: '#64748B',
      bold: false,
      italic: true,
      bgColor: 'transparent',
    },
    {
      id: 'tb-chem-ionic',
      x: 60,
      y: 196,
      width: 310,
      height: 170,
      text: 'IONIC BONDING\nTransferencia de electrones entre metal y no metal.\nEjemplo: Na + Cl → Na⁺Cl⁻\nAlta energía reticular y sólidos cristalinos.',
      fontSize: 15.5,
      fontFamily: 'system-ui, sans-serif',
      color: '#0F172A',
      bold: false,
      italic: false,
      bgColor: 'rgba(241, 245, 249, 0.85)',
    },
    {
      id: 'tb-chem-covalent',
      x: 400,
      y: 196,
      width: 310,
      height: 170,
      text: 'COVALENT BONDING (Enlace Covalente)\nCompartición de pares de electrones entre no metales.\nEjemplo: H₂O, CO₂, CH₄\nPolar vs. No Polar según electronegatividad.',
      fontSize: 15.5,
      fontFamily: 'system-ui, sans-serif',
      color: '#0F172A',
      bold: false,
      italic: false,
      bgColor: 'rgba(238, 242, 255, 0.85)',
    },
    {
      id: 'tb-chem-answer',
      x: 60,
      y: 660,
      width: 640,
      height: 62,
      text: 'Fórmula clave (Active Recall): ΔEN > 1.7 → Enlace predominantemente iónico',
      fontSize: 18,
      fontFamily: 'ui-monospace, monospace',
      color: '#0F172A',
      bold: true,
      italic: false,
      bgColor: 'rgba(254, 249, 195, 0.7)',
    },
  ];
  chemPage1.stickyNotes = [
    {
      id: 'sn-chem-1',
      x: 455,
      y: 410,
      width: 245,
      height: 175,
      text: 'Recordatorio para el examen:\n\n1. Regla del octeto\n2. Estructuras de Lewis\n3. Geometría VSEPR\n\nTip: Toca el botón IA ✨ para generar flashcards automáticas.',
      color: 'yellow',
    },
  ];
  chemPage1.shapes = [
    {
      id: 'sh-chem-1',
      kind: 'ellipse',
      x1: 110,
      y1: 420,
      x2: 205,
      y2: 515,
      color: '#7C3AED',
      strokeWidth: 3,
      fillColor: 'rgba(196, 181, 253, 0.35)',
    },
    {
      id: 'sh-chem-2',
      kind: 'ellipse',
      x1: 270,
      y1: 440,
      x2: 345,
      y2: 515,
      color: '#0284C7',
      strokeWidth: 3,
      fillColor: 'rgba(186, 230, 253, 0.4)',
    },
    {
      id: 'sh-chem-3',
      kind: 'line',
      x1: 204,
      y1: 472,
      x2: 270,
      y2: 476,
      color: '#1E293B',
      strokeWidth: 4,
    },
  ];
  chemPage1.stickers = [
    {
      id: 'st-chem-1',
      x: 590,
      y: 36,
      width: 116,
      height: 116,
      stickerId: 'atom',
      color: '#8B5CF6',
    },
  ];
  chemPage1.tapes = [
    {
      id: 'tape-chem-1',
      x: 340,
      y: 668,
      width: 348,
      height: 44,
      color: '#EC4899',
      pattern: 'stripes',
      revealed: false,
    },
  ];

  const chemPage2 = createEmptyPage(chemDocId, 1, 'cornell', 'white', 768, 1024);
  chemPage2.textBoxes = [
    {
      id: 'tb-chem-p2',
      x: 52,
      y: 34,
      width: 600,
      height: 44,
      text: 'Notas Cornell — Fuerzas Intermoleculares',
      fontSize: 22,
      fontFamily: 'system-ui, sans-serif',
      color: '#0F172A',
      bold: true,
      italic: false,
      bgColor: 'transparent',
    },
  ];

  const chemDoc: DocumentItem = {
    id: chemDocId,
    title: 'Chemical Bonding — Apuntes',
    type: 'notebook',
    folderId: classesFolder.id,
    coverId: 'lavender-atom',
    favorite: true,
    createdAt: now - 300000,
    updatedAt: now - 50000,
    trashedAt: null,
    outlines: [
      { id: 'out-chem-1', title: '1. Tipos de enlaces (Iónico y Covalente)', pageId: chemPage1.id, parentId: null },
      { id: 'out-chem-2', title: '2. Notas Cornell — Fuerzas intermoleculares', pageId: chemPage2.id, parentId: null },
    ],
  };

  // Sample Planner 2027 (Five-Year Planner)
  const plannerId = 'doc-planner-2027';
  const pYear = createEmptyPage(plannerId, 0, 'planner-year-2027', 'cream', 768, 1024);
  pYear.bookmarked = true;
  const pMonth = createEmptyPage(plannerId, 1, 'planner-month', 'cream', 768, 1024);
  const pWeek = createEmptyPage(plannerId, 2, 'planner-week', 'cream', 768, 1024);
  const pDay = createEmptyPage(plannerId, 3, 'planner-day', 'cream', 768, 1024);
  const pFive = createEmptyPage(plannerId, 4, 'planner-five-year', 'cream', 768, 1024);

  const plannerDoc: DocumentItem = {
    id: plannerId,
    title: 'Five-Year Planner 2027',
    type: 'planner',
    folderId: null,
    coverId: 'five-year-linen',
    favorite: true,
    createdAt: now - 240000,
    updatedAt: now - 100000,
    trashedAt: null,
    outlines: [
      { id: 'out-pl-1', title: 'Calendario Anual 2027', pageId: pYear.id, parentId: null },
      { id: 'out-pl-2', title: 'Vista Mensual', pageId: pMonth.id, parentId: null },
      { id: 'out-pl-3', title: 'Plan Semanal', pageId: pWeek.id, parentId: null },
      { id: 'out-pl-4', title: 'Plan Diario', pageId: pDay.id, parentId: null },
      { id: 'out-pl-5', title: 'Five-Year 2026–2030', pageId: pFive.id, parentId: null },
    ],
  };

  // Sample Whiteboard
  const wbId = 'doc-whiteboard-demo';
  const wbPage = createEmptyPage(wbId, 0, 'dot-grid', 'white', 2400, 1600);
  wbPage.stickyNotes = [
    { id: 'wb-sn-1', x: 980, y: 660, width: 230, height: 150, text: 'Idea Central\n\nOrganizar clases, proyectos y metas del 2027 en MARIA APP.', color: 'blue' },
    { id: 'wb-sn-2', x: 1320, y: 540, width: 210, height: 135, text: 'Apuntes con Apple Pencil\n• Pluma fuente\n• Resaltador recto\n• Zoom Window', color: 'yellow' },
    { id: 'wb-sn-3', x: 1320, y: 740, width: 210, height: 135, text: 'Estudio activo\n• Cinta Tape\n• Flashcards\n• Resúmenes IA', color: 'green' },
  ];
  wbPage.shapes = [
    { id: 'wb-sh-1', kind: 'arrow', x1: 1215, y1: 710, x2: 1314, y2: 615, color: '#007AFF', strokeWidth: 3 },
    { id: 'wb-sh-2', kind: 'arrow', x1: 1215, y1: 750, x2: 1314, y2: 800, color: '#16A34A', strokeWidth: 3 },
  ];
  const wbDoc: DocumentItem = {
    id: wbId,
    title: 'Mapa Mental — Whiteboard',
    type: 'whiteboard',
    folderId: null,
    coverId: 'academic-teal',
    favorite: false,
    createdAt: now - 180000,
    updatedAt: now - 140000,
    trashedAt: null,
    outlines: [],
    whiteboardViewport: { x: 860, y: 460, zoom: 1 },
  };

  // Sample Text Document
  const tdId = 'doc-textdoc-welcome';
  const tdDoc: DocumentItem = {
    id: tdId,
    title: 'Guía Rápida — MARIA APP',
    type: 'textdoc',
    folderId: null,
    coverId: 'minimal-blue',
    favorite: false,
    createdAt: now - 120000,
    updatedAt: now - 120000,
    trashedAt: null,
    outlines: [],
    textBlocks: [
      { id: 'b-1', type: 'h1', content: 'Bienvenida a MARIA APP' },
      { id: 'b-2', type: 'callout', content: 'Tip para iPad Safari: Toca Compartir → "Agregar a pantalla de inicio" para abrir MARIA APP a pantalla completa sin barras de navegación.' },
      { id: 'b-3', type: 'h2', content: 'Qué incluye tu espacio de trabajo' },
      { id: 'b-4', type: 'bullet', content: 'Cuadernos digitales con motor de tinta Apple Pencil (Pluma fuente, Bolígrafo, Pincel y Resaltador).' },
      { id: 'b-5', type: 'bullet', content: 'Rechazo de palma activado por defecto: tu mano y dedos desplazan/hacen zoom y el lápiz escribe.' },
      { id: 'b-6', type: 'bullet', content: 'Importación y exportación real de PDFs con tus anotaciones incrustadas.' },
      { id: 'b-7', type: 'h2', content: 'Checklist inicial' },
      { id: 'b-8', type: 'todo', content: 'Probar escritura y presión en Chemical Bonding', checked: false },
      { id: 'b-9', type: 'todo', content: 'Tocar la cinta rosa (Tape Tool) para revelar la fórmula', checked: false },
      { id: 'b-10', type: 'todo', content: 'Configurar clave opcional de Gemini u OpenAI en Ajustes → IA', checked: false },
    ],
  };

  // Sample Study Set
  const sampleDeck: FlashcardDeck = {
    id: 'deck-chem-1',
    title: 'Química — Enlaces y Estudio',
    description: 'Mazo inicial de repaso activo (Active Recall)',
    color: '#8B5CF6',
    createdAt: now - 200000,
    updatedAt: now - 200000,
    cards: [
      { id: 'fc-1', frontText: '¿Qué ocurre en un enlace iónico?', backText: 'Un átomo (generalmente metal) transfiere electrones a otro (no metal), formando iones de carga opuesta que se atraen.', mastery: 0, lastReviewedAt: null },
      { id: 'fc-2', frontText: '¿Qué caracteriza a un enlace covalente?', backText: 'Dos átomos no metálicos comparten uno o más pares de electrones para alcanzar estabilidad (regla del octeto).', mastery: 1, lastReviewedAt: null },
      { id: 'fc-3', frontText: '¿Qué indica ΔEN > 1.7?', backText: 'Una diferencia de electronegatividad suficientemente alta para considerar el enlace predominantemente iónico.', mastery: 0, lastReviewedAt: null },
      { id: 'fc-4', frontText: '¿Cómo usar la Cinta (Tape Tool) en tus apuntes?', backText: 'Dibuja tiras opacas sobre fórmulas o respuestas y tócalas durante el repaso para revelarlas y ocultarlas.', mastery: 2, lastReviewedAt: null },
      { id: 'fc-5', frontText: '¿Qué hace la Ventana de Zoom?', backText: 'Amplía un renglón en la parte inferior para escribir cómodo con Apple Pencil y avanza sola hacia la derecha.', mastery: 0, lastReviewedAt: null },
    ],
  };

  await db.transaction('rw', [db.folders, db.documents, db.pages, db.decks, db.settings], async () => {
    await db.settings.put(DEFAULT_APP_SETTINGS);
    await db.folders.put(classesFolder);
    await db.documents.bulkPut([chemDoc, plannerDoc, wbDoc, tdDoc]);
    await db.pages.bulkPut([chemPage1, chemPage2, pYear, pMonth, pWeek, pDay, pFive, wbPage]);
    await db.decks.put(sampleDeck);
  });
}
