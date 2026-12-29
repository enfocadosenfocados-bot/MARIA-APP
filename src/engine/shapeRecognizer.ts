import { v4 as uuidv4 } from 'uuid';
import type { ShapeItem, StrokePoint } from '../types/models';

export function getPointsBounds(points: Array<{ x: number; y: number }>) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

function polylineLength(points: Array<{ x: number; y: number }>): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

function countSignificantCorners(points: Array<{ x: number; y: number }>): number {
  if (points.length < 10) return 0;
  // Simplify by stride distance
  const sampled: Array<{ x: number; y: number }> = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const last = sampled[sampled.length - 1];
    if (Math.hypot(points[i].x - last.x, points[i].y - last.y) >= 12) {
      sampled.push(points[i]);
    }
  }
  if (sampled.length < 4) return 0;

  let corners = 0;
  let cooldown = 0;
  for (let i = 1; i < sampled.length - 1; i++) {
    if (cooldown > 0) {
      cooldown--;
      continue;
    }
    const a = sampled[i - 1];
    const b = sampled[i];
    const c = sampled[i + 1];
    const v1x = b.x - a.x;
    const v1y = b.y - a.y;
    const v2x = c.x - b.x;
    const v2y = c.y - b.y;
    const m1 = Math.hypot(v1x, v1y);
    const m2 = Math.hypot(v2x, v2y);
    if (m1 < 1 || m2 < 1) continue;
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
    const angle = Math.acos(cos);
    if (angle > Math.PI / 3.4) {
      corners++;
      cooldown = 1;
    }
  }
  return corners;
}

export function recognizeShape(
  points: StrokePoint[],
  color: string,
  strokeWidth: number,
  fillColor?: string
): ShapeItem {
  const id = uuidv4();
  if (points.length < 2) {
    const p = points[0] ?? { x: 0, y: 0 };
    return { id, kind: 'line', x1: p.x, y1: p.y, x2: p.x + 1, y2: p.y, color, strokeWidth };
  }

  const start = points[0];
  const end = points[points.length - 1];
  const bounds = getPointsBounds(points);
  const pathLen = polylineLength(points);
  const endDist = Math.hypot(end.x - start.x, end.y - start.y);
  const diag = Math.hypot(bounds.width, bounds.height) || 1;

  // Straight line detection
  if (endDist > 12 && pathLen / endDist < 1.15) {
    return {
      id,
      kind: 'line',
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      color,
      strokeWidth,
    };
  }

  // Closed shapes (start near end)
  const isClosed = endDist < Math.max(38, diag * 0.34) && bounds.width > 16 && bounds.height > 16;

  if (isClosed) {
    // Check ellipse vs rectangle vs triangle using radial variance from center
    const cx = bounds.minX + bounds.width / 2;
    const cy = bounds.minY + bounds.height / 2;
    const rx = bounds.width / 2 || 1;
    const ry = bounds.height / 2 || 1;
    let radErr = 0;
    for (const p of points) {
      const normR = Math.hypot((p.x - cx) / rx, (p.y - cy) / ry);
      radErr += Math.abs(normR - 1);
    }
    const meanRadErr = radErr / points.length;

    if (meanRadErr < 0.145) {
      return {
        id,
        kind: 'ellipse',
        x1: bounds.minX,
        y1: bounds.minY,
        x2: bounds.maxX,
        y2: bounds.maxY,
        color,
        strokeWidth,
        fillColor,
      };
    }

    const corners = countSignificantCorners(points);
    if (corners === 2 || corners === 3) {
      // Distinguish triangle vs rectangle by checking top-width vs bottom-width occupancy
      const topBand = points.filter((p) => p.y < bounds.minY + bounds.height * 0.25);
      const botBand = points.filter((p) => p.y > bounds.maxY - bounds.height * 0.25);
      const topSpan = topBand.length ? getPointsBounds(topBand).width : 0;
      const botSpan = botBand.length ? getPointsBounds(botBand).width : 0;
      if (topSpan < bounds.width * 0.45 && botSpan > bounds.width * 0.65) {
        return {
          id,
          kind: 'triangle',
          x1: bounds.minX,
          y1: bounds.minY,
          x2: bounds.maxX,
          y2: bounds.maxY,
          color,
          strokeWidth,
          fillColor,
        };
      }
      return {
        id,
        kind: 'rect',
        x1: bounds.minX,
        y1: bounds.minY,
        x2: bounds.maxX,
        y2: bounds.maxY,
        color,
        strokeWidth,
        fillColor,
      };
    }

    if (corners >= 4) {
      return {
        id,
        kind: 'rect',
        x1: bounds.minX,
        y1: bounds.minY,
        x2: bounds.maxX,
        y2: bounds.maxY,
        color,
        strokeWidth,
        fillColor,
      };
    }

    return {
      id,
      kind: 'ellipse',
      x1: bounds.minX,
      y1: bounds.minY,
      x2: bounds.maxX,
      y2: bounds.maxY,
      color,
      strokeWidth,
      fillColor,
    };
  }

  // Open polyline fallback -> straight line
  return {
    id,
    kind: 'line',
    x1: start.x,
    y1: start.y,
    x2: end.x,
    y2: end.y,
    color,
    strokeWidth,
  };
}
