import type { AISettings, Flashcard } from '../types/models';
import { DEFAULT_GEMINI_MODEL, saveAISettings } from '../db/database';

export interface AIRequestPayload {
  prompt: string;
  imageDataUrl?: string; // PNG snapshot of page or lasso selection
  audioBase64?: string;
  audioMimeType?: string;
  contextText?: string;
  systemHint?: string;
}

export const AI_SETTINGS_UPDATED_EVENT = 'maria:ai-settings-updated';

export function hasActiveAIKey(settings: AISettings): boolean {
  if (settings.provider === 'gemini') return settings.geminiApiKey.trim().length > 5;
  return settings.openaiApiKey.trim().length > 5;
}

export function sanitizeMimeType(mime: string): string {
  const clean = (mime || '').split(';')[0].trim().toLowerCase();
  if (!clean) return 'audio/mp4';
  return clean;
}

export function extractApiErrorMessage(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Error desconocido del proveedor de IA.';
  try {
    const parsed = JSON.parse(trimmed) as { error?: { message?: string } | string; message?: string };
    if (typeof parsed.error === 'object' && parsed.error?.message) {
      return parsed.error.message;
    }
    if (typeof parsed.error === 'string' && parsed.error) {
      return parsed.error;
    }
    if (parsed.message) {
      return parsed.message;
    }
  } catch {
    // Plain text response
  }
  return trimmed.slice(0, 260);
}

function stripDataUrlPrefix(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: sanitizeMimeType(match[1]), base64: match[2] };
  }
  return { mimeType: 'image/png', base64: dataUrl };
}

function rankGeminiModel(modelId: string): number {
  const m = modelId.toLowerCase();
  if (m === 'gemini-3.5-flash-lite') return 0;
  if (m.startsWith('gemini-3') && m.includes('flash-lite')) return 1;
  if (m.startsWith('gemini-3') && m.includes('flash')) return 2;
  if (m === 'gemini-flash-latest') return 3;
  if (m === 'gemini-flash-lite-latest') return 4;
  if (m.startsWith('gemini-3') && m.includes('pro')) return 5;
  if (m.includes('flash')) return 6;
  if (m.includes('pro')) return 7;
  return 10;
}

function isUsableGeminiTextModel(modelId: string): boolean {
  const m = modelId.toLowerCase();
  if (!m.startsWith('gemini-')) return false;
  if (
    m.includes('embedding') ||
    m.includes('aqa') ||
    m.includes('imagen') ||
    m.includes('veo') ||
    m.includes('tts') ||
    m.includes('whisper') ||
    m.includes('live') ||
    m.includes('robotics') ||
    m.includes('computer-use')
  ) {
    return false;
  }
  return true;
}

export async function listGeminiModels(apiKey: string): Promise<string[]> {
  const key = apiKey.trim();
  if (key.length <= 5) return [];
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gemini API ${res.status}: ${extractApiErrorMessage(errBody)}`);
  }
  const json = (await res.json()) as {
    models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
  };
  const ids = (json.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => (m.name ?? '').replace(/^models\//, '').trim())
    .filter((id) => id && isUsableGeminiTextModel(id));

  const unique = Array.from(new Set(ids));
  unique.sort((a, b) => rankGeminiModel(a) - rankGeminiModel(b) || a.localeCompare(b));
  return unique;
}

async function invokeGeminiGenerateContent(
  apiKey: string,
  model: string,
  systemText: string,
  parts: Array<Record<string, unknown>>
): Promise<Response> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  return fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemText }] },
      contents: [{ role: 'user', parts }],
    }),
  });
}

function notifySettingsMigrated(next: AISettings): void {
  saveAISettings(next);
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(AI_SETTINGS_UPDATED_EVENT, { detail: next }));
  }
}

export async function callAI(settings: AISettings, req: AIRequestPayload): Promise<string> {
  if (!hasActiveAIKey(settings)) {
    throw new Error('NO_API_KEY');
  }

  const systemText =
    req.systemHint ||
    'Eres MARIA AI, un asistente experto de estudio, toma de notas, OCR de escritura a mano, resolución de matemáticas y síntesis de PDFs. Responde de forma clara, estructurada y en el mismo idioma del usuario.';

  const combinedPrompt = [
    req.contextText ? `Texto extraído de la página/documento:\n${req.contextText}\n---` : '',
    req.prompt,
  ]
    .filter(Boolean)
    .join('\n');

  if (settings.provider === 'gemini') {
    const apiKey = settings.geminiApiKey.trim();
    const initialModel = settings.geminiModel?.trim() || DEFAULT_GEMINI_MODEL;

    const parts: Array<Record<string, unknown>> = [{ text: combinedPrompt }];
    if (req.imageDataUrl) {
      const { mimeType, base64 } = stripDataUrlPrefix(req.imageDataUrl);
      parts.push({ inline_data: { mime_type: mimeType, data: base64 } });
    }
    if (req.audioBase64 && req.audioMimeType) {
      parts.push({
        inline_data: {
          mime_type: sanitizeMimeType(req.audioMimeType),
          data: req.audioBase64,
        },
      });
    }

    let usedModel = initialModel;
    let res = await invokeGeminiGenerateContent(apiKey, usedModel, systemText, parts);

    // Auto-discovery fallback if a model returns 404 (deprecated / unavailable for new keys)
    if (res.status === 404) {
      let fallbackModel: string | null = null;
      try {
        const discovered = await listGeminiModels(apiKey);
        fallbackModel = discovered.find((id) => id !== usedModel) ?? null;
      } catch {
        // Fallback to well-known current defaults if list call fails
      }
      if (!fallbackModel) {
        const staticCandidates = [DEFAULT_GEMINI_MODEL, 'gemini-flash-latest'];
        fallbackModel = staticCandidates.find((id) => id !== usedModel) ?? null;
      }
      if (fallbackModel) {
        const retryRes = await invokeGeminiGenerateContent(apiKey, fallbackModel, systemText, parts);
        if (retryRes.ok) {
          usedModel = fallbackModel;
          res = retryRes;
          notifySettingsMigrated({ ...settings, geminiModel: fallbackModel });
        } else {
          res = retryRes;
          usedModel = fallbackModel;
        }
      }
    }

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini (${usedModel}) ${res.status}: ${extractApiErrorMessage(errBody)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    return text.trim() || '(Sin respuesta de Gemini)';
  }

  // OpenAI Chat Completions
  const content: Array<Record<string, unknown>> = [{ type: 'text', text: combinedPrompt }];
  if (req.imageDataUrl) {
    content.push({ type: 'image_url', image_url: { url: req.imageDataUrl } });
  }
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.openaiApiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemText },
        { role: 'user', content },
      ],
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OpenAI API ${res.status}: ${extractApiErrorMessage(errBody)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return json.choices?.[0]?.message?.content?.trim() || '(Sin respuesta de OpenAI)';
}

export async function generateFlashcardsWithAI(
  settings: AISettings,
  contextText: string,
  imageDataUrl?: string
): Promise<Array<Pick<Flashcard, 'frontText' | 'backText'>>> {
  const raw = await callAI(settings, {
    contextText,
    imageDataUrl,
    prompt:
      'Crea exactamente 5 tarjetas de estudio (flashcards) basadas en estas notas. Devuelve ÚNICAMENTE un JSON válido en forma de arreglo: [{"frontText": "...", "backText": "..."}] sin texto adicional ni markdown.',
  });
  const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const parsed = JSON.parse(cleaned) as Array<{ frontText?: string; backText?: string }>;
  if (!Array.isArray(parsed)) throw new Error('Formato inesperado de IA');
  return parsed
    .filter((c) => c.frontText && c.backText)
    .slice(0, 8)
    .map((c) => ({ frontText: String(c.frontText), backText: String(c.backText) }));
}
