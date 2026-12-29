export interface StickerDef {
  id: string;
  label: string;
  defaultColor: string;
  svgPath: (color: string) => string;
}

export const STICKER_DEFS: StickerDef[] = [
  {
    id: 'star',
    label: 'Estrella',
    defaultColor: '#F59E0B',
    svgPath: (c) =>
      `<path d="M50 8 L61 36 L91 38 L68 57 L75 87 L50 71 L25 87 L32 57 L9 38 L39 36 Z" fill="${c}" stroke="rgba(0,0,0,0.18)" stroke-width="3" stroke-linejoin="round"/>`,
  },
  {
    id: 'heart',
    label: 'Corazón',
    defaultColor: '#EC4899',
    svgPath: (c) =>
      `<path d="M50 84 C50 84 12 60 12 34 C12 20 22 12 34 12 C42 12 47 17 50 23 C53 17 58 12 66 12 C78 12 88 20 88 34 C88 60 50 84 50 84 Z" fill="${c}" stroke="rgba(0,0,0,0.15)" stroke-width="3"/>`,
  },
  {
    id: 'check',
    label: 'Check',
    defaultColor: '#10B981',
    svgPath: (c) =>
      `<circle cx="50" cy="50" r="40" fill="${c}"/><path d="M30 52 L44 66 L72 36" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  {
    id: 'bulb',
    label: 'Idea',
    defaultColor: '#FBBF24',
    svgPath: (c) =>
      `<path d="M50 12 C32 12 20 25 20 42 C20 55 29 63 36 72 L64 72 C71 63 80 55 80 42 C80 25 68 12 50 12 Z" fill="${c}" stroke="#78350F" stroke-width="3"/><rect x="38" y="75" width="24" height="8" rx="3" fill="#475569"/><rect x="42" y="85" width="16" height="6" rx="3" fill="#334155"/>`,
  },
  {
    id: 'atom',
    label: 'Átomo',
    defaultColor: '#8B5CF6',
    svgPath: (c) =>
      `<g fill="none" stroke="${c}" stroke-width="5"><ellipse cx="50" cy="50" rx="40" ry="15"/><ellipse cx="50" cy="50" rx="40" ry="15" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="40" ry="15" transform="rotate(-60 50 50)"/></g><circle cx="50" cy="50" r="8" fill="${c}"/>`,
  },
  {
    id: 'bookmark-badge',
    label: 'Importante',
    defaultColor: '#EF4444',
    svgPath: (c) =>
      `<path d="M22 10 H78 V88 L50 70 L22 88 Z" fill="${c}" stroke="rgba(0,0,0,0.18)" stroke-width="3" stroke-linejoin="round"/>`,
  },
  {
    id: 'sparkle',
    label: 'Destello',
    defaultColor: '#007AFF',
    svgPath: (c) =>
      `<path d="M50 6 L60 40 L94 50 L60 60 L50 94 L40 60 L6 50 L40 40 Z" fill="${c}"/>`,
  },
  {
    id: 'pin',
    label: 'Chincheta',
    defaultColor: '#E11D48',
    svgPath: (c) =>
      `<circle cx="50" cy="34" r="22" fill="${c}" stroke="rgba(0,0,0,0.2)" stroke-width="3"/><rect x="46" y="56" width="8" height="32" rx="3" fill="#475569"/>`,
  },
  {
    id: 'pill-exam',
    label: 'EXAMEN',
    defaultColor: '#DC2626',
    svgPath: (c) =>
      `<rect x="6" y="28" width="88" height="44" rx="22" fill="${c}"/><text x="50" y="56" text-anchor="middle" fill="#FFFFFF" font-family="system-ui,sans-serif" font-size="18" font-weight="800">EXAM</text>`,
  },
  {
    id: 'pill-todo',
    label: 'TODO',
    defaultColor: '#0284C7',
    svgPath: (c) =>
      `<rect x="6" y="28" width="88" height="44" rx="22" fill="${c}"/><text x="50" y="56" text-anchor="middle" fill="#FFFFFF" font-family="system-ui,sans-serif" font-size="18" font-weight="800">TO DO</text>`,
  },
  {
    id: 'arrow-right',
    label: 'Flecha',
    defaultColor: '#0F172A',
    svgPath: (c) =>
      `<path d="M10 42 H58 V24 L90 50 L58 76 V58 H10 Z" fill="${c}"/>`,
  },
  {
    id: 'flag',
    label: 'Meta',
    defaultColor: '#16A34A',
    svgPath: (c) =>
      `<rect x="20" y="12" width="6" height="78" rx="3" fill="#334155"/><path d="M26 16 H82 L70 34 L82 52 H26 Z" fill="${c}"/>`,
  },
];

const imageCache = new Map<string, HTMLImageElement>();

export function drawStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  stickerId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  onReady?: () => void
): void {
  const def = STICKER_DEFS.find((s) => s.id === stickerId);
  if (!def) return;
  const cacheKey = `${stickerId}:${color}`;
  const existing = imageCache.get(cacheKey);
  if (existing && existing.complete) {
    ctx.drawImage(existing, x, y, width, height);
    return;
  }
  if (!existing && typeof Image !== 'undefined') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${def.svgPath(color)}</svg>`;
    const img = new Image();
    img.onload = () => {
      onReady?.();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    imageCache.set(cacheKey, img);
  }
}

export function getStickerDataUrl(stickerId: string, color: string): string {
  const def = STICKER_DEFS.find((s) => s.id === stickerId) ?? STICKER_DEFS[0];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${def.svgPath(color)}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
