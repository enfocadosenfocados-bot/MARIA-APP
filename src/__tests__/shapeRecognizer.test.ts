import { describe, expect, it } from 'vitest';
import { recognizeShape } from '../engine/shapeRecognizer';
import type { StrokePoint } from '../types/models';

const pt = (x: number, y: number): StrokePoint => ({ x, y, pressure: 0.5, t: Date.now() });

describe('shapeRecognizer', () => {
  it('recognizes a straight horizontal line', () => {
    const pts: StrokePoint[] = [];
    for (let x = 20; x <= 200; x += 10) {
      pts.push(pt(x, 100 + Math.sin(x) * 1.2));
    }
    const shape = recognizeShape(pts, '#111827', 3);
    expect(shape.kind).toBe('line');
    expect(shape.x1).toBe(20);
    expect(shape.x2).toBe(200);
  });

  it('recognizes a circle/ellipse', () => {
    const pts: StrokePoint[] = [];
    const cx = 150;
    const cy = 150;
    const r = 60;
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(pt(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
    const shape = recognizeShape(pts, '#007AFF', 2.5, '#007AFF22');
    expect(shape.kind).toBe('ellipse');
    expect(shape.fillColor).toBe('#007AFF22');
  });

  it('recognizes a rectangle', () => {
    const pts: StrokePoint[] = [];
    const corners = [
      [50, 50],
      [250, 50],
      [250, 170],
      [50, 170],
      [50, 52],
    ];
    for (let c = 0; c < corners.length - 1; c++) {
      const [x1, y1] = corners[c];
      const [x2, y2] = corners[c + 1];
      for (let i = 0; i < 10; i++) {
        const t = i / 10;
        pts.push(pt(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t));
      }
    }
    const shape = recognizeShape(pts, '#16A34A', 3);
    expect(shape.kind).toBe('rect');
  });
});
