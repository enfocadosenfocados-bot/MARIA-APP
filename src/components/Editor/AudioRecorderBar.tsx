import { useEffect, useRef, useState } from 'react';
import { Mic, Play, Sparkles, Square, Trash2, X } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import type { AISettings, AudioClip, Language } from '../../types/models';
import { t } from '../../i18n/translations';
import { db } from '../../db/database';
import { callAI, hasActiveAIKey } from '../../services/aiClient';

interface AudioRecorderBarProps {
  lang: Language;
  documentId: string;
  activePageId: string;
  pageNumber: number;
  clips: AudioClip[];
  aiSettings: AISettings;
  onClipsChanged: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function getSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
  for (const m of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      // ignore
    }
  }
  return '';
}

export function AudioRecorderBar({
  lang,
  documentId,
  activePageId,
  pageNumber,
  clips,
  aiSettings,
  onClipsChanged,
  onClose,
  onNotify,
}: AudioRecorderBarProps) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (playingUrl) URL.revokeObjectURL(playingUrl);
    };
  }, [playingUrl]);

  const startRec = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        onNotify('Grabación de audio no disponible en este navegador.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedAudioMime();
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const finalMime = rec.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const arrayBuf = await blob.arrayBuffer();
        const blobId = uuidv4();
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        await db.blobs.put({ id: blobId, mimeType: finalMime, data: arrayBuf });
        await db.audioClips.put({
          id: uuidv4(),
          documentId,
          pageId: activePageId,
          title: `Audio pág. ${pageNumber} (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`,
          blobId,
          mimeType: finalMime,
          durationSec,
          createdAt: Date.now(),
        });
        onClipsChanged();
        onNotify('Audio guardado en esta página.');
      };
      startTimeRef.current = Date.now();
      setElapsed(0);
      timerRef.current = window.setInterval(() => {
        setElapsed(Math.round((Date.now() - startTimeRef.current) / 1000));
      }, 500);
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      onNotify('Permiso de micrófono denegado en Safari.');
    }
  };

  const stopRec = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    recorderRef.current?.stop();
    setRecording(false);
  };

  const playClip = async (clip: AudioClip) => {
    const rec = await db.blobs.get(clip.blobId);
    if (!rec) return;
    if (playingUrl) URL.revokeObjectURL(playingUrl);
    const url = URL.createObjectURL(new Blob([rec.data], { type: rec.mimeType }));
    setPlayingUrl(url);
  };

  const deleteClip = async (clip: AudioClip) => {
    await db.blobs.delete(clip.blobId);
    await db.audioClips.delete(clip.id);
    onClipsChanged();
  };

  const transcribeClip = async (clip: AudioClip) => {
    if (!hasActiveAIKey(aiSettings) || aiSettings.provider !== 'gemini') {
      onNotify('Configura una API Key de Google Gemini en Ajustes → IA para transcribir audio.');
      return;
    }
    setTranscribingId(clip.id);
    try {
      const rec = await db.blobs.get(clip.blobId);
      if (!rec) return;
      const bytes = new Uint8Array(rec.data);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const b64 = btoa(bin);
      const result = await callAI(aiSettings, {
        audioBase64: b64,
        audioMimeType: clip.mimeType,
        prompt: 'Transcribe este audio fielmente y debajo añade 3 viñetas con las ideas clave.',
      });
      await db.audioClips.update(clip.id, { transcript: result });
      onClipsChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error al transcribir');
    } finally {
      setTranscribingId(null);
    }
  };

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '10px 14px',
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-subtle)',
        zIndex: 18,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {recording ? (
          <button type="button" className="btn-danger" onClick={stopRec} style={{ minHeight: 34 }}>
            <Square size={14} fill="currentColor" />
            <span>{t(lang, 'audioStop')} ({fmt(elapsed)})</span>
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={startRec} style={{ minHeight: 34 }}>
            <Mic size={15} />
            <span>{t(lang, 'audioStart')}</span>
          </button>
        )}
        {recording && <span className="rec-dot" aria-label="Grabando" />}

        {playingUrl && (
          <audio controls autoPlay src={playingUrl} style={{ height: 32, maxWidth: 280 }} />
        )}

        <button type="button" className="tab-close-btn" onClick={onClose} style={{ marginLeft: 'auto' }} aria-label={t(lang, 'close')}>
          <X size={16} />
        </button>
      </div>

      {clips.length === 0 ? (
        <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>{t(lang, 'audioEmpty')}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
          {clips.map((c) => (
            <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '6px 10px', borderRadius: 10, background: 'var(--bg-app)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                <button type="button" className="tool-btn" style={{ minInlineSize: 28, minBlockSize: 28 }} onClick={() => playClip(c)} aria-label="Play">
                  <Play size={13} />
                </button>
                <strong style={{ flex: 1 }}>{c.title} · {fmt(c.durationSec)}</strong>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ minHeight: 26, fontSize: 11, padding: '0 8px' }}
                  disabled={transcribingId === c.id}
                  onClick={() => transcribeClip(c)}
                >
                  <Sparkles size={12} /> {transcribingId === c.id ? '...' : t(lang, 'audioTranscribe')}
                </button>
                <button type="button" className="tab-close-btn" onClick={() => deleteClip(c)} aria-label={t(lang, 'delete')}>
                  <Trash2 size={13} />
                </button>
              </div>
              {c.transcript && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', paddingLeft: 36 }}>
                  {c.transcript}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
