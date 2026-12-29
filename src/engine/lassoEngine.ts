import { v4 as uuidv4 } from 'uuid';
import type { PageData, SelectionState } from '../types/models';

export function isPointInPolygon(
  point: { x: number; y: number },
  polygon: Array<{ x: number; y: number }>
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi || 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function selectItemsInPolygon(
  page: PageData,
  polygon: Array<{ x: number; y: number }>
): SelectionState | null {
  if (polygon.length < 3) return null;

  const strokeIds = page.strokes
    .filter((s) => s.points.some((p) => isPointInPolygon(p, polygon)))
    .map((s) => s.id);

  const shapeIds = page.shapes
    .filter((sh) => {
      const cx = (sh.x1 + sh.x2) / 2;
      const cy = (sh.y1 + sh.y2) / 2;
      return (
        isPointInPolygon({ x: cx, y: cy }, polygon) ||
        isPointInPolygon({ x: sh.x1, y: sh.y1 }, polygon) ||
        isPointInPolygon({ x: sh.x2, y: sh.y2 }, polygon)
      );
    })
    .map((s) => s.id);

  const textBoxIds = page.textBoxes
    .filter((t) => isPointInPolygon({ x: t.x + t.width / 2, y: t.y + t.height / 2 }, polygon))
    .map((t) => t.id);

  const stickyIds = page.stickyNotes
    .filter((s) => isPointInPolygon({ x: s.x + s.width / 2, y: s.y + s.height / 2 }, polygon))
    .map((s) => s.id);

  const imageIds = page.images
    .filter((im) => isPointInPolygon({ x: im.x + im.width / 2, y: im.y + im.height / 2 }, polygon))
    .map((im) => im.id);

  const stickerIds = page.stickers
    .filter((st) => isPointInPolygon({ x: st.x + st.width / 2, y: st.y + st.height / 2 }, polygon))
    .map((st) => st.id);

  const tapeIds = page.tapes
    .filter((tp) => isPointInPolygon({ x: tp.x + tp.width / 2, y: tp.y + tp.height / 2 }, polygon))
    .map((tp) => tp.id);

  const total =
    strokeIds.length +
    shapeIds.length +
    textBoxIds.length +
    stickyIds.length +
    imageIds.length +
    stickerIds.length +
    tapeIds.length;
  if (total === 0) return null;

  const sel: SelectionState = {
    strokeIds,
    shapeIds,
    textBoxIds,
    stickyIds,
    imageIds,
    stickerIds,
    tapeIds,
    polygon,
    bounds: { x: 0, y: 0, width: 0, height: 0 },
  };
  sel.bounds = computeSelectionBounds(page, sel);
  return sel;
}

export function computeSelectionBounds(page: PageData, sel: SelectionState) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const expand = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const s of page.strokes) {
    if (!sel.strokeIds.includes(s.id)) continue;
    for (const p of s.points) expand(p.x, p.y);
  }
  for (const sh of page.shapes) {
    if (!sel.shapeIds.includes(sh.id)) continue;
    expand(sh.x1, sh.y1);
    expand(sh.x2, sh.y2);
  }
  for (const t of page.textBoxes) {
    if (!sel.textBoxIds.includes(t.id)) continue;
    expand(t.x, t.y);
    expand(t.x + t.width, t.y + t.height);
  }
  for (const s of page.stickyNotes) {
    if (!sel.stickyIds.includes(s.id)) continue;
    expand(s.x, s.y);
    expand(s.x + s.width, s.y + s.height);
  }
  for (const im of page.images) {
    if (!sel.imageIds.includes(im.id)) continue;
    expand(im.x, im.y);
    expand(im.x + im.width, im.y + im.height);
  }
  for (const st of page.stickers) {
    if (!sel.stickerIds.includes(st.id)) continue;
    expand(st.x, st.y);
    expand(st.x + st.width, st.y + st.height);
  }
  for (const tp of page.tapes) {
    if (!sel.tapeIds.includes(tp.id)) continue;
    expand(tp.x, tp.y);
    expand(tp.x + tp.width, tp.y + tp.height);
  }

  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 0, height: 0 };
  const pad = 10;
  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}

export function translateSelection(page: PageData, sel: SelectionState, dx: number, dy: number): PageData {
  return {
    ...page,
    strokes: page.strokes.map((s) =>
      sel.strokeIds.includes(s.id)
        ? { ...s, points: s.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })) }
        : s
    ),
    shapes: page.shapes.map((sh) =>
      sel.shapeIds.includes(sh.id)
        ? { ...sh, x1: sh.x1 + dx, y1: sh.y1 + dy, x2: sh.x2 + dx, y2: sh.y2 + dy }
        : sh
    ),
    textBoxes: page.textBoxes.map((t) =>
      sel.textBoxIds.includes(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t
    ),
    stickyNotes: page.stickyNotes.map((s) =>
      sel.stickyIds.includes(s.id) ? { ...s, x: s.x + dx, y: s.y + dy } : s
    ),
    images: page.images.map((im) =>
      sel.imageIds.includes(im.id) ? { ...im, x: im.x + dx, y: im.y + dy } : im
    ),
    stickers: page.stickers.map((st) =>
      sel.stickerIds.includes(st.id) ? { ...st, x: st.x + dx, y: st.y + dy } : st
    ),
    tapes: page.tapes.map((tp) =>
      sel.tapeIds.includes(tp.id) ? { ...tp, x: tp.x + dx, y: tp.y + dy } : tp
    ),
  };
}

export function scaleSelection(page: PageData, sel: SelectionState, factor: number): PageData {
  const cx = sel.bounds.x + sel.bounds.width / 2;
  const cy = sel.bounds.y + sel.bounds.height / 2;
  const sx = (x: number) => cx + (x - cx) * factor;
  const sy = (y: number) => cy + (y - cy) * factor;

  return {
    ...page,
    strokes: page.strokes.map((s) =>
      sel.strokeIds.includes(s.id)
        ? {
            ...s,
            width: Math.max(0.8, s.width * factor),
            points: s.points.map((p) => ({ ...p, x: sx(p.x), y: sy(p.y) })),
          }
        : s
    ),
    shapes: page.shapes.map((sh) =>
      sel.shapeIds.includes(sh.id)
        ? { ...sh, x1: sx(sh.x1), y1: sy(sh.y1), x2: sx(sh.x2), y2: sy(sh.y2) }
        : sh
    ),
    textBoxes: page.textBoxes.map((t) =>
      sel.textBoxIds.includes(t.id)
        ? { ...t, x: sx(t.x), y: sy(t.y), width: Math.max(60, t.width * factor), height: Math.max(28, t.height * factor) }
        : t
    ),
    stickyNotes: page.stickyNotes.map((s) =>
      sel.stickyIds.includes(s.id)
        ? { ...s, x: sx(s.x), y: sy(s.y), width: Math.max(80, s.width * factor), height: Math.max(60, s.height * factor) }
        : s
    ),
    images: page.images.map((im) =>
      sel.imageIds.includes(im.id)
        ? { ...im, x: sx(im.x), y: sy(im.y), width: Math.max(40, im.width * factor), height: Math.max(40, im.height * factor) }
        : im
    ),
    stickers: page.stickers.map((st) =>
      sel.stickerIds.includes(st.id)
        ? { ...st, x: sx(st.x), y: sy(st.y), width: Math.max(24, st.width * factor), height: Math.max(24, st.height * factor) }
        : st
    ),
  };
}

export function recolorSelection(page: PageData, sel: SelectionState, color: string): PageData {
  return {
    ...page,
    strokes: page.strokes.map((s) => (sel.strokeIds.includes(s.id) ? { ...s, color } : s)),
    shapes: page.shapes.map((sh) => (sel.shapeIds.includes(sh.id) ? { ...sh, color } : sh)),
    textBoxes: page.textBoxes.map((t) => (sel.textBoxIds.includes(t.id) ? { ...t, color } : t)),
    stickers: page.stickers.map((st) => (sel.stickerIds.includes(st.id) ? { ...st, color } : st)),
  };
}

export function deleteSelection(page: PageData, sel: SelectionState): PageData {
  return {
    ...page,
    strokes: page.strokes.filter((s) => !sel.strokeIds.includes(s.id)),
    shapes: page.shapes.filter((sh) => !sel.shapeIds.includes(sh.id)),
    textBoxes: page.textBoxes.filter((t) => !sel.textBoxIds.includes(t.id)),
    stickyNotes: page.stickyNotes.filter((s) => !sel.stickyIds.includes(s.id)),
    images: page.images.filter((im) => !sel.imageIds.includes(im.id)),
    stickers: page.stickers.filter((st) => !sel.stickerIds.includes(st.id)),
    tapes: page.tapes.filter((tp) => !sel.tapeIds.includes(tp.id)),
  };
}

export function duplicateSelection(
  page: PageData,
  sel: SelectionState,
  offset = 24
): { page: PageData; selection: SelectionState } {
  const newStrokeIds: string[] = [];
  const newShapeIds: string[] = [];
  const newTextIds: string[] = [];
  const newStickyIds: string[] = [];
  const newImageIds: string[] = [];
  const newStickerIds: string[] = [];
  const newTapeIds: string[] = [];

  const clonedStrokes = page.strokes
    .filter((s) => sel.strokeIds.includes(s.id))
    .map((s) => {
      const id = uuidv4();
      newStrokeIds.push(id);
      return { ...s, id, points: s.points.map((p) => ({ ...p, x: p.x + offset, y: p.y + offset })) };
    });

  const clonedShapes = page.shapes
    .filter((sh) => sel.shapeIds.includes(sh.id))
    .map((sh) => {
      const id = uuidv4();
      newShapeIds.push(id);
      return { ...sh, id, x1: sh.x1 + offset, y1: sh.y1 + offset, x2: sh.x2 + offset, y2: sh.y2 + offset };
    });

  const clonedTexts = page.textBoxes
    .filter((t) => sel.textBoxIds.includes(t.id))
    .map((t) => {
      const id = uuidv4();
      newTextIds.push(id);
      return { ...t, id, x: t.x + offset, y: t.y + offset };
    });

  const clonedStickies = page.stickyNotes
    .filter((s) => sel.stickyIds.includes(s.id))
    .map((s) => {
      const id = uuidv4();
      newStickyIds.push(id);
      return { ...s, id, x: s.x + offset, y: s.y + offset };
    });

  const clonedImages = page.images
    .filter((im) => sel.imageIds.includes(im.id))
    .map((im) => {
      const id = uuidv4();
      newImageIds.push(id);
      return { ...im, id, x: im.x + offset, y: im.y + offset };
    });

  const clonedStickers = page.stickers
    .filter((st) => sel.stickerIds.includes(st.id))
    .map((st) => {
      const id = uuidv4();
      newStickerIds.push(id);
      return { ...st, id, x: st.x + offset, y: st.y + offset };
    });

  const clonedTapes = page.tapes
    .filter((tp) => sel.tapeIds.includes(tp.id))
    .map((tp) => {
      const id = uuidv4();
      newTapeIds.push(id);
      return { ...tp, id, x: tp.x + offset, y: tp.y + offset };
    });

  const nextPage: PageData = {
    ...page,
    strokes: [...page.strokes, ...clonedStrokes],
    shapes: [...page.shapes, ...clonedShapes],
    textBoxes: [...page.textBoxes, ...clonedTexts],
    stickyNotes: [...page.stickyNotes, ...clonedStickies],
    images: [...page.images, ...clonedImages],
    stickers: [...page.stickers, ...clonedStickers],
    tapes: [...page.tapes, ...clonedTapes],
  };

  const nextSel: SelectionState = {
    strokeIds: newStrokeIds,
    shapeIds: newShapeIds,
    textBoxIds: newTextIds,
    stickyIds: newStickyIds,
    imageIds: newImageIds,
    stickerIds: newStickerIds,
    tapeIds: newTapeIds,
    polygon: sel.polygon.map((p) => ({ x: p.x + offset, y: p.y + offset })),
    bounds: { x: sel.bounds.x + offset, y: sel.bounds.y + offset, width: sel.bounds.width, height: sel.bounds.height },
  };
  return { page: nextPage, selection: nextSel };
}
