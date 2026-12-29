import type { PaperColor, PaperTemplateId } from '../types/models';

export const PAPER_TEMPLATE_LIST: Array<{ id: PaperTemplateId; category: 'basic' | 'planner' }> = [
  { id: 'blank', category: 'basic' },
  { id: 'lined-narrow', category: 'basic' },
  { id: 'lined-medium', category: 'basic' },
  { id: 'lined-wide', category: 'basic' },
  { id: 'grid', category: 'basic' },
  { id: 'dot-grid', category: 'basic' },
  { id: 'cornell', category: 'basic' },
  { id: 'todo', category: 'basic' },
  { id: 'music', category: 'basic' },
  { id: 'dark-grid', category: 'basic' },
  { id: 'planner-year-2027', category: 'planner' },
  { id: 'planner-month', category: 'planner' },
  { id: 'planner-week', category: 'planner' },
  { id: 'planner-day', category: 'planner' },
  { id: 'planner-five-year', category: 'planner' },
];

export function getPaperBackgroundHex(paperColor: PaperColor, templateId: PaperTemplateId): string {
  if (templateId === 'dark-grid' || paperColor === 'dark') return '#1C2029';
  if (paperColor === 'cream') return '#FAF5E8';
  return '#FFFFFF';
}

export function renderPaperTemplate(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  templateId: PaperTemplateId,
  paperColor: PaperColor
): void {
  const isDark = templateId === 'dark-grid' || paperColor === 'dark';
  const bg = getPaperBackgroundHex(paperColor, templateId);
  const line = isDark ? 'rgba(203, 213, 225, 0.16)' : paperColor === 'cream' ? 'rgba(138, 114, 82, 0.24)' : 'rgba(100, 116, 139, 0.22)';
  const strong = isDark ? 'rgba(226, 232, 240, 0.34)' : paperColor === 'cream' ? 'rgba(110, 88, 60, 0.42)' : 'rgba(51, 65, 85, 0.38)';
  const accent = isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.35)';
  const textCol = isDark ? '#CBD5E1' : paperColor === 'cream' ? '#5C4A33' : '#475569';
  const mutedCol = isDark ? '#94A3B8' : paperColor === 'cream' ? '#8C7456' : '#64748B';

  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (templateId === 'blank') {
    ctx.restore();
    return;
  }

  if (templateId === 'lined-narrow' || templateId === 'lined-medium' || templateId === 'lined-wide') {
    const gap = templateId === 'lined-narrow' ? 24 : templateId === 'lined-medium' ? 32 : 42;
    const topMargin = 88;
    const leftMargin = 72;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    for (let y = topMargin; y < height - 36; y += gap) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(leftMargin + 0.5, 0);
    ctx.lineTo(leftMargin + 0.5, height);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (templateId === 'grid' || templateId === 'dark-grid') {
    const step = 28;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
      ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (templateId === 'dot-grid') {
    const step = 28;
    ctx.fillStyle = isDark ? 'rgba(203,213,225,0.28)' : 'rgba(100,116,139,0.34)';
    for (let y = step; y < height - step / 2; y += step) {
      for (let x = step; x < width - step / 2; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (templateId === 'cornell') {
    const headerY = 96;
    const cueX = Math.round(width * 0.28);
    const summaryY = Math.round(height * 0.8);

    ctx.strokeStyle = strong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(32, headerY);
    ctx.lineTo(width - 32, headerY);
    ctx.moveTo(cueX, headerY);
    ctx.lineTo(cueX, summaryY);
    ctx.moveTo(32, summaryY);
    ctx.lineTo(width - 32, summaryY);
    ctx.stroke();

    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    for (let y = headerY + 32; y < summaryY - 8; y += 32) {
      ctx.beginPath();
      ctx.moveTo(cueX + 12, y);
      ctx.lineTo(width - 32, y);
      ctx.stroke();
    }

    ctx.fillStyle = mutedCol;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('IDEAS CLAVE / CUES', 38, headerY + 22);
    ctx.fillText('APUNTES / NOTES', cueX + 14, headerY + 22);
    ctx.fillText('RESUMEN / SUMMARY', 38, summaryY + 22);
    ctx.restore();
    return;
  }

  if (templateId === 'todo') {
    ctx.fillStyle = textCol;
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText('To-Do List', 48, 66);
    ctx.strokeStyle = strong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(48, 80);
    ctx.lineTo(width - 48, 80);
    ctx.stroke();

    let y = 124;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.2;
    while (y < height - 56) {
      ctx.strokeRect(50, y - 16, 18, 18);
      ctx.beginPath();
      ctx.moveTo(82, y + 4);
      ctx.lineTo(width - 48, y + 4);
      ctx.stroke();
      y += 42;
    }
    ctx.restore();
    return;
  }

  if (templateId === 'music') {
    ctx.strokeStyle = strong;
    ctx.lineWidth = 1;
    const marginX = 48;
    let staffY = 92;
    while (staffY + 48 < height - 48) {
      for (let i = 0; i < 5; i++) {
        const y = staffY + i * 10;
        ctx.beginPath();
        ctx.moveTo(marginX, y + 0.5);
        ctx.lineTo(width - marginX, y + 0.5);
        ctx.stroke();
      }
      staffY += 92;
    }
    ctx.restore();
    return;
  }

  if (templateId === 'planner-year-2027') {
    ctx.fillStyle = textCol;
    ctx.font = '700 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('2027 · Planificador Anual', width / 2, 68);
    ctx.textAlign = 'left';

    const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const cols = 3;
    const padX = 42;
    const gapX = 22;
    const gapY = 24;
    const cardW = (width - padX * 2 - gapX * (cols - 1)) / cols;
    const cardH = 198;
    const startY = 104;

    months.forEach((m, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      ctx.strokeStyle = strong;
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = textCol;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(m.toUpperCase(), x + 10, y + 22);

      const firstDay = new Date(2027, idx, 1).getDay();
      const daysInMonth = new Date(2027, idx + 1, 0).getDate();
      const dayLabels = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
      ctx.fillStyle = mutedCol;
      ctx.font = '600 9px system-ui, sans-serif';
      const cellW = (cardW - 16) / 7;
      dayLabels.forEach((d, di) => {
        ctx.fillText(d, x + 10 + di * cellW, y + 40);
      });

      ctx.fillStyle = textCol;
      ctx.font = '500 10px system-ui, sans-serif';
      for (let day = 1; day <= daysInMonth; day++) {
        const pos = firstDay + day - 1;
        const dx = pos % 7;
        const dy = Math.floor(pos / 7);
        ctx.fillText(String(day), x + 10 + dx * cellW, y + 60 + dy * 21);
      }
    });
    ctx.restore();
    return;
  }

  if (templateId === 'planner-month') {
    ctx.fillStyle = textCol;
    ctx.font = '700 28px Georgia, serif';
    ctx.fillText('Enero 2027', 42, 66);
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = mutedCol;
    ctx.fillText('OBJETIVOS DEL MES · NOTAS', width - 220, 62);

    const gridX = 42;
    const gridY = 104;
    const gridW = width - 84;
    const gridH = height - 180;
    const cellW = gridW / 7;
    const cellH = gridH / 5;
    const days = ['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'];

    ctx.fillStyle = mutedCol;
    ctx.font = '700 10px system-ui, sans-serif';
    days.forEach((d, i) => ctx.fillText(d, gridX + i * cellW + 8, gridY - 10));

    ctx.strokeStyle = strong;
    ctx.lineWidth = 1;
    let dayNum = 1;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        const cx = gridX + c * cellW;
        const cy = gridY + r * cellH;
        ctx.strokeRect(cx, cy, cellW, cellH);
        const slot = r * 7 + c;
        if (slot >= 4 && dayNum <= 31) {
          ctx.fillStyle = textCol;
          ctx.font = '600 12px system-ui, sans-serif';
          ctx.fillText(String(dayNum), cx + 8, cy + 20);
          dayNum++;
        }
      }
    }
    ctx.restore();
    return;
  }

  if (templateId === 'planner-week') {
    ctx.fillStyle = textCol;
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText('Plan Semanal', 42, 64);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = mutedCol;
    ctx.fillText('Semana del ____ al ____', width - 220, 64);

    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado / Domingo', 'Prioridades'];
    const padX = 42;
    const gap = 14;
    const colW = (width - padX * 2 - gap) / 2;
    const rowH = 198;
    const startY = 92;

    days.forEach((d, i) => {
      if (i === 6) {
        const x = padX + colW + gap;
        const y = startY + 3 * (rowH + 14);
        ctx.strokeStyle = strong;
        ctx.strokeRect(x, y, colW, rowH);
        ctx.fillStyle = textCol;
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(d.toUpperCase(), x + 12, y + 24);
        ctx.strokeStyle = line;
        for (let ly = y + 48; ly < y + rowH - 12; ly += 28) {
          ctx.strokeRect(x + 12, ly - 12, 14, 14);
          ctx.beginPath();
          ctx.moveTo(x + 34, ly + 2);
          ctx.lineTo(x + colW - 12, ly + 2);
          ctx.stroke();
        }
        return;
      }
      const c = i % 2;
      const r = Math.floor(i / 2);
      const x = padX + c * (colW + gap);
      const y = startY + r * (rowH + 14);
      ctx.strokeStyle = strong;
      ctx.strokeRect(x, y, colW, rowH);
      ctx.fillStyle = textCol;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(d.toUpperCase(), x + 12, y + 24);
      ctx.strokeStyle = line;
      for (let ly = y + 48; ly < y + rowH - 12; ly += 28) {
        ctx.beginPath();
        ctx.moveTo(x + 12, ly);
        ctx.lineTo(x + colW - 12, ly);
        ctx.stroke();
      }
    });
    ctx.restore();
    return;
  }

  if (templateId === 'planner-day') {
    ctx.fillStyle = textCol;
    ctx.font = '700 32px Georgia, serif';
    ctx.fillText('Domingo', 46, 68);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = mutedCol;
    ctx.fillText('FECHA: ____ / ____ / 2027', width - 224, 66);

    ctx.strokeStyle = strong;
    ctx.beginPath();
    ctx.moveTo(46, 86);
    ctx.lineTo(width - 46, 86);
    ctx.stroke();

    // Left column: hourly schedule
    const midX = Math.round(width * 0.5);
    ctx.fillStyle = mutedCol;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('HORARIO', 46, 112);
    ctx.fillText('TOP 3 PRIORIDADES', midX + 20, 112);

    ctx.font = '600 11px system-ui, sans-serif';
    for (let h = 6; h <= 22; h++) {
      const y = 142 + (h - 6) * 48;
      ctx.fillStyle = mutedCol;
      ctx.fillText(`${String(h).padStart(2, '0')}:00`, 46, y);
      ctx.strokeStyle = line;
      ctx.beginPath();
      ctx.moveTo(92, y - 4);
      ctx.lineTo(midX - 16, y - 4);
      ctx.stroke();
    }

    // Right column: Top 3, Tasks, Notes
    for (let i = 0; i < 3; i++) {
      const y = 144 + i * 44;
      ctx.strokeStyle = strong;
      ctx.strokeRect(midX + 20, y - 16, 18, 18);
      ctx.strokeStyle = line;
      ctx.beginPath();
      ctx.moveTo(midX + 48, y + 2);
      ctx.lineTo(width - 46, y + 2);
      ctx.stroke();
    }

    ctx.fillStyle = mutedCol;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('TAREAS', midX + 20, 300);
    for (let i = 0; i < 7; i++) {
      const y = 334 + i * 38;
      ctx.strokeStyle = line;
      ctx.strokeRect(midX + 20, y - 14, 15, 15);
      ctx.beginPath();
      ctx.moveTo(midX + 44, y + 2);
      ctx.lineTo(width - 46, y + 2);
      ctx.stroke();
    }

    ctx.fillStyle = mutedCol;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('NOTAS Y GRATITUD', midX + 20, 622);
    for (let y = 656; y < height - 56; y += 30) {
      ctx.strokeStyle = line;
      ctx.beginPath();
      ctx.moveTo(midX + 20, y);
      ctx.lineTo(width - 46, y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (templateId === 'planner-five-year') {
    ctx.textAlign = 'center';
    ctx.fillStyle = textCol;
    ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText('the', width / 2, 54);
    ctx.font = '700 30px Georgia, serif';
    ctx.fillText('Five-Year Planner', width / 2, 88);
    ctx.textAlign = 'left';

    const years = [2026, 2027, 2028, 2029, 2030];
    const startY = 122;
    const rowH = 166;
    years.forEach((yr, idx) => {
      const y = startY + idx * rowH;
      ctx.strokeStyle = strong;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(48, y, width - 96, rowH - 18);

      ctx.fillStyle = textCol;
      ctx.font = '700 18px Georgia, serif';
      ctx.fillText(String(yr), 64, y + 30);

      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      for (let ly = y + 52; ly < y + rowH - 26; ly += 28) {
        ctx.beginPath();
        ctx.moveTo(64, ly);
        ctx.lineTo(width - 64, ly);
        ctx.stroke();
      }
    });
    ctx.restore();
  }
}
