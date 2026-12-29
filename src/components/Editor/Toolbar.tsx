import { useEffect, useRef } from 'react';
import {
  Bookmark,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Highlighter,
  ImagePlus,
  Lasso,
  Mic,
  PanelLeft,
  PenTool,
  Pointer,
  Plus,
  Redo2,
  ScanSearch,
  Shapes,
  Sparkles,
  Sticker,
  StickyNote,
  Type,
  Undo2,
} from 'lucide-react';
import type {
  EditorTool,
  EraserMode,
  Language,
  PenStyle,
  StickyColor,
} from '../../types/models';
import { t } from '../../i18n/translations';
import { STICKER_DEFS } from '../../templates/stickers';
import { attachToolbarRovingTabindex } from '../../utils/toolbarKeyboard';
import { safeHidePopover, safeTogglePopover } from '../../utils/popoverFallback';

const EXTENDED_COLORS = [
  '#111827', '#374151', '#007AFF', '#0284C7', '#0D9488', '#16A34A',
  '#7C3AED', '#EC4899', '#E11D48', '#EA580C', '#D97706', '#FACC15',
];

const HIGHLIGHTER_COLORS = ['#FDE047', '#86EFAC', '#7DD3FC', '#F9A8D4', '#DDD6FE', '#FDBA74'];
const TAPE_COLORS = ['#EC4899', '#38BDF8', '#FBBF24', '#34D399', '#A78BFA', '#475569'];

interface ToolbarProps {
  lang: Language;
  activeTool: EditorTool;
  penStyle: PenStyle;
  eraserMode: EraserMode;
  eraseHighlighterOnly: boolean;
  straightHighlighter: boolean;
  fillShapes: boolean;
  activeColor: string;
  activeWidth: number;
  quickColors: [string, string, string];
  quickWidths: [number, number, number];
  tapeColor: string;
  tapePattern: 'dots' | 'stripes' | 'solid';
  stickyColor: StickyColor;
  applePencilOnly: boolean;
  zoomWindowOpen: boolean;
  sidebarOpen: boolean;
  aiOpen: boolean;
  audioOpen: boolean;
  isBookmarked: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onSelectTool: (tool: EditorTool) => void;
  onSelectPenStyle: (style: PenStyle) => void;
  onSelectEraserMode: (mode: EraserMode) => void;
  onToggleEraseHighlighterOnly: () => void;
  onClearPageInk: () => void;
  onToggleStraightHighlighter: () => void;
  onToggleFillShapes: () => void;
  onSelectColor: (color: string) => void;
  onUpdateQuickColor: (index: 0 | 1 | 2, color: string) => void;
  onSelectWidth: (width: number) => void;
  onUpdateQuickWidth: (index: 0 | 1 | 2, width: number) => void;
  onSelectTapeColor: (color: string) => void;
  onSelectTapePattern: (pat: 'dots' | 'stripes' | 'solid') => void;
  onRevealAllTape: () => void;
  onHideAllTape: () => void;
  onSelectSticker: (stickerId: string, color: string) => void;
  onSelectStickyColor: (color: StickyColor) => void;
  onImageFilePicked: (file: File) => void;
  onTogglePalmRejection: () => void;
  onToggleZoomWindow: () => void;
  onToggleSidebar: () => void;
  onToggleAI: () => void;
  onToggleAudio: () => void;
  onToggleBookmark: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onAddPage: () => void;
  onExport: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { lang, activeTool } = props;
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => attachToolbarRovingTabindex(barRef.current), []);

  const toolClick = (tool: EditorTool, popId?: string, btn?: HTMLElement | null) => {
    if (popId && activeTool === tool) {
      safeTogglePopover(popId, btn ?? null);
    } else {
      props.onSelectTool(tool);
    }
  };

  const activeColorIdx = props.quickColors.findIndex(
    (c) => c.toLowerCase() === props.activeColor.toLowerCase()
  );

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label="Herramientas del cuaderno"
      {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
      className="gn-toolbar"
    >
      {/* Left navigation & history */}
      <div role="group" aria-label="Navegación" className="gn-toolbar-group">
        <button
          type="button"
          className="tool-btn"
          aria-pressed={props.sidebarOpen}
          aria-label={t(lang, 'sidebarPages')}
          title={t(lang, 'sidebarPages')}
          onClick={props.onToggleSidebar}
        >
          <PanelLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="tool-btn"
          aria-pressed={props.isBookmarked}
          aria-label={t(lang, 'bookmark')}
          title={t(lang, 'bookmark')}
          onClick={props.onToggleBookmark}
        >
          <Bookmark size={17} fill={props.isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="tool-btn"
          aria-disabled={!props.canUndo}
          aria-label={t(lang, 'undo')}
          title={t(lang, 'undo')}
          onClick={() => props.canUndo && props.onUndo()}
        >
          <Undo2 size={17} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="tool-btn"
          aria-disabled={!props.canRedo}
          aria-label={t(lang, 'redo')}
          title={t(lang, 'redo')}
          onClick={() => props.canRedo && props.onRedo()}
        >
          <Redo2 size={17} aria-hidden="true" />
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="gn-toolbar-sep" />

      {/* Main Goodnotes toolset */}
      <div role="group" aria-label="Herramientas de escritura" className="gn-toolbar-group">
        <button
          type="button"
          className="tool-btn"
          aria-pressed={props.zoomWindowOpen}
          aria-label={t(lang, 'toolZoomWin')}
          title={t(lang, 'toolZoomWin')}
          onClick={props.onToggleZoomWindow}
        >
          <ScanSearch size={18} aria-hidden="true" />
        </button>

        {/* Pen */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'pen'}
          aria-label={t(lang, 'toolPen')}
          title={t(lang, 'toolPen')}
          onClick={(e) => toolClick('pen', 'pop-pen', e.currentTarget)}
        >
          <PenTool size={18} aria-hidden="true" />
        </button>
        <div id="pop-pen" popover="auto" className="gn-popover" style={{ minWidth: 220 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(['fountain', 'ball', 'brush'] as PenStyle[]).map((style) => (
              <button
                key={style}
                type="button"
                className="sidebar-nav-btn"
                aria-pressed={props.penStyle === style}
                style={{ minHeight: 36 }}
                onClick={() => {
                  props.onSelectPenStyle(style);
                  props.onSelectTool('pen');
                  safeHidePopover('pop-pen');
                }}
              >
                <PenTool size={15} />
                <span>
                  {t(lang, style === 'fountain' ? 'penFountain' : style === 'ball' ? 'penBall' : 'penBrush')}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Eraser */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'eraser'}
          aria-label={t(lang, 'toolEraser')}
          title={t(lang, 'toolEraser')}
          onClick={(e) => toolClick('eraser', 'pop-eraser', e.currentTarget)}
        >
          <Eraser size={18} aria-hidden="true" />
        </button>
        <div id="pop-eraser" popover="auto" className="gn-popover" style={{ minWidth: 230 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button type="button" className="sidebar-nav-btn" aria-pressed={props.eraserMode === 'precision'} style={{ minHeight: 36 }} onClick={() => props.onSelectEraserMode('precision')}>
              <span>{t(lang, 'eraserPrecision')}</span>
            </button>
            <button type="button" className="sidebar-nav-btn" aria-pressed={props.eraserMode === 'stroke'} style={{ minHeight: 36 }} onClick={() => props.onSelectEraserMode('stroke')}>
              <span>{t(lang, 'eraserStroke')}</span>
            </button>
            <div className="toggle-row" style={{ padding: '6px 8px', border: 'none' }}>
              <span style={{ fontSize: 13 }}>{t(lang, 'eraserHighlighterOnly')}</span>
              <button type="button" role="switch" aria-checked={props.eraseHighlighterOnly} className="toggle-switch" onClick={props.onToggleEraseHighlighterOnly} />
            </div>
            <button type="button" className="btn-danger" style={{ marginTop: 4 }} onClick={() => { safeHidePopover('pop-eraser'); props.onClearPageInk(); }}>
              {t(lang, 'clearPage')}
            </button>
          </div>
        </div>

        {/* Highlighter */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'highlighter'}
          aria-label={t(lang, 'toolHighlighter')}
          title={t(lang, 'toolHighlighter')}
          onClick={(e) => toolClick('highlighter', 'pop-hl', e.currentTarget)}
        >
          <Highlighter size={18} aria-hidden="true" />
        </button>
        <div id="pop-hl" popover="auto" className="gn-popover" style={{ minWidth: 220 }}>
          <div className="toggle-row" style={{ padding: '4px 0 8px' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{t(lang, 'straightLine')}</span>
            <button type="button" role="switch" aria-checked={props.straightHighlighter} className="toggle-switch" onClick={props.onToggleStraightHighlighter} />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 10 }}>
            {HIGHLIGHTER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className="swatch-dot-btn"
                aria-label={c}
                aria-pressed={props.activeColor === c}
                onClick={() => {
                  props.onSelectColor(c);
                  props.onSelectTool('highlighter');
                  safeHidePopover('pop-hl');
                }}
              >
                <span className="swatch-dot-inner" style={{ background: c }} />
              </button>
            ))}
          </div>
        </div>

        {/* Shapes */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'shape'}
          aria-label={t(lang, 'toolShape')}
          title={t(lang, 'toolShape')}
          onClick={(e) => toolClick('shape', 'pop-shape', e.currentTarget)}
        >
          <Shapes size={18} aria-hidden="true" />
        </button>
        <div id="pop-shape" popover="auto" className="gn-popover" style={{ minWidth: 210 }}>
          <div className="toggle-row" style={{ padding: '4px 0', border: 'none' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{t(lang, 'fillShape')}</span>
            <button type="button" role="switch" aria-checked={props.fillShapes} className="toggle-switch" onClick={props.onToggleFillShapes} />
          </div>
          <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
            Dibuja una línea, círculo, rectángulo o triángulo y se perfecciona automáticamente.
          </p>
        </div>

        {/* Lasso */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'lasso'}
          aria-label={t(lang, 'toolLasso')}
          title={t(lang, 'toolLasso')}
          onClick={() => props.onSelectTool('lasso')}
        >
          <Lasso size={18} aria-hidden="true" />
        </button>

        {/* Tape tool */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'tape'}
          aria-label={t(lang, 'toolTape')}
          title={t(lang, 'toolTape')}
          onClick={(e) => toolClick('tape', 'pop-tape', e.currentTarget)}
        >
          <EyeOff size={18} aria-hidden="true" />
        </button>
        <div id="pop-tape" popover="auto" className="gn-popover" style={{ minWidth: 230 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
            {TAPE_COLORS.map((c) => (
              <button key={c} type="button" className="swatch-dot-btn" aria-pressed={props.tapeColor === c} onClick={() => props.onSelectTapeColor(c)}>
                <span className="swatch-dot-inner" style={{ background: c }} />
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            {(['stripes', 'dots', 'solid'] as const).map((p) => (
              <button key={p} type="button" className="btn-secondary" style={{ minHeight: 30, fontSize: 12, padding: '0 10px', borderColor: props.tapePattern === p ? 'var(--accent)' : undefined }} onClick={() => props.onSelectTapePattern(p)}>
                {p}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn-secondary" style={{ flex: 1, minHeight: 32, fontSize: 12 }} onClick={() => { props.onRevealAllTape(); safeHidePopover('pop-tape'); }}>
              <Eye size={13} /> {t(lang, 'tapeRevealAll')}
            </button>
            <button type="button" className="btn-secondary" style={{ flex: 1, minHeight: 32, fontSize: 12 }} onClick={() => { props.onHideAllTape(); safeHidePopover('pop-tape'); }}>
              <EyeOff size={13} /> {t(lang, 'tapeHideAll')}
            </button>
          </div>
        </div>

        {/* Stickers */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'sticker'}
          aria-label={t(lang, 'toolSticker')}
          title={t(lang, 'toolSticker')}
          onClick={(e) => {
            props.onSelectTool('sticker');
            safeTogglePopover('pop-sticker', e.currentTarget);
          }}
        >
          <Sticker size={18} aria-hidden="true" />
        </button>
        <div id="pop-sticker" popover="auto" className="gn-popover" style={{ minWidth: 250 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {STICKER_DEFS.map((st) => (
              <button
                key={st.id}
                type="button"
                title={st.label}
                onClick={() => {
                  props.onSelectSticker(st.id, st.defaultColor);
                  safeHidePopover('pop-sticker');
                }}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 10,
                  padding: 6,
                  background: 'var(--bg-app)',
                  aspectRatio: '1 / 1',
                }}
                dangerouslySetInnerHTML={{
                  __html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%">${st.svgPath(st.defaultColor)}</svg>`,
                }}
              />
            ))}
          </div>
        </div>

        {/* Image */}
        <label className="tool-btn" title={t(lang, 'toolImage')} aria-label={t(lang, 'toolImage')} style={{ cursor: 'pointer' }}>
          <ImagePlus size={18} aria-hidden="true" />
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) props.onImageFilePicked(f);
              e.target.value = '';
            }}
          />
        </label>

        {/* Text */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'text'}
          aria-label={t(lang, 'toolText')}
          title={t(lang, 'toolText')}
          onClick={() => props.onSelectTool('text')}
        >
          <Type size={18} aria-hidden="true" />
        </button>

        {/* Sticky Note */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'sticky'}
          aria-label={t(lang, 'toolSticky')}
          title={t(lang, 'toolSticky')}
          onClick={(e) => toolClick('sticky', 'pop-sticky', e.currentTarget)}
        >
          <StickyNote size={18} aria-hidden="true" />
        </button>
        <div id="pop-sticky" popover="auto" className="gn-popover">
          <div style={{ display: 'flex', gap: 8 }}>
            {(
              [
                ['yellow', '#FEF08A'],
                ['pink', '#FBCFE8'],
                ['blue', '#BAE6FD'],
                ['green', '#BBF7D0'],
                ['purple', '#DDD6FE'],
              ] as const
            ).map(([name, hex]) => (
              <button
                key={name}
                type="button"
                className="swatch-dot-btn"
                aria-pressed={props.stickyColor === name}
                onClick={() => {
                  props.onSelectStickyColor(name);
                  props.onSelectTool('sticky');
                  safeHidePopover('pop-sticky');
                }}
              >
                <span className="swatch-dot-inner" style={{ background: hex }} />
              </button>
            ))}
          </div>
        </div>

        {/* Laser */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'laser'}
          aria-label={t(lang, 'toolLaser')}
          title={t(lang, 'toolLaser')}
          onClick={() => props.onSelectTool('laser')}
        >
          <Pointer size={18} aria-hidden="true" />
        </button>

        {/* Hand / Read */}
        <button
          type="button"
          className="tool-btn"
          aria-pressed={activeTool === 'hand'}
          aria-label={t(lang, 'toolHand')}
          title={t(lang, 'toolHand')}
          onClick={() => props.onSelectTool('hand')}
        >
          <Hand size={18} aria-hidden="true" />
        </button>
      </div>

      <span role="separator" aria-orientation="vertical" className="gn-toolbar-sep" />

      {/* 3 Quick Color Dots & 3 Quick Widths */}
      <div role="group" aria-label="Colores y grosores rápidos" className="gn-toolbar-group">
        {props.quickColors.map((col, idx) => (
          <button
            key={idx}
            type="button"
            className="swatch-dot-btn"
            aria-label={`Color ${idx + 1}`}
            aria-pressed={activeColorIdx === idx}
            onClick={(e) => {
              if (activeColorIdx === idx) {
                safeTogglePopover(`pop-qcolor-${idx}`, e.currentTarget);
              } else {
                props.onSelectColor(col);
              }
            }}
          >
            <span className="swatch-dot-inner" style={{ background: col }} />
          </button>
        ))}

        {[0, 1, 2].map((idx) => (
          <div key={`pop-qcolor-${idx}`} id={`pop-qcolor-${idx}`} popover="auto" className="gn-popover" style={{ minWidth: 210 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
              {EXTENDED_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="swatch-dot-btn"
                  onClick={() => {
                    props.onUpdateQuickColor(idx as 0 | 1 | 2, c);
                    props.onSelectColor(c);
                    safeHidePopover(`pop-qcolor-${idx}`);
                  }}
                >
                  <span className="swatch-dot-inner" style={{ background: c }} />
                </button>
              ))}
            </div>
            <label className="field-label" style={{ marginTop: 10 }}>
              <span style={{ fontSize: 11.5 }}>Custom</span>
              <input
                type="color"
                value={props.quickColors[idx]}
                onChange={(e) => {
                  props.onUpdateQuickColor(idx as 0 | 1 | 2, e.target.value);
                  props.onSelectColor(e.target.value);
                }}
                style={{ width: '100%', height: 32, border: 'none', background: 'none' }}
              />
            </label>
          </div>
        ))}

        <span role="separator" aria-orientation="vertical" className="gn-toolbar-sep" />

        {props.quickWidths.map((w, idx) => (
          <button
            key={idx}
            type="button"
            className="width-dot-btn"
            aria-label={`Grosor ${w}px`}
            aria-pressed={Math.abs(props.activeWidth - w) < 0.2}
            onClick={(e) => {
              if (Math.abs(props.activeWidth - w) < 0.2) {
                safeTogglePopover(`pop-qwidth-${idx}`, e.currentTarget);
              } else {
                props.onSelectWidth(w);
              }
            }}
          >
            <span
              style={{
                width: Math.min(18, Math.max(4, w * 2.1)),
                height: Math.min(18, Math.max(4, w * 2.1)),
                borderRadius: '50%',
                background: 'currentColor',
                display: 'block',
              }}
            />
          </button>
        ))}

        {[0, 1, 2].map((idx) => (
          <div key={`pop-qwidth-${idx}`} id={`pop-qwidth-${idx}`} popover="auto" className="gn-popover" style={{ minWidth: 190 }}>
            <label className="field-label">
              <span>{props.quickWidths[idx].toFixed(1)} px</span>
              <input
                type="range"
                min="1"
                max="16"
                step="0.5"
                value={props.quickWidths[idx]}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  props.onUpdateQuickWidth(idx as 0 | 1 | 2, val);
                  props.onSelectWidth(val);
                }}
              />
            </label>
          </div>
        ))}
      </div>

      <span role="separator" aria-orientation="vertical" className="gn-toolbar-sep" />

      {/* Right actions: Palm Rejection pill, Audio, AI, Add Page, Export */}
      <div role="group" aria-label="Acciones" className="gn-toolbar-group" style={{ marginLeft: 'auto' }}>
        <button
          type="button"
          className="pencil-badge"
          aria-pressed={props.applePencilOnly}
          onClick={props.onTogglePalmRejection}
          title={t(lang, 'palmTooltip')}
        >
          <PenTool size={13} aria-hidden="true" />
          <span>{props.applePencilOnly ? 'Pencil' : 'Touch'}</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          aria-pressed={props.audioOpen}
          aria-label={t(lang, 'audioRecorder')}
          title={t(lang, 'audioRecorder')}
          onClick={props.onToggleAudio}
        >
          <Mic size={17} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="tool-btn"
          aria-pressed={props.aiOpen}
          aria-label={t(lang, 'goodnotesAI')}
          title={t(lang, 'goodnotesAI')}
          onClick={props.onToggleAI}
          style={props.aiOpen ? undefined : { color: '#7C3AED' }}
        >
          <Sparkles size={17} aria-hidden="true" />
          <span>{t(lang, 'goodnotesAI')}</span>
        </button>

        <button
          type="button"
          className="tool-btn"
          aria-label={t(lang, 'addPage')}
          title={t(lang, 'addPage')}
          onClick={props.onAddPage}
        >
          <Plus size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="tool-btn"
          aria-label={t(lang, 'shareExport')}
          title={t(lang, 'shareExport')}
          onClick={props.onExport}
        >
          <Download size={17} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
