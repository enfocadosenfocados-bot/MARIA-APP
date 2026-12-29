import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Copy,
  ListTree,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import type { Language, OutlineItem, PageData, PaperTemplateId } from '../../types/models';
import { t, type TranslationKey } from '../../i18n/translations';
import { PAPER_TEMPLATE_LIST, getPaperBackgroundHex } from '../../templates/paperTemplates';

interface PageSidebarProps {
  lang: Language;
  pages: PageData[];
  activePageId: string;
  outlines: OutlineItem[];
  onClose: () => void;
  onSelectPage: (pageId: string) => void;
  onAddPage: (templateId: PaperTemplateId) => void;
  onDuplicatePage: (pageId: string) => void;
  onRotatePage: (pageId: string) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage: (pageId: string, dir: -1 | 1) => void;
  onAddOutline: (title: string, pageId: string, parentId: string | null) => void;
  onToggleOutlineCollapse: (id: string) => void;
  onDeleteOutline: (id: string) => void;
}

export function PageSidebar({
  lang,
  pages,
  activePageId,
  outlines,
  onClose,
  onSelectPage,
  onAddPage,
  onDuplicatePage,
  onRotatePage,
  onDeletePage,
  onMovePage,
  onAddOutline,
  onToggleOutlineCollapse,
  onDeleteOutline,
}: PageSidebarProps) {
  const [tab, setTab] = useState<'thumbs' | 'bookmarks' | 'outlines'>('thumbs');
  const [newTpl, setNewTpl] = useState<PaperTemplateId>('lined-medium');
  const [outlineTitle, setOutlineTitle] = useState('');

  const bookmarkedPages = pages.filter((p) => p.bookmarked);

  const renderOutlineBranch = (parentId: string | null, depth = 0) => {
    const items = outlines.filter((o) => o.parentId === parentId);
    return items.map((item) => {
      const hasChildren = outlines.some((c) => c.parentId === item.id);
      const pageIdx = pages.findIndex((p) => p.id === item.pageId);
      return (
        <div key={item.id} style={{ paddingLeft: depth * 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 0' }}>
            {hasChildren ? (
              <button
                type="button"
                className="tab-close-btn"
                onClick={() => onToggleOutlineCollapse(item.id)}
                aria-label="Toggle"
              >
                {item.collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
              </button>
            ) : (
              <span style={{ width: 22 }} />
            )}
            <button
              type="button"
              className="btn-ghost"
              style={{ flex: 1, justifyContent: 'flex-start', padding: '0 6px', fontSize: 13, color: 'var(--text-primary)' }}
              onClick={() => onSelectPage(item.pageId)}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title}</span>
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-tertiary)' }}>
                {pageIdx >= 0 ? pageIdx + 1 : '?'}
              </span>
            </button>
            <button type="button" className="tab-close-btn" onClick={() => onDeleteOutline(item.id)} aria-label={t(lang, 'delete')}>
              <Trash2 size={12} />
            </button>
          </div>
          {!item.collapsed && renderOutlineBranch(item.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <aside className="side-drawer" aria-label={t(lang, 'sidebarPages')}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className="btn-ghost" style={{ padding: '0 8px', minHeight: 30, fontSize: 12, background: tab === 'thumbs' ? 'var(--accent-soft)' : undefined, color: tab === 'thumbs' ? 'var(--accent)' : undefined }} onClick={() => setTab('thumbs')}>
            {t(lang, 'tabThumbnails')}
          </button>
          <button type="button" className="btn-ghost" style={{ padding: '0 8px', minHeight: 30, fontSize: 12, background: tab === 'bookmarks' ? 'var(--accent-soft)' : undefined, color: tab === 'bookmarks' ? 'var(--accent)' : undefined }} onClick={() => setTab('bookmarks')}>
            <Bookmark size={13} />
          </button>
          <button type="button" className="btn-ghost" style={{ padding: '0 8px', minHeight: 30, fontSize: 12, background: tab === 'outlines' ? 'var(--accent-soft)' : undefined, color: tab === 'outlines' ? 'var(--accent)' : undefined }} onClick={() => setTab('outlines')}>
            <ListTree size={13} />
          </button>
        </div>
        <button type="button" className="tab-close-btn" onClick={onClose} aria-label={t(lang, 'close')}>
          <X size={16} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {tab === 'thumbs' && (
          <>
            <div style={{ display: 'flex', gap: 6 }}>
              <select
                className="field-select"
                value={newTpl}
                onChange={(e) => setNewTpl(e.target.value as PaperTemplateId)}
                style={{ flex: 1, fontSize: 12, padding: '6px 8px' }}
              >
                {PAPER_TEMPLATE_LIST.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {t(lang, `tpl_${tp.id}` as TranslationKey)}
                  </option>
                ))}
              </select>
              <button type="button" className="btn-primary" style={{ minHeight: 32, padding: '0 10px' }} onClick={() => onAddPage(newTpl)} aria-label={t(lang, 'addPage')}>
                <Plus size={15} />
              </button>
            </div>

            {pages.map((p, idx) => {
              const isActive = p.id === activePageId;
              const bg = getPaperBackgroundHex(p.paperColor, p.templateId);
              return (
                <div
                  key={p.id}
                  style={{
                    borderRadius: 10,
                    padding: 8,
                    border: isActive ? '2px solid var(--accent)' : '1px solid var(--border-subtle)',
                    background: isActive ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPage(p.id)}
                    style={{
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      background: bg,
                      height: 112,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      color: p.paperColor === 'dark' || p.templateId === 'dark-grid' ? '#E2E8F0' : '#334155',
                      position: 'relative',
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.75 }}>
                      {p.pdfPageIndex !== undefined ? `PDF #${p.pdfPageIndex + 1}` : t(lang, `tpl_${p.templateId}` as TranslationKey)}
                    </span>
                    <span style={{ fontSize: 10.5, opacity: 0.6 }}>
                      {p.strokes.length} trazos · {p.textBoxes.length + p.stickyNotes.length} notas
                    </span>
                    {p.bookmarked && (
                      <Bookmark size={14} fill="#E11D48" color="#E11D48" style={{ position: 'absolute', top: 6, right: 6 }} />
                    )}
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                    <strong>{idx + 1}</strong>
                    <div style={{ display: 'flex', gap: 2 }}>
                      <button type="button" className="tab-close-btn" disabled={idx === 0} onClick={() => onMovePage(p.id, -1)} title={t(lang, 'moveUp')}>
                        <ArrowUp size={13} />
                      </button>
                      <button type="button" className="tab-close-btn" disabled={idx === pages.length - 1} onClick={() => onMovePage(p.id, 1)} title={t(lang, 'moveDown')}>
                        <ArrowDown size={13} />
                      </button>
                      <button type="button" className="tab-close-btn" onClick={() => onRotatePage(p.id)} title={t(lang, 'rotatePage')}>
                        <RotateCw size={13} />
                      </button>
                      <button type="button" className="tab-close-btn" onClick={() => onDuplicatePage(p.id)} title={t(lang, 'duplicatePage')}>
                        <Copy size={13} />
                      </button>
                      {pages.length > 1 && (
                        <button type="button" className="tab-close-btn" onClick={() => onDeletePage(p.id)} title={t(lang, 'deletePage')}>
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {tab === 'bookmarks' && (
          bookmarkedPages.length === 0 ? (
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Sin marcadores aún.</p>
          ) : (
            bookmarkedPages.map((p) => {
              const num = pages.findIndex((x) => x.id === p.id) + 1;
              return (
                <button key={p.id} type="button" className="sidebar-nav-btn" onClick={() => onSelectPage(p.id)}>
                  <Bookmark size={15} fill="#E11D48" color="#E11D48" />
                  <span>Página {num}</span>
                </button>
              );
            })
          )
        )}

        {tab === 'outlines' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!outlineTitle.trim()) return;
                onAddOutline(outlineTitle.trim(), activePageId, null);
                setOutlineTitle('');
              }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                type="text"
                className="field-input"
                placeholder={t(lang, 'addOutline')}
                value={outlineTitle}
                onChange={(e) => setOutlineTitle(e.target.value)}
                style={{ flex: 1, padding: '6px 10px', fontSize: 12.5 }}
              />
              <button type="submit" className="btn-primary" style={{ minHeight: 32, padding: '0 10px' }}>
                <Plus size={14} />
              </button>
            </form>
            {outlines.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>Añade secciones para navegar rápido.</p>
            ) : (
              renderOutlineBranch(null)
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
