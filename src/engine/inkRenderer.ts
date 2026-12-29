import { getStroke, type StrokeOptions } from 'perfect-freehand';
import type { ShapeItem, Stroke, StrokePoint } from '../types/models';

export function getSvgPathFromStroke(points: number[][]): string {
  if (!points.length) return '';
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M ${x.toFixed(2)} ${y.toFixed(2)} L ${(x + 0.1).toFixed(2)} ${(y + 0.1).toFixed(2)} Z`;
  }
  const d = points.reduce<string[]>(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(
        x0.toFixed(2),
        y0.toFixed(2),
        ((x0 + x1) / 2).toFixed(2),
        ((y0 + y1) / 2).toFixed(2)
      );
      return acc;
    },
    ['M', points[0][0].toFixed(2), points[0][1].toFixed(2), 'Q']
  );
  d.push('Z');
  return d.join(' ');
}

export function getStrokeOptionsForTool(
  tool: Stroke['tool'],
  width: number,
  hasRealPressure: boolean,
  sensitivity = 1.0
): StrokeOptions {
  const scaledWidth = Math.max(0.8, width);
  if (tool === 'ball') {
    return {
      size: scaledWidth,
      thinning: 0.06,
      smoothing: 0.5,
      streamline: 0.45,
      simulatePressure: false,
      start: { cap: true, taper: 0 },
      end: { cap: true, taper: 0 },
    };
  }
  if (tool === 'brush') {
    return {
      size: scaledWidth * (1.25 + (sensitivity - 1) * 0.25),
      thinning: Math.min(0.92, 0.78 * sensitivity),
      smoothing: 0.62,
      streamline: 0.55,
      simulatePressure: !hasRealPressure,
      start: { cap: true, taper: scaledWidth * 0.6 },
      end: { cap: true, taper: scaledWidth * 1.1 },
    };
  }
  // Fountain pen default
  return {
    size: scaledWidth * (1 + (sensitivity - 1) * 0.15),
    thinning: Math.min(0.78, 0.54 * sensitivity),
    smoothing: 0.55,
    streamline: 0.5,
    simulatePressure: !hasRealPressure,
    start: { cap: true, taper: scaledWidth * 0.25 },
    end: { cap: true, taper: scaledWidth * 0.5 },
  };
}

export function hasRealStylusPressure(points: StrokePoint[]): boolean {
  if (points.length < 3) return false;
  const first = points[0].pressure;
  return points.some((p) => Math.abs(p.pressure - first) > 0.04 && p.pressure !== 0.5);
}

export function drawStrokeOnCanvas(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  pressureSensitivity = 1.0
): void {
  const pts = stroke.points;
  if (!pts.length) return;

  ctx.save();

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = stroke.opacity ?? 0.36;
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (stroke.straightLine && pts.length >= 2) {
      const a = pts[0];
      const b = pts[pts.length - 1];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else if (pts.length === 1) {
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[0].x + 0.1, pts[0].y);
    } else {
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  const realP = hasRealStylusPressure(pts);
  const inputPoints = pts.map((p) => [p.x, p.y, p.pressure] as [number, number, number]);

  if (inputPoints.length === 1) {
    ctx.fillStyle = stroke.color;
    ctx.globalAlpha = stroke.opacity ?? 1;
    ctx.beginPath();
    ctx.arc(inputPoints[0][0], inputPoints[0][1], Math.max(0.8, stroke.width / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const opts = getStrokeOptionsForTool(stroke.tool, stroke.width, realP, pressureSensitivity);
  const outline = getStroke(inputPoints, opts);
  const pathData = getSvgPathFromStroke(outline);
  if (!pathData) {
    ctx.restore();
    return;
  }

  ctx.globalAlpha = stroke.opacity ?? 1;
  ctx.fillStyle = stroke.color;
  if (typeof Path2D !== 'undefined') {
    ctx.fill(new Path2D(pathData));
  } else {
    ctx.beginPath();
    ctx.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length; i++) {
      ctx.lineTo(outline[i][0], outline[i][1]);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawShapeOnCanvas(ctx: CanvasRenderingContext2D, shape: ShapeItem): void {
  const { kind, x1, y1, x2, y2, color, strokeWidth, fillColor } = shape;
  const minX = Math.min(x1, x2);
  const minY = Math.min(y1, y2);
  const w = Math.abs(x2 - x1);
  const h = Math.abs(y2 - y1);

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (kind === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(11, strokeWidth * 3.8);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  } else if (kind === 'rect') {
    ctx.beginPath();
    ctx.rect(minX, minY, w, h);
    if (fillColor && fillColor !== 'transparent') {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (kind === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(minX + w / 2, minY + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    if (fillColor && fillColor !== 'transparent') {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (kind === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(minX + w / 2, minY);
    ctx.lineTo(minX + w, minY + h);
    ctx.lineTo(minX, minY + h);
    ctx.closePath();
    if (fillColor && fillColor !== 'transparent') {
      ctx.fillStyle = fillColor;
      ctx.fill();
    }
    ctx.stroke();
  }

  ctx.restore();
}
