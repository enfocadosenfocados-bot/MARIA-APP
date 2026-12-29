import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Layers, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { Flashcard, FlashcardDeck, Language } from '../../types/models';
import { t } from '../../i18n/translations';

interface StudySetsWorkspaceProps {
  deck: FlashcardDeck;
  lang: Language;
  onUpdateDeck: (next: FlashcardDeck) => void;
  onBack: () => void;
}

export function StudySetsWorkspace({ deck, lang, onUpdateDeck, onBack }: StudySetsWorkspaceProps) {
  const [mode, setMode] = useState<'manage' | 'study'>('study');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');

  const cards = deck.cards;
  const activeCard = cards[cardIdx];
  const mastered = cards.filter((c) => c.mastery >= 2).length;

  const rateCard = (score: number) => {
    if (!activeCard) return;
    const updatedCards = cards.map((c) =>
      c.id === activeCard.id ? { ...c, mastery: score, lastReviewedAt: Date.now() } : c
    );
    onUpdateDeck({ ...deck, cards: updatedCards, updatedAt: Date.now() });
    setFlipped(false);
    if (cardIdx + 1 < cards.length) {
      setTimeout(() => setCardIdx((i) => i + 1), 160);
    } else {
      setDone(true);
    }
  };

  const addCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontText.trim() || !backText.trim()) return;
    const card: Flashcard = {
      id: uuidv4(),
      frontText: frontText.trim(),
      backText: backText.trim(),
      mastery: 0,
      lastReviewedAt: null,
    };
    onUpdateDeck({ ...deck, cards: [...cards, card], updatedAt: Date.now() });
    setFrontText('');
    setBackText('');
  };

  return (
    <div className="editor-shell">
      <div className="gn-toolbar" style={{ justifyContent: 'space-between' }}>
        <div className="gn-toolbar-group">
          <button type="button" className="btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} />
            <span>{t(lang, 'ssBackToDecks')}</span>
          </button>
          <span className="gn-toolbar-sep" />
          <strong style={{ fontSize: 14 }}>{deck.title}</strong>
          <span className="badge-pill" style={{ marginLeft: 8 }}>
            {mastered}/{cards.length} {t(lang, 'ssMastered')}
          </span>
        </div>

        <div className="gn-toolbar-group">
          <button type="button" className="btn-secondary" aria-pressed={mode === 'study'} style={{ minHeight: 32, fontSize: 12, borderColor: mode === 'study' ? 'var(--accent)' : undefined }} onClick={() => { setMode('study'); setDone(false); setCardIdx(0); setFlipped(false); }}>
            <Layers size={14} /> {t(lang, 'ssStudyNow')}
          </button>
          <button type="button" className="btn-secondary" aria-pressed={mode === 'manage'} style={{ minHeight: 32, fontSize: 12, borderColor: mode === 'manage' ? 'var(--accent)' : undefined }} onClick={() => setMode('manage')}>
            <Plus size={14} /> {t(lang, 'ssAddCard')}
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
        {mode === 'study' ? (
          cards.length === 0 ? (
            <div style={{ textAlign: 'center', marginTop: 60 }}>
              <p>Este mazo aún no tiene tarjetas.</p>
              <button type="button" className="btn-primary" onClick={() => setMode('manage')}>
                <Plus size={15} /> {t(lang, 'ssAddCard')}
              </button>
            </div>
          ) : done ? (
            <div style={{ textAlign: 'center', marginTop: 60, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <CheckCircle2 size={56} style={{ color: 'var(--success)' }} />
              <h2 style={{ margin: 0 }}>{t(lang, 'ssCompleted')}</h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                Dominadas: {mastered} de {cards.length}
              </p>
              <button type="button" className="btn-primary" onClick={() => { setCardIdx(0); setFlipped(false); setDone(false); }}>
                <RotateCcw size={15} /> {t(lang, 'ssRestart')}
              </button>
            </div>
          ) : (
            <>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Tarjeta <strong>{cardIdx + 1}</strong> / {cards.length}
              </div>

              <div className="flashcard-stage">
                <div
                  className={`flashcard-inner${flipped ? ' flipped' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label="Voltear tarjeta"
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setFlipped((f) => !f);
                    }
                  }}
                >
                  <div className="flashcard-face">
                    <span className="badge-pill">{t(lang, 'ssFront')}</span>
                    <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.35 }}>
                      {activeCard?.frontText}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 12 }}>
                      {t(lang, 'ssFlipHint')}
                    </div>
                  </div>
                  <div className="flashcard-face back">
                    <span className="badge-pill">{t(lang, 'ssBack')}</span>
                    <div style={{ fontSize: 19, fontWeight: 500, lineHeight: 1.45 }}>
                      {activeCard?.backText}
                    </div>
                  </div>
                </div>
              </div>

              {flipped && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button type="button" className="btn-secondary" style={{ borderColor: '#EF4444', color: '#EF4444' }} onClick={() => rateCard(0)}>
                    {t(lang, 'ssAgain')}
                  </button>
                  <button type="button" className="btn-secondary" style={{ borderColor: '#F59E0B', color: '#D97706' }} onClick={() => rateCard(1)}>
                    {t(lang, 'ssHard')}
                  </button>
                  <button type="button" className="btn-secondary" style={{ borderColor: '#007AFF', color: '#007AFF' }} onClick={() => rateCard(2)}>
                    {t(lang, 'ssGood')}
                  </button>
                  <button type="button" className="btn-primary" style={{ background: '#16A34A' }} onClick={() => rateCard(3)}>
                    {t(lang, 'ssEasy')}
                  </button>
                </div>
              )}
            </>
          )
        ) : (
          <div style={{ width: 'min(100%, 680px)', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form
              onSubmit={addCard}
              style={{
                background: 'var(--bg-surface)',
                borderRadius: 14,
                padding: 16,
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <label className="field-label">
                <span>{t(lang, 'ssFront')}</span>
                <input className="field-input" value={frontText} onChange={(e) => setFrontText(e.target.value)} placeholder="Pregunta..." />
              </label>
              <label className="field-label">
                <span>{t(lang, 'ssBack')}</span>
                <textarea className="field-textarea" value={backText} onChange={(e) => setBackText(e.target.value)} placeholder="Respuesta..." />
              </label>
              <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-end' }}>
                <Plus size={15} /> {t(lang, 'ssAddCard')}
              </button>
            </form>

            {cards.map((c, idx) => (
              <div
                key={c.id}
                style={{
                  background: 'var(--bg-surface)',
                  borderRadius: 12,
                  padding: '12px 16px',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  gap: 12,
                  alignItems: 'flex-start',
                }}
              >
                <strong style={{ color: 'var(--accent)', minWidth: 22 }}>{idx + 1}.</strong>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{c.frontText}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>{c.backText}</div>
                </div>
                <button
                  type="button"
                  className="tab-close-btn"
                  onClick={() => onUpdateDeck({ ...deck, cards: cards.filter((x) => x.id !== c.id), updatedAt: Date.now() })}
                  aria-label={t(lang, 'delete')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
