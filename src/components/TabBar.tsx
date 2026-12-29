import {
  BookOpen,
  CalendarDays,
  FileText,
  FileType,
  Home,
  LayoutGrid,
  Plus,
  X,
} from 'lucide-react';
import type { DocumentItem, Language } from '../types/models';
import { t } from '../i18n/translations';

interface TabBarProps {
  lang: Language;
  openDocs: DocumentItem[];
  activeDocId: string | null;
  onGoHome: () => void;
  onSelectDoc: (id: string) => void;
  onCloseDoc: (id: string) => void;
  onNewClick: () => void;
}

function docIcon(type: DocumentItem['type']) {
  switch (type) {
    case 'planner':
      return <CalendarDays size={14} aria-hidden="true" />;
    case 'pdf':
      return <FileText size={14} aria-hidden="true" />;
    case 'whiteboard':
      return <LayoutGrid size={14} aria-hidden="true" />;
    case 'textdoc':
      return <FileType size={14} aria-hidden="true" />;
    default:
      return <BookOpen size={14} aria-hidden="true" />;
  }
}

export function TabBar({
  lang,
  openDocs,
  activeDocId,
  onGoHome,
  onSelectDoc,
  onCloseDoc,
  onNewClick,
}: TabBarProps) {
  return (
    <nav className="tab-bar" aria-label="Documentos abiertos">
      <button
        type="button"
        className="tab-home-btn"
        aria-pressed={activeDocId === null}
        onClick={onGoHome}
      >
        <Home size={15} aria-hidden="true" />
        <span>{t(lang, 'documents')}</span>
      </button>

      {openDocs.map((doc) => {
        const isActive = doc.id === activeDocId;
        return (
          <div key={doc.id} className={`tab-pill${isActive ? ' active' : ''}`}>
            <button
              type="button"
              className="tab-pill-main"
              onClick={() => onSelectDoc(doc.id)}
              title={doc.title}
            >
              {docIcon(doc.type)}
              <span className="tab-pill-title">{doc.title}</span>
            </button>
            <button
              type="button"
              className="tab-close-btn"
              aria-label={`${t(lang, 'close')} ${doc.title}`}
              onClick={() => onCloseDoc(doc.id)}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
        );
      })}

      <button
        type="button"
        className="tab-add-btn"
        onClick={onNewClick}
        aria-label={t(lang, 'newBtn')}
        title={t(lang, 'newBtn')}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}
