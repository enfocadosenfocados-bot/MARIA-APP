import { useEffect, useRef, useState } from 'react';
import { Download, FileImage, FileText, HardDrive, X } from 'lucide-react';
import type { Language } from '../../types/models';
import { t } from '../../i18n/translations';
import { attachDialogLightDismiss } from '../../utils/dialogHelpers';

interface ExportDialogProps {
  open: boolean;
  lang: Language;
  docTitle: string;
  onClose: () => void;
  onExportPdf: () => Promise<void>;
  onExportPng: () => Promise<void>;
  onExportBackup: () => Promise<void>;
}

export function ExportDialog({
  open,
  lang,
  docTitle,
  onClose,
  onExportPdf,
  onExportPng,
  onExportBackup,
}: ExportDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => attachDialogLightDismiss(ref.current), []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="export-dialog-title"
      {...({ closedby: 'any' } as Record<string, string>)}
      onClose={onClose}
      style={{ maxWidth: 440 }}
    >
      <div className="dialog-header">
        <h1 id="export-dialog-title">{t(lang, 'exportDialogTitle')}</h1>
        <button type="button" className="tool-btn" onClick={onClose} aria-label={t(lang, 'close')}>
          <X size={18} />
        </button>
      </div>
      <div className="dialog-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p style={{ margin: '0 0 6px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          <strong>{docTitle}</strong>
        </p>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => run(onExportPdf)} style={{ justifyContent: 'flex-start', padding: '12px 16px' }}>
          <FileText size={18} />
          <span>{busy ? t(lang, 'exporting') : t(lang, 'exportPdfBtn')}</span>
          <Download size={16} style={{ marginLeft: 'auto' }} />
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => run(onExportPng)} style={{ justifyContent: 'flex-start', padding: '12px 16px' }}>
          <FileImage size={18} />
          <span>{t(lang, 'exportPngBtn')}</span>
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => run(onExportBackup)} style={{ justifyContent: 'flex-start', padding: '12px 16px' }}>
          <HardDrive size={18} />
          <span>{t(lang, 'exportJsonBtn')}</span>
        </button>
      </div>
    </dialog>
  );
}
