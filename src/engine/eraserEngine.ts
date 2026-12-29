import { v4 as uuidv4 } from 'uuid';
import type { EraserMode, PageData, Stroke } from '../types/models';

function distToPoint(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

function hitStroke(stroke: Stroke, cx: number, cy: number, radius: number): boolean {
  const r = radius + stroke.width * 0.6;
  if (stroke.straightLine && stroke.points.length >= 2) {
    const a = stroke.points[0];
    const b = stroke.points[stroke.points.length - 1];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((cx - a.x) * vx + (cy - a.y) * vy) / lenSq));
    return distToPoint(cx, cy, a.x + t * vx, a.y + t * vy) <= r;
  }
  return stroke.points.some((p) => distToPoint(cx, cy, p.x, p.y) <= r);
}

export function applyEraser(
  page: PageData,
  cx: number,
  cy: number,
  radius: number,
  mode: EraserMode,
  highlighterOnly: boolean
): { page: PageData; changed: boolean } {
  let changed = false;
  const nextStrokes: Stroke[] = [];

  for (const s of page.strokes) {
    if (highlighterOnly && s.tool !== 'highlighter') {
      nextStrokes.push(s);
      continue;
    }

    if (!hitStroke(s, cx, cy, radius)) {
      nextStrokes.push(s);
      continue;
    }

    changed = true;
    if (mode === 'stroke' || s.straightLine || s.points.length < 3) {
      // Drop whole stroke
      continue;
    }

    // Precision split
    const r = radius + s.width * 0.5;
    let currentSegment: Stroke['points'] = [];
    for (const p of s.points) {
      if (distToPoint(cx, cy, p.x, p.y) > r) {
        currentSegment.push(p);
      } else if (currentSegment.length >= 2) {
        nextStrokes.push({ ...s, id: uuidv4(), points: currentSegment });
        currentSegment = [];
      } else {
        currentSegment = [];
      }
    }
    if (currentSegment.length >= 2) {
      nextStrokes.push({ ...s, id: uuidv4(), points: currentSegment });
    }
  }

  let nextShapes = page.shapes;
  if (!highlighterOnly && mode === 'stroke') {
    const filteredShapes = page.shapes.filter((sh) => {
      const hit =
        distToPoint(cx, cy, sh.x1, sh.y1) <= radius + 8 ||
        distToPoint(cx, cy, sh.x2, sh.y2) <= radius + 8 ||
        distToPoint(cx, cy, (sh.x1 + sh.x2) / 2, (sh.y1 + sh.y2) / 2) <= radius + 12;
      if (hit) changed = true;
      return !hit;
    });
    nextShapes = filteredShapes;
  }

  if (!changed) return { page, changed: false };
  return {
    page: { ...page, strokes: nextStrokes, shapes: nextShapes },
    changed: true,
  };
}
