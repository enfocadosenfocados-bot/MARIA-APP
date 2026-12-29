import type { CoverStyleId } from '../types/models';

export const COVER_OPTIONS: Array<{ id: CoverStyleId; labelEs: string; labelEn: string }> = [
  { id: 'lavender-atom', labelEs: 'Lavanda Ciencias', labelEn: 'Lavender Science' },
  { id: 'five-year-linen', labelEs: 'Lino Planner', labelEn: 'Linen Planner' },
  { id: 'minimal-blue', labelEs: 'Azul Minimal', labelEn: 'Minimal Blue' },
  { id: 'botanical-sage', labelEs: 'Verde Salvia', labelEn: 'Botanical Sage' },
  { id: 'sunset-coral', labelEs: 'Coral Atardecer', labelEn: 'Sunset Coral' },
  { id: 'academic-teal', labelEs: 'Turquesa Estudio', labelEn: 'Academic Teal' },
  { id: 'kraft-classic', labelEs: 'Kraft Clásico', labelEn: 'Classic Kraft' },
  { id: 'marble-gold', labelEs: 'Mármol y Oro', labelEn: 'Marble & Gold' },
  { id: 'midnight-ink', labelEs: 'Noche Índigo', labelEn: 'Midnight Ink' },
];

export function NotebookCover({
  coverId,
  title,
  customCoverDataUrl,
}: {
  coverId: CoverStyleId;
  title?: string;
  customCoverDataUrl?: string;
}) {
  if (coverId === 'custom' && customCoverDataUrl) {
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', borderRadius: 8, overflow: 'hidden' }}>
        <img
          src={customCoverDataUrl}
          alt={title || 'Cover'}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        <div
          style={{
            position: 'absolute',
            inset: '0 auto 0 0',
            width: 10,
            background: 'linear-gradient(90deg, rgba(0,0,0,0.22), rgba(255,255,255,0.12), transparent)',
          }}
        />
      </div>
    );
  }

  const palette: Record<Exclude<CoverStyleId, 'custom'>, { bg: string; bg2: string; ink: string; accent: string }> = {
    'lavender-atom': { bg: '#C4A8F7', bg2: '#A78BFA', ink: '#FFFFFF', accent: '#7C3AED' },
    'five-year-linen': { bg: '#F4EFE6', bg2: '#E7DFD2', ink: '#3D352B', accent: '#9A8670' },
    'minimal-blue': { bg: '#38BDF8', bg2: '#007AFF', ink: '#FFFFFF', accent: '#E0F2FE' },
    'botanical-sage': { bg: '#A7C4A0', bg2: '#7EA278', ink: '#FFFFFF', accent: '#E6F2E4' },
    'sunset-coral': { bg: '#FDA4AF', bg2: '#F43F5E', ink: '#FFFFFF', accent: '#FFE4E6' },
    'academic-teal': { bg: '#2DD4BF', bg2: '#0F766E', ink: '#FFFFFF', accent: '#CCFBF1' },
    'kraft-classic': { bg: '#D6B892', bg2: '#BA9468', ink: '#3E2B18', accent: '#7A5634' },
    'marble-gold': { bg: '#F8FAFC', bg2: '#E2E8F0', ink: '#1E293B', accent: '#CA8A04' },
    'midnight-ink': { bg: '#1E293B', bg2: '#0F172A', ink: '#F8FAFC', accent: '#38BDF8' },
  };

  const p = palette[coverId === 'custom' ? 'minimal-blue' : coverId];

  return (
    <svg
      viewBox="0 0 180 240"
      style={{ width: '100%', height: '100%', display: 'block', borderRadius: 8 }}
      role="img"
      aria-label={title || coverId}
    >
      <defs>
        <linearGradient id={`cov-${coverId}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.bg} />
          <stop offset="100%" stopColor={p.bg2} />
        </linearGradient>
      </defs>
      <rect width="180" height="240" rx="8" fill={`url(#cov-${coverId})`} />
      {/* Spine */}
      <rect x="0" y="0" width="14" height="240" fill="rgba(0,0,0,0.14)" />
      <rect x="14" y="0" width="2" height="240" fill="rgba(255,255,255,0.28)" />

      {coverId === 'lavender-atom' && (
        <g transform="translate(96, 152)" stroke={p.ink} strokeOpacity="0.45" strokeWidth="2.5" fill="none">
          <ellipse rx="36" ry="13" />
          <ellipse rx="36" ry="13" transform="rotate(60)" />
          <ellipse rx="36" ry="13" transform="rotate(-60)" />
          <circle r="5" fill={p.ink} fillOpacity="0.65" />
        </g>
      )}

      {coverId === 'five-year-linen' && (
        <g>
          <rect x="28" y="20" width="132" height="200" rx="4" fill="none" stroke="#B8A992" strokeWidth="1.2" />
          <text x="94" y="42" textAnchor="middle" fill="#6F604D" fontSize="9" fontFamily="Georgia, serif">2026–2030</text>
          <text x="94" y="114" textAnchor="middle" fill="#6F604D" fontSize="13" fontStyle="italic" fontFamily="Georgia, serif">the</text>
          <text x="94" y="140" textAnchor="middle" fill="#3D352B" fontSize="16" fontWeight="700" fontFamily="Georgia, serif">Five-Year</text>
          <text x="94" y="162" textAnchor="middle" fill="#3D352B" fontSize="16" fontWeight="700" fontFamily="Georgia, serif">Planner</text>
        </g>
      )}

      {coverId === 'marble-gold' && (
        <g>
          <path d="M20 190 Q70 150 120 180 T180 120" stroke="#CBD5E1" strokeWidth="2" fill="none" opacity="0.7" />
          <path d="M10 120 Q80 90 130 140 T180 90" stroke="#CA8A04" strokeWidth="1.6" fill="none" opacity="0.65" />
        </g>
      )}

      {coverId === 'botanical-sage' && (
        <g transform="translate(96, 165)" stroke={p.ink} strokeOpacity="0.55" fill="none" strokeWidth="2">
          <path d="M0 36 C0 10, 0 -20, 0 -40" />
          <ellipse cx="-14" cy="4" rx="14" ry="7" transform="rotate(-30 -14 4)" />
          <ellipse cx="14" cy="-8" rx="14" ry="7" transform="rotate(30 14 -8)" />
          <ellipse cx="-12" cy="-22" rx="12" ry="6" transform="rotate(-25 -12 -22)" />
        </g>
      )}

      {coverId === 'midnight-ink' && (
        <g opacity="0.45" fill={p.accent}>
          <circle cx="48" cy="176" r="2.5" />
          <circle cx="132" cy="148" r="2" />
          <circle cx="98" cy="196" r="3" />
          <circle cx="144" cy="194" r="1.8" />
          <circle cx="62" cy="140" r="1.8" />
        </g>
      )}

      {coverId !== 'five-year-linen' && (() => {
        const cleanTitle = (title || 'Cuaderno').trim();
        const words = cleanTitle.split(/\s+/);
        let line1 = '';
        let line2 = '';
        for (const w of words) {
          if ((line1 + ' ' + w).trim().length <= 14) {
            line1 = (line1 + ' ' + w).trim();
          } else if ((line2 + ' ' + w).trim().length <= 14) {
            line2 = (line2 + ' ' + w).trim();
          } else {
            if (!line2) line2 = w.slice(0, 12) + '…';
            else if (!line2.endsWith('…')) line2 = line2.slice(0, 12) + '…';
            break;
          }
        }
        return (
          <g>
            <rect
              x="34"
              y="38"
              width="124"
              height="66"
              rx="8"
              fill="rgba(255,255,255,0.94)"
            />
            <text
              x="96"
              y={line2 ? '64' : '74'}
              textAnchor="middle"
              fill="#1E293B"
              fontSize="11.5"
              fontWeight="700"
              fontFamily="-apple-system, system-ui, sans-serif"
            >
              {line1}
            </text>
            {line2 && (
              <text
                x="96"
                y="80"
                textAnchor="middle"
                fill="#475569"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="-apple-system, system-ui, sans-serif"
              >
                {line2}
              </text>
            )}
            <line x1="56" y1="91" x2="136" y2="91" stroke="#CBD5E1" strokeWidth="1.5" />
          </g>
        );
      })()}
    </svg>
  );
}
