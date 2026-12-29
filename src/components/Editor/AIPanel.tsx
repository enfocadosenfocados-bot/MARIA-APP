import { useState } from 'react';
import {
  Calculator,
  FileText,
  Layers,
  ScanText,
  Send,
  Settings,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AISettings, Flashcard, Language } from '../../types/models';
import { t } from '../../i18n/translations';
import { callAI, generateFlashcardsWithAI, hasActiveAIKey } from '../../services/aiClient';

interface Message {
  role: 'user' | 'assistant';
  text: string;
}

interface AIPanelProps {
  lang: Language;
  aiSettings: AISettings;
  onClose: () => void;
  onOpenSettings: () => void;
  onCaptureContext: () => Promise<{ text: string; imageDataUrl: string }>;
  onInsertTextToPage: (text: string) => void;
  onCreateDeckFromCards: (cards: Array<Pick<Flashcard, 'frontText' | 'backText'>>) => void;
}

export function AIPanel({
  lang,
  aiSettings,
  onClose,
  onOpenSettings,
  onCaptureContext,
  onInsertTextToPage,
  onCreateDeckFromCards,
}: AIPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);

  const keyReady = hasActiveAIKey(aiSettings);

  const runPrompt = async (userPrompt: string, asCards = false) => {
    if (!keyReady) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: t(lang, 'aiNoKeyHint') },
      ]);
      return;
    }
    setLoading(true);
    setMessages((m) => [...m, { role: 'user', text: userPrompt }]);
    try {
      const ctx = await onCaptureContext();
      if (asCards) {
        const cards = await generateFlashcardsWithAI(aiSettings, ctx.text, ctx.imageDataUrl);
        onCreateDeckFromCards(cards);
        setMessages((m) => [
          ...m,
          { role: 'assistant', text: `¡Listo! Se crearon ${cards.length} flashcards en Sets de Estudio.` },
        ]);
      } else {
        const reply = await callAI(aiSettings, {
          prompt: userPrompt,
          contextText: ctx.text,
          imageDataUrl: ctx.imageDataUrl,
        });
        setMessages((m) => [...m, { role: 'assistant', text: reply }]);
      }
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: `Error: ${err instanceof Error ? err.message : String(err)}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside className="side-drawer right" aria-label={t(lang, 'aiTitle')}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={18} style={{ color: '#7C3AED' }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>{t(lang, 'aiTitle')}</div>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
              {keyReady ? `${aiSettings.provider.toUpperCase()} · ${aiSettings.provider === 'gemini' ? aiSettings.geminiModel : aiSettings.openaiModel}` : 'BYOK Local'}
            </div>
          </div>
        </div>
        <button type="button" className="tab-close-btn" onClick={onClose} aria-label={t(lang, 'close')}>
          <X size={16} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {!keyReady && (
          <div style={{ padding: 12, borderRadius: 12, background: 'var(--accent-soft)', border: '1px solid var(--accent)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>{t(lang, 'aiNoKeyTitle')}</strong>
            <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
              {t(lang, 'aiNoKeyHint')}
            </p>
            <button type="button" className="btn-primary" style={{ alignSelf: 'flex-start', minHeight: 32, fontSize: 12 }} onClick={onOpenSettings}>
              <Settings size={14} /> {t(lang, 'aiOpenSettings')}
            </button>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <button type="button" className="btn-secondary" style={{ minHeight: 30, fontSize: 11.5, padding: '0 10px' }} disabled={loading} onClick={() => runPrompt('Resume de forma clara y estructurada todo el contenido de esta página (incluyendo escritura a mano).')}>
            <FileText size={13} /> {t(lang, 'aiQuickSummarize')}
          </button>
          <button type="button" className="btn-secondary" style={{ minHeight: 30, fontSize: 11.5, padding: '0 10px' }} disabled={loading} onClick={() => runPrompt('Transcribe exactamente todo el texto manuscrito e impreso visible en esta página.')}>
            <ScanText size={13} /> {t(lang, 'aiQuickOCR')}
          </button>
          <button type="button" className="btn-secondary" style={{ minHeight: 30, fontSize: 11.5, padding: '0 10px' }} disabled={loading} onClick={() => runPrompt('Identifica cualquier ecuación o problema matemático escrito en la página y resuélvelo paso a paso.')}>
            <Calculator size={13} /> {t(lang, 'aiQuickMath')}
          </button>
          <button type="button" className="btn-secondary" style={{ minHeight: 30, fontSize: 11.5, padding: '0 10px' }} disabled={loading} onClick={() => runPrompt('Reescribe y mejora la claridad, ortografía y estructura de los apuntes de esta página.')}>
            <Wand2 size={13} /> {t(lang, 'aiQuickImprove')}
          </button>
          <button type="button" className="btn-secondary" style={{ minHeight: 30, fontSize: 11.5, padding: '0 10px' }} disabled={loading} onClick={() => runPrompt('Generar flashcards', true)}>
            <Layers size={13} /> {t(lang, 'aiQuickCards')}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
          {messages.map((m, i) => (
            <div
              key={i}
              style={{
                padding: '9px 12px',
                borderRadius: 12,
                fontSize: 13,
                lineHeight: 1.45,
                whiteSpace: 'pre-wrap',
                alignSelf: m.role === 'user' ? 'flex-end' : 'stretch',
                background: m.role === 'user' ? 'var(--accent)' : 'var(--bg-surface)',
                color: m.role === 'user' ? 'var(--accent-contrast)' : 'var(--text-primary)',
                border: m.role === 'assistant' ? '1px solid var(--border-subtle)' : 'none',
              }}
            >
              {m.text}
              {m.role === 'assistant' && m.text.length > 0 && !m.text.startsWith('Error:') && (
                <div style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ minHeight: 26, fontSize: 11.5, padding: '0 8px', color: 'var(--accent)' }}
                    onClick={() => onInsertTextToPage(m.text)}
                  >
                    + Insertar en página
                  </button>
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontStyle: 'italic' }}>
              {t(lang, 'aiThinking')}
            </div>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const q = prompt.trim();
          if (!q || loading) return;
          setPrompt('');
          runPrompt(q);
        }}
        style={{ display: 'flex', gap: 6, padding: 10, borderTop: '1px solid var(--border-subtle)' }}
      >
        <input
          id="ai-prompt-input"
          name="aiPrompt"
          type="text"
          className="field-input"
          placeholder={t(lang, 'aiPromptPlaceholder')}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          style={{ flex: 1, fontSize: 13 }}
        />
        <button type="submit" className="btn-primary" disabled={loading} aria-label={t(lang, 'aiSend')} style={{ minHeight: 36, padding: '0 12px' }}>
          <Send size={15} />
        </button>
      </form>
    </aside>
  );
}
