import { describe, expect, it } from 'vitest';
import {
  getStrokeOptionsForTool,
  getSvgPathFromStroke,
  hasRealStylusPressure,
} from '../engine/inkRenderer';

describe('inkRenderer', () => {
  it('generates SVG path from stroke outline points', () => {
    const path = getSvgPathFromStroke([
      [10, 10],
      [20, 12],
      [30, 15],
    ]);
    expect(path.startsWith('M ')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(getSvgPathFromStroke([])).toBe('');
  });

  it('detects Apple Pencil variable pressure vs uniform mouse pressure', () => {
    expect(
      hasRealStylusPressure([
        { x: 0, y: 0, pressure: 0.5, t: 1 },
        { x: 5, y: 5, pressure: 0.5, t: 2 },
        { x: 10, y: 10, pressure: 0.5, t: 3 },
      ])
    ).toBe(false);

    expect(
      hasRealStylusPressure([
        { x: 0, y: 0, pressure: 0.18, t: 1 },
        { x: 5, y: 5, pressure: 0.62, t: 2 },
        { x: 10, y: 10, pressure: 0.89, t: 3 },
      ])
    ).toBe(true);
  });

  it('configures fountain, ball, and brush pens distinctly', () => {
    const fountain = getStrokeOptionsForTool('fountain', 4, true, 1.0);
    const ball = getStrokeOptionsForTool('ball', 4, true, 1.0);
    const brush = getStrokeOptionsForTool('brush', 4, true, 1.0);
    expect(ball.thinning!).toBeLessThan(fountain.thinning!);
    expect(brush.thinning!).toBeGreaterThan(fountain.thinning!);
    expect(fountain.simulatePressure).toBe(false);
  });
});
