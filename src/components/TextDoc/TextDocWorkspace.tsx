import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Code,
  Download,
  Heading1,
  Heading2,
  List,
  MessageSquareQuote,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { AISettings, DocumentItem, Language, TextDocBlock, TextDocBlockType } from '../../types/models';
import { t } from '../../i18n/translations';
import { callAI, hasActiveAIKey } from '../../services/aiClient';
import { exportDocumentToPdf, triggerBlobDownload } from '../../engine/pdfService';

interface TextDocWorkspaceProps {
  doc: DocumentItem;
  lang: Language;
  aiSettings: AISettings;
  onUpdateDoc: (next: DocumentItem) => void;
  onOpenSettings: () => void;
  onNotify: (msg: string) => void;
}

export function TextDocWorkspace({
  doc,
  lang,
  aiSettings,
  onUpdateDoc,
  onOpenSettings,
  onNotify,
}: TextDocWorkspaceProps) {
  const blocks = doc.textBlocks ?? [];
  const [aiBusy, setAiBusy] = useState(false);

  const updateBlocks = (nextBlocks: TextDocBlock[]) => {
    onUpdateDoc({ ...doc, textBlocks: nextBlocks, updatedAt: Date.now() });
  };

  const addBlock = (type: TextDocBlockType) => {
    updateBlocks([...blocks, { id: uuidv4(), type, content: '', checked: type === 'todo' ? false : undefined }]);
  };

  const moveBlock = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [b] = copy.splice(idx, 1);
    copy.splice(target, 0, b);
    updateBlocks(copy);
  };

  const words = blocks
    .map((b) => b.content)
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const runAIAssist = async (instruction: string) => {
    if (!hasActiveAIKey(aiSettings)) {
      onNotify(t(lang, 'aiNoKeyTitle'));
      onOpenSettings();
      return;
    }
    setAiBusy(true);
    try {
      const text = blocks.map((b) => b.content).join('\n');
      const reply = await callAI(aiSettings, { prompt: instruction, contextText: text });
      updateBlocks([...blocks, { id: uuidv4(), type: 'callout', content: reply }]);
      onNotify('Bloque generado con IA');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error AI');
    } finally {
      setAiBusy(false);
    }
  };

  const exportMarkdown = () => {
    const md = blocks
      .map((b) => {
        if (b.type === 'h1') return `# ${b.content}`;
        if (b.type === 'h2') return `## ${b.content}`;
        if (b.type === 'h3') return `### ${b.content}`;
        if (b.type === 'bullet') return `- ${b.content}`;
        if (b.type === 'numbered') return `1. ${b.content}`;
        if (b.type === 'todo') return `- [${b.checked ? 'x' : ' '}] ${b.content}`;
        if (b.type === 'callout') return `> ${b.content}`;
        if (b.type === 'code') return `\`\`\`\n${b.content}\n\`\`\``;
        if (b.type === 'divider') return '---';
        return b.content;
      })
      .join('\n\n');
    triggerBlobDownload(new Blob([md], { type: 'text/markdown' }), `${doc.title}.md`);
    onNotify('Markdown descargado');
  };

  const exportPdf = async () => {
    const bytes = await exportDocumentToPdf(doc, []);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    triggerBlobDownload(new Blob([copy], { type: 'application/pdf' }), `${doc.title}.pdf`);
    onNotify('PDF descargado');
  };

  return (
    <div className="editor-shell">
      <div className="gn-toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="gn-toolbar-group">
          <button type="button" className="tool-btn" onClick={() => addBlock('h1')} title="Título 1"><Heading1 size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('h2')} title="Título 2"><Heading2 size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('p')} title="Párrafo"><Type size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('bullet')} title="Lista"><List size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('todo')} title="Tarea"><CheckSquare size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('callout')} title="Nota destacada"><MessageSquareQuote size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('code')} title="Código"><Code size={17} /></button>
          <button type="button" className="tool-btn" onClick={() => addBlock('divider')} title="Separador"><Minus size={17} /></button>
        </div>

        <div className="gn-toolbar-group">
          <span style={{ fontSize: 12, color: 'var(--text-tertiary)', marginRight: 6 }}>
            {words} {t(lang, 'tdWords')}
          </span>
          <button type="button" className="btn-secondary" style={{ minHeight: 32, fontSize: 12, color: '#7C3AED' }} disabled={aiBusy} onClick={() => runAIAssist('Resume el documento en 4 viñetas claras y accionables.')}>
            <Sparkles size={14} /> {aiBusy ? '...' : 'IA'}
          </button>
          <button type="button" className="btn-secondary" style={{ minHeight: 32, fontSize: 12 }} onClick={exportMarkdown}>
            <Download size={14} /> .md
          </button>
          <button type="button" className="btn-primary" style={{ minHeight: 32, fontSize: 12 }} onClick={exportPdf}>
            <Download size={14} /> PDF
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '32px 20px 100px' }}>
        <div
          style={{
            maxWidth: 760,
            margin: '0 auto',
            background: 'var(--bg-surface)',
            borderRadius: 18,
            padding: '36px 40px',
            boxShadow: 'var(--shadow-card)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <input
            type="text"
            value={doc.title}
            onChange={(e) => onUpdateDoc({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            style={{
              fontSize: 30,
              fontWeight: 800,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              padding: '0 0 12px',
              borderBottom: '1px solid var(--border-subtle)',
            }}
          />

          {blocks.map((b, idx) => (
            <div key={b.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              {b.type === 'todo' && (
                <input
                  type="checkbox"
                  checked={Boolean(b.checked)}
                  onChange={(e) =>
                    updateBlocks(blocks.map((x) => (x.id === b.id ? { ...x, checked: e.target.checked } : x)))
                  }
                  style={{ width: 18, height: 18, marginTop: 8, flexShrink: 0 }}
                />
              )}
              {b.type === 'bullet' && <span style={{ fontSize: 20, lineHeight: 1.4, color: 'var(--accent)' }}>•</span>}
              {b.type === 'divider' ? (
                <hr style={{ flex: 1, border: 'none', borderTop: '1px solid var(--border-strong)', margin: '12px 0' }} />
              ) : (
                <textarea
                  rows={b.type === 'code' ? 3 : Math.max(1, Math.ceil((b.content.length || 1) / 72))}
                  value={b.content}
                  placeholder={b.type.startsWith('h') ? 'Título...' : 'Escribe aquí...'}
                  onChange={(e) =>
                    updateBlocks(blocks.map((x) => (x.id === b.id ? { ...x, content: e.target.value } : x)))
                  }
                  style={{
                    flex: 1,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    lineHeight: 1.5,
                    fontFamily: b.type === 'code' ? 'var(--font-mono)' : 'inherit',
                    fontSize: b.type === 'h1' ? 24 : b.type === 'h2' ? 19 : b.type === 'h3' ? 16 : b.type === 'code' ? 13 : 15,
                    fontWeight: b.type.startsWith('h') ? 700 : 400,
                    textDecoration: b.type === 'todo' && b.checked ? 'line-through' : 'none',
                    opacity: b.type === 'todo' && b.checked ? 0.6 : 1,
                    background:
                      b.type === 'callout'
                        ? 'var(--accent-soft)'
                        : b.type === 'code'
                          ? 'var(--bg-muted)'
                          : 'transparent',
                    padding: b.type === 'callout' || b.type === 'code' ? '10px 14px' : '4px 0',
                    borderRadius: b.type === 'callout' || b.type === 'code' ? 10 : 0,
                    borderLeft: b.type === 'callout' ? '3px solid var(--accent)' : undefined,
                  }}
                />
              )}
              <div style={{ display: 'flex', gap: 2, opacity: 0.65 }}>
                <button type="button" className="tab-close-btn" onClick={() => moveBlock(idx, -1)} aria-label="Subir"><ArrowUp size={13} /></button>
                <button type="button" className="tab-close-btn" onClick={() => moveBlock(idx, 1)} aria-label="Bajar"><ArrowDown size={13} /></button>
                <button type="button" className="tab-close-btn" onClick={() => updateBlocks(blocks.filter((x) => x.id !== b.id))} aria-label={t(lang, 'delete')}><Trash2 size={13} /></button>
              </div>
            </div>
          ))}

          <button type="button" className="btn-secondary" style={{ alignSelf: 'flex-start', marginTop: 10 }} onClick={() => addBlock('p')}>
            <Plus size={15} /> {t(lang, 'tdAddBlock')}
          </button>
        </div>
      </div>
    </div>
  );
}
