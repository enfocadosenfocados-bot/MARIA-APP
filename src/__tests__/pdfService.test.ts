import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { exportDocumentToPdf } from '../engine/pdfService';
import { createEmptyPage } from '../db/database';
import type { DocumentItem } from '../types/models';

describe('pdfService', () => {
  it('exports a notebook page with strokes, shapes, sticky notes, and text into a valid PDF', async () => {
    const doc: DocumentItem = {
      id: 'pdf-test-1',
      title: 'Notas de Prueba',
      type: 'notebook',
      folderId: null,
      coverId: 'minimal-blue',
      favorite: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      trashedAt: null,
      outlines: [],
    };
    const page = createEmptyPage(doc.id, 0, 'lined-medium', 'white');
    page.strokes.push({
      id: 's1',
      tool: 'fountain',
      color: '#007AFF',
      width: 3,
      opacity: 1,
      points: [
        { x: 40, y: 80, pressure: 0.5, t: 1 },
        { x: 220, y: 95, pressure: 0.8, t: 2 },
      ],
    });
    page.strokes.push({
      id: 'hl1',
      tool: 'highlighter',
      color: '#FDE047',
      width: 16,
      opacity: 0.35,
      straightLine: true,
      points: [
        { x: 40, y: 120, pressure: 0.5, t: 3 },
        { x: 300, y: 120, pressure: 0.5, t: 4 },
      ],
    });
    page.shapes.push({
      id: 'sh1',
      kind: 'rect',
      x1: 60,
      y1: 180,
      x2: 240,
      y2: 260,
      color: '#16A34A',
      strokeWidth: 2,
    });
    page.stickyNotes.push({
      id: 'sn1',
      x: 320,
      y: 180,
      width: 200,
      height: 140,
      text: 'Recordatorio → Na⁺Cl⁻ y ΔEN',
      color: 'yellow',
    });
    page.textBoxes.push({
      id: 'tb1',
      x: 40,
      y: 30,
      width: 400,
      height: 40,
      text: 'Título Química H₂O',
      fontSize: 22,
      fontFamily: 'system-ui',
      color: '#111827',
      bold: true,
      italic: false,
      bgColor: 'transparent',
    });

    const bytes = await exportDocumentToPdf(doc, [page]);
    expect(bytes.length).toBeGreaterThan(500);
    const header = String.fromCharCode(...bytes.slice(0, 5));
    expect(header).toBe('%PDF-');

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
    expect(parsed.getTitle()).toBe('Notas de Prueba');
  });

  it('exports a structured textdoc into a valid PDF', async () => {
    const doc: DocumentItem = {
      id: 'td-pdf',
      title: 'Resumen TextDoc',
      type: 'textdoc',
      folderId: null,
      coverId: 'minimal-blue',
      favorite: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      trashedAt: null,
      outlines: [],
      textBlocks: [
        { id: '1', type: 'h1', content: 'Encabezado Principal' },
        { id: '2', type: 'todo', content: 'Revisar apuntes', checked: true },
        { id: '3', type: 'bullet', content: 'Punto importante con acento: café, acción.' },
        { id: '4', type: 'divider', content: '' },
      ],
    };
    const bytes = await exportDocumentToPdf(doc, []);
    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });
});
