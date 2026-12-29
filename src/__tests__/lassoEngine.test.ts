import { describe, expect, it } from 'vitest';
import {
  deleteSelection,
  duplicateSelection,
  isPointInPolygon,
  recolorSelection,
  selectItemsInPolygon,
  translateSelection,
} from '../engine/lassoEngine';
import { createEmptyPage } from '../db/database';

describe('lassoEngine', () => {
  it('checks point-in-polygon accurately', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(isPointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(isPointInPolygon({ x: 150, y: 50 }, square)).toBe(false);
  });

  it('selects, translates, recolors, duplicates, and deletes items', () => {
    const page = createEmptyPage('doc-1', 0);
    page.strokes.push({
      id: 's1',
      tool: 'fountain',
      color: '#111827',
      width: 3,
      opacity: 1,
      points: [
        { x: 30, y: 30, pressure: 0.5, t: 1 },
        { x: 50, y: 50, pressure: 0.7, t: 2 },
      ],
    });
    page.strokes.push({
      id: 's2',
      tool: 'ball',
      color: '#111827',
      width: 3,
      opacity: 1,
      points: [
        { x: 400, y: 400, pressure: 0.5, t: 3 },
        { x: 420, y: 420, pressure: 0.5, t: 4 },
      ],
    });

    const sel = selectItemsInPolygon(page, [
      { x: 10, y: 10 },
      { x: 100, y: 10 },
      { x: 100, y: 100 },
      { x: 10, y: 100 },
    ]);
    expect(sel).not.toBeNull();
    expect(sel!.strokeIds).toEqual(['s1']);

    const moved = translateSelection(page, sel!, 25, 10);
    expect(moved.strokes.find((s) => s.id === 's1')!.points[0].x).toBe(55);
    expect(moved.strokes.find((s) => s.id === 's2')!.points[0].x).toBe(400);

    const recolored = recolorSelection(moved, sel!, '#E11D48');
    expect(recolored.strokes.find((s) => s.id === 's1')!.color).toBe('#E11D48');

    const dup = duplicateSelection(recolored, sel!, 15);
    expect(dup.page.strokes.length).toBe(3);

    const del = deleteSelection(recolored, sel!);
    expect(del.strokes.map((s) => s.id)).toEqual(['s2']);
  });
});
