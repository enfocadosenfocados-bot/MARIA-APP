import type * as PdfjsTypes from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib';
import type { DocumentItem, PageData, PaperTemplateId } from '../types/models';
import { drawShapeOnCanvas, drawStrokeOnCanvas } from './inkRenderer';
import { renderPaperTemplate } from '../templates/paperTemplates';
import { drawStickerOnCanvas, getStickerDataUrl } from '../templates/stickers';

let pdfjsPromise: Promise<typeof PdfjsTypes> | null = null;
async function getPdfjs(): Promise<typeof PdfjsTypes> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      // Configure bundled offline worker (no CDN dependency, works on GitHub Pages & Safari PWA offline)
      mod.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      return mod;
    });
  }
  return pdfjsPromise;
}

const pdfDocCache = new Map<string, PdfjsTypes.PDFDocumentProxy>();

export interface PdfImportMeta {
  pageCount: number;
  pages: Array<{ width: number; height: number; text: string }>;
}

export async function getCachedPdfDocument(
  blobId: string,
  buffer: ArrayBuffer
): Promise<PdfjsTypes.PDFDocumentProxy> {
  const existing = pdfDocCache.get(blobId);
  if (existing) return existing;
  const pdfjsLib = await getPdfjs();
  // Pass a copy because pdf.js transfers/detaches the ArrayBuffer to its worker!
  const copy = new Uint8Array(buffer.slice(0));
  const task = pdfjsLib.getDocument({ data: copy });
  const doc = await task.promise;
  pdfDocCache.set(blobId, doc);
  return doc;
}

export function clearPdfCache(blobId?: string): void {
  if (blobId) {
    const doc = pdfDocCache.get(blobId);
    doc?.destroy();
    pdfDocCache.delete(blobId);
    return;
  }
  pdfDocCache.forEach((d) => d.destroy());
  pdfDocCache.clear();
}

export async function inspectPdfBuffer(buffer: ArrayBuffer): Promise<PdfImportMeta> {
  const pdfjsLib = await getPdfjs();
  const copy = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({ data: copy }).promise;
  const pages: PdfImportMeta['pages'] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    let text = '';
    try {
      const content = await page.getTextContent();
      text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    } catch {
      text = '';
    }
    pages.push({ width: Math.round(vp.width), height: Math.round(vp.height), text });
  }
  await pdf.destroy();
  return { pageCount: pages.length, pages };
}

export async function renderPdfPageToCanvas(
  blobId: string,
  buffer: ArrayBuffer,
  pageIndex: number, // 0-based
  canvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  dpr = 2
): Promise<void> {
  const pdf = await getCachedPdfDocument(blobId, buffer);
  const page = await pdf.getPage(pageIndex + 1);
  const baseVp = page.getViewport({ scale: 1 });
  const scaleX = (targetWidth * dpr) / baseVp.width;
  const scaleY = (targetHeight * dpr) / baseVp.height;
  const vp = page.getViewport({ scale: Math.min(scaleX, scaleY) });

  canvas.width = Math.max(1, Math.round(targetWidth * dpr));
  canvas.height = Math.max(1, Math.round(targetHeight * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport: vp,
  }).promise;
}

const STICKY_BG: Record<string, string> = {
  yellow: '#FEF08A',
  pink: '#FBCFE8',
  blue: '#BAE6FD',
  green: '#BBF7D0',
  purple: '#DDD6FE',
};

export async function renderPageSnapshotDataUrl(
  page: PageData,
  pdfBlobId?: string,
  pdfBuffer?: ArrayBuffer,
  maxWidth = 1024
): Promise<string> {
  const scale = Math.min(1.5, maxWidth / Math.max(1, page.width));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(page.width * scale));
  canvas.height = Math.max(1, Math.round(page.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Base layer
  if (page.pdfPageIndex !== undefined && pdfBlobId && pdfBuffer) {
    try {
      await renderPdfPageToCanvas(pdfBlobId, pdfBuffer, page.pdfPageIndex, canvas, page.width, page.height, scale);
    } catch {
      ctx.scale(scale, scale);
      renderPaperTemplate(ctx, page.width, page.height, page.templateId, page.paperColor);
    }
  } else {
    ctx.save();
    ctx.scale(scale, scale);
    renderPaperTemplate(ctx, page.width, page.height, page.templateId, page.paperColor);
    ctx.restore();
  }

  ctx.save();
  ctx.scale(scale, scale);

  // Images
  for (const im of page.images) {
    try {
      const img = await loadImageAsync(im.dataUrl);
      ctx.drawImage(img, im.x, im.y, im.width, im.height);
    } catch {
      // skip broken image
    }
  }

  // Highlighters below ink
  for (const s of page.strokes) {
    if (s.tool === 'highlighter') drawStrokeOnCanvas(ctx, s);
  }

  // Shapes
  for (const sh of page.shapes) {
    drawShapeOnCanvas(ctx, sh);
  }

  // Ink strokes
  for (const s of page.strokes) {
    if (s.tool !== 'highlighter') drawStrokeOnCanvas(ctx, s);
  }

  // Stickers
  for (const st of page.stickers) {
    try {
      const url = getStickerDataUrl(st.stickerId, st.color);
      const img = await loadImageAsync(url);
      ctx.drawImage(img, st.x, st.y, st.width, st.height);
    } catch {
      drawStickerOnCanvas(ctx, st.stickerId, st.x, st.y, st.width, st.height, st.color);
    }
  }

  // Sticky notes
  for (const sn of page.stickyNotes) {
    ctx.fillStyle = STICKY_BG[sn.color] ?? '#FEF08A';
    ctx.fillRect(sn.x, sn.y, sn.width, sn.height);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sn.x, sn.y, sn.width, sn.height);
    drawWrappedText(ctx, sn.text, sn.x + 12, sn.y + 24, sn.width - 24, 17, '#1F2937', '13px system-ui, sans-serif');
  }

  // Text boxes
  for (const tb of page.textBoxes) {
    if (tb.bgColor && tb.bgColor !== 'transparent') {
      ctx.fillStyle = tb.bgColor;
      ctx.fillRect(tb.x, tb.y, tb.width, tb.height);
    }
    const font = `${tb.italic ? 'italic ' : ''}${tb.bold ? '700 ' : '400 '}${tb.fontSize}px ${tb.fontFamily || 'system-ui, sans-serif'}`;
    drawWrappedText(ctx, tb.text, tb.x + 6, tb.y + tb.fontSize + 4, tb.width - 12, tb.fontSize * 1.3, tb.color, font);
  }

  // Unrevealed tape strips
  for (const tp of page.tapes) {
    if (!tp.revealed) {
      ctx.fillStyle = tp.color;
      ctx.fillRect(tp.x, tp.y, tp.width, tp.height);
    }
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
}

function loadImageAsync(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  color: string,
  font: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = font;
  const paragraphs = text.split('\n');
  let cursorY = y;
  for (const p of paragraphs) {
    const words = p.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cursorY);
        line = w;
        cursorY += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  ctx.restore();
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    return [r, g, b];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r, g, b];
    }
  }
  return [0.08, 0.1, 0.14];
}

// Export annotated PDF (works in Node/Vitest AND browser/Safari!)
export async function exportDocumentToPdf(
  doc: DocumentItem,
  pages: PageData[],
  pdfSourceBuffer?: ArrayBuffer
): Promise<Uint8Array> {
  const outPdf = await PDFDocument.create();
  outPdf.setTitle(doc.title);
  outPdf.setCreator('MARIA APP (Safari PWA)');

  const font = await outPdf.embedFont(StandardFonts.Helvetica);
  const boldFont = await outPdf.embedFont(StandardFonts.HelveticaBold);

  let sourcePdf: PDFDocument | null = null;
  if (pdfSourceBuffer) {
    try {
      sourcePdf = await PDFDocument.load(pdfSourceBuffer.slice(0));
    } catch {
      sourcePdf = null;
    }
  }

  // Handle text docs directly
  if (doc.type === 'textdoc' && doc.textBlocks) {
    let pdfPage = outPdf.addPage([595, 842]);
    let y = 790;
    const margin = 52;
    const usableW = 595 - margin * 2;

    const ensureSpace = (needed: number) => {
      if (y - needed < 54) {
        pdfPage = outPdf.addPage([595, 842]);
        y = 790;
      }
    };

    for (const block of doc.textBlocks) {
      if (block.type === 'divider') {
        ensureSpace(20);
        pdfPage.drawLine({
          start: { x: margin, y },
          end: { x: 595 - margin, y },
          thickness: 1,
          color: rgb(0.75, 0.78, 0.84),
        });
        y -= 20;
        continue;
      }
      const size = block.type === 'h1' ? 22 : block.type === 'h2' ? 16 : block.type === 'h3' ? 13.5 : 11;
      const usedFont = block.type.startsWith('h') ? boldFont : font;
      const prefix =
        block.type === 'bullet' ? '• ' : block.type === 'todo' ? (block.checked ? '[x] ' : '[ ] ') : '';
      const safeText = sanitizePdfWinAnsi(prefix + (block.content || ''));
      const lines = wrapTextForPdf(safeText, usedFont, size, usableW);
      ensureSpace(lines.length * (size * 1.45) + 12);
      for (const ln of lines) {
        pdfPage.drawText(ln, {
          x: margin,
          y,
          size,
          font: usedFont,
          color: rgb(0.08, 0.1, 0.15),
        });
        y -= size * 1.45;
      }
      y -= 8;
    }
    return await outPdf.save();
  }

  // Notebooks / Planners / Annotated PDFs / Whiteboards
  for (const page of pages) {
    let pdfPage;
    if (sourcePdf && page.pdfPageIndex !== undefined && page.pdfPageIndex < sourcePdf.getPageCount()) {
      const [copied] = await outPdf.copyPages(sourcePdf, [page.pdfPageIndex]);
      pdfPage = outPdf.addPage(copied);
    } else {
      pdfPage = outPdf.addPage([page.width, page.height]);
      drawPdfBackgroundTemplate(pdfPage, page.width, page.height, page.templateId, page.paperColor);
    }

    if (page.rotation) {
      pdfPage.setRotation(degrees(page.rotation));
    }

    const { width: pw, height: ph } = pdfPage.getSize();
    const sx = pw / page.width;
    const sy = ph / page.height;
    const py = (canvasY: number) => ph - canvasY * sy;

    // Images
    for (const im of page.images) {
      try {
        if (im.dataUrl.startsWith('data:image/png')) {
          const embedded = await outPdf.embedPng(im.dataUrl);
          pdfPage.drawImage(embedded, {
            x: im.x * sx,
            y: ph - (im.y + im.height) * sy,
            width: im.width * sx,
            height: im.height * sy,
          });
        } else if (im.dataUrl.startsWith('data:image/jpeg') || im.dataUrl.startsWith('data:image/jpg')) {
          const embedded = await outPdf.embedJpg(im.dataUrl);
          pdfPage.drawImage(embedded, {
            x: im.x * sx,
            y: ph - (im.y + im.height) * sy,
            width: im.width * sx,
            height: im.height * sy,
          });
        }
      } catch {
        // skip unsupported image format
      }
    }

    // Strokes (highlighters first, then ink)
    const orderedStrokes = [
      ...page.strokes.filter((s) => s.tool === 'highlighter'),
      ...page.strokes.filter((s) => s.tool !== 'highlighter'),
    ];
    for (const s of orderedStrokes) {
      const [r, g, b] = hexToRgbTuple(s.color);
      const opacity = s.tool === 'highlighter' ? 0.35 : s.opacity ?? 1;
      const pts = s.straightLine && s.points.length >= 2 ? [s.points[0], s.points[s.points.length - 1]] : s.points;
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1];
        const p1 = pts[i];
        pdfPage.drawLine({
          start: { x: p0.x * sx, y: py(p0.y) },
          end: { x: p1.x * sx, y: py(p1.y) },
          thickness: Math.max(0.7, s.width * ((sx + sy) / 2) * (s.tool === 'highlighter' ? 1 : 0.72)),
          color: rgb(r, g, b),
          opacity,
        });
      }
    }

    // Shapes
    for (const sh of page.shapes) {
      const [r, g, b] = hexToRgbTuple(sh.color);
      const minX = Math.min(sh.x1, sh.x2) * sx;
      const w = Math.abs(sh.x2 - sh.x1) * sx;
      const h = Math.abs(sh.y2 - sh.y1) * sy;
      const topY = ph - Math.min(sh.y1, sh.y2) * sy;
      if (sh.kind === 'line' || sh.kind === 'arrow') {
        pdfPage.drawLine({
          start: { x: sh.x1 * sx, y: py(sh.y1) },
          end: { x: sh.x2 * sx, y: py(sh.y2) },
          thickness: Math.max(1, sh.strokeWidth * sx),
          color: rgb(r, g, b),
        });
      } else if (sh.kind === 'rect') {
        pdfPage.drawRectangle({
          x: minX,
          y: topY - h,
          width: w,
          height: h,
          borderColor: rgb(r, g, b),
          borderWidth: Math.max(1, sh.strokeWidth * sx),
        });
      } else if (sh.kind === 'ellipse') {
        pdfPage.drawEllipse({
          x: minX + w / 2,
          y: topY - h / 2,
          xScale: Math.max(1, w / 2),
          yScale: Math.max(1, h / 2),
          borderColor: rgb(r, g, b),
          borderWidth: Math.max(1, sh.strokeWidth * sx),
        });
      } else if (sh.kind === 'triangle') {
        pdfPage.drawLine({ start: { x: minX + w / 2, y: topY }, end: { x: minX + w, y: topY - h }, thickness: Math.max(1, sh.strokeWidth * sx), color: rgb(r, g, b) });
        pdfPage.drawLine({ start: { x: minX + w, y: topY - h }, end: { x: minX, y: topY - h }, thickness: Math.max(1, sh.strokeWidth * sx), color: rgb(r, g, b) });
        pdfPage.drawLine({ start: { x: minX, y: topY - h }, end: { x: minX + w / 2, y: topY }, thickness: Math.max(1, sh.strokeWidth * sx), color: rgb(r, g, b) });
      }
    }

    // Sticky Notes
    for (const sn of page.stickyNotes) {
      const [br, bg, bb] = hexToRgbTuple(STICKY_BG[sn.color] ?? '#FEF08A');
      pdfPage.drawRectangle({
        x: sn.x * sx,
        y: ph - (sn.y + sn.height) * sy,
        width: sn.width * sx,
        height: sn.height * sy,
        color: rgb(br, bg, bb),
        borderColor: rgb(0.55, 0.52, 0.4),
        borderWidth: 0.7,
      });
      const safe = sanitizePdfWinAnsi(sn.text);
      const lines = wrapTextForPdf(safe, font, 10.5 * sx, (sn.width - 16) * sx);
      let cursor = ph - (sn.y + 18) * sy;
      for (const ln of lines) {
        if (cursor < ph - (sn.y + sn.height - 6) * sy) break;
        pdfPage.drawText(ln, {
          x: (sn.x + 10) * sx,
          y: cursor,
          size: 10.5 * sx,
          font,
          color: rgb(0.12, 0.14, 0.18),
        });
        cursor -= 14 * sy;
      }
    }

    // Text Boxes
    for (const tb of page.textBoxes) {
      const [r, g, b] = hexToRgbTuple(tb.color);
      const f = tb.bold ? boldFont : font;
      const size = Math.max(8, tb.fontSize * ((sx + sy) / 2) * 0.92);
      const safe = sanitizePdfWinAnsi(tb.text);
      const lines = wrapTextForPdf(safe, f, size, Math.max(20, tb.width * sx - 8));
      let cursor = ph - (tb.y + tb.fontSize) * sy;
      for (const ln of lines) {
        pdfPage.drawText(ln, {
          x: (tb.x + 4) * sx,
          y: cursor,
          size,
          font: f,
          color: rgb(r, g, b),
        });
        cursor -= size * 1.3;
      }
    }
  }

  return await outPdf.save();
}

function drawPdfBackgroundTemplate(
  pdfPage: import('pdf-lib').PDFPage,
  width: number,
  height: number,
  templateId: PaperTemplateId,
  paperColor: PageData['paperColor']
) {
  const isDark = templateId === 'dark-grid' || paperColor === 'dark';
  const bgRgb = isDark ? rgb(0.11, 0.125, 0.16) : paperColor === 'cream' ? rgb(0.98, 0.96, 0.91) : rgb(1, 1, 1);
  pdfPage.drawRectangle({ x: 0, y: 0, width, height, color: bgRgb });

  const lineRgb = isDark ? rgb(0.32, 0.36, 0.44) : rgb(0.84, 0.87, 0.91);
  if (templateId === 'lined-narrow' || templateId === 'lined-medium' || templateId === 'lined-wide') {
    const gap = templateId === 'lined-narrow' ? 24 : templateId === 'lined-medium' ? 32 : 42;
    for (let y = 88; y < height - 36; y += gap) {
      pdfPage.drawLine({ start: { x: 0, y: height - y }, end: { x: width, y: height - y }, thickness: 0.6, color: lineRgb });
    }
  } else if (templateId === 'grid' || templateId === 'dark-grid') {
    for (let x = 28; x < width; x += 28) {
      pdfPage.drawLine({ start: { x, y: 0 }, end: { x, y: height }, thickness: 0.5, color: lineRgb });
    }
    for (let y = 28; y < height; y += 28) {
      pdfPage.drawLine({ start: { x: 0, y }, end: { x: width, y }, thickness: 0.5, color: lineRgb });
    }
  }
}

// Standard PDF Helvetica supports WinAnsi (Latin-1); replace unsupported glyphs safely
function sanitizePdfWinAnsi(text: string): string {
  return text
    .replace(/→/g, '->')
    .replace(/⁺/g, '+')
    .replace(/⁻/g, '-')
    .replace(/₂/g, '2')
    .replace(/₃/g, '3')
    .replace(/₄/g, '4')
    .replace(/Δ/g, 'Delta ')
    .replace(/[•·]/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '');
}

function wrapTextForPdf(text: string, font: import('pdf-lib').PDFFont, size: number, maxWidth: number): string[] {
  const result: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
        result.push(line);
        line = w;
      } else {
        line = candidate;
      }
    }
    result.push(line);
  }
  return result;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
