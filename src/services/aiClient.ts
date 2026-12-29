import type { AISettings, Flashcard } from '../types/models';

export interface AIRequestPayload {
  prompt: string;
  imageDataUrl?: string; // PNG snapshot of page or lasso selection
  audioBase64?: string;
  audioMimeType?: string;
  contextText?: string;
  systemHint?: string;
}

export function hasActiveAIKey(settings: AISettings): boolean {
  if (settings.provider === 'gemini') return settings.geminiApiKey.trim().length > 5;
  return settings.openaiApiKey.trim().length > 5;
}

function stripDataUrlPrefix(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  return { mimeType: 'image/png', base64: dataUrl };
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
    const model = settings.geminiModel || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(settings.geminiApiKey.trim())}`;

    const parts: Array<Record<string, unknown>> = [{ text: combinedPrompt }];
    if (req.imageDataUrl) {
      const { mimeType, base64 } = stripDataUrlPrefix(req.imageDataUrl);
      parts.push({ inline_data: { mime_type: mimeType, data: base64 } });
    }
    if (req.audioBase64 && req.audioMimeType) {
      parts.push({ inline_data: { mime_type: req.audioMimeType, data: req.audioBase64 } });
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents: [{ role: 'user', parts }],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API ${res.status}: ${errBody.slice(0, 240)}`);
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
    throw new Error(`OpenAI API ${res.status}: ${errBody.slice(0, 240)}`);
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
