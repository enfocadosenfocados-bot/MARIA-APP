import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AI_SETTINGS_STORAGE_KEY,
  DEFAULT_GEMINI_MODEL,
  loadAISettings,
} from '../db/database';
import {
  callAI,
  extractApiErrorMessage,
  listGeminiModels,
  sanitizeMimeType,
} from '../services/aiClient';

describe('aiClient & Gemini migration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('auto-migrates deprecated gemini-2.5-flash to gemini-3.5-flash-lite and persists it', () => {
    localStorage.setItem(
      AI_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        provider: 'gemini',
        geminiApiKey: 'AIzaTestKey123456',
        geminiModel: 'gemini-2.5-flash',
        openaiApiKey: '',
        openaiModel: 'gpt-4o-mini',
      })
    );

    const loaded = loadAISettings();
    expect(loaded.geminiModel).toBe(DEFAULT_GEMINI_MODEL);
    expect(loaded.geminiApiKey).toBe('AIzaTestKey123456');

    const persisted = JSON.parse(localStorage.getItem(AI_SETTINGS_STORAGE_KEY) || '{}');
    expect(persisted.geminiModel).toBe(DEFAULT_GEMINI_MODEL);
  });

  it('sanitizes Safari audio mime types by stripping codec suffixes', () => {
    expect(sanitizeMimeType('audio/mp4;codecs=mp4a.40.2')).toBe('audio/mp4');
    expect(sanitizeMimeType('AUDIO/WEBM; codecs=opus')).toBe('audio/webm');
    expect(sanitizeMimeType('')).toBe('audio/mp4');
  });

  it('extracts clean message from Gemini JSON error body', () => {
    const raw = JSON.stringify({
      error: {
        code: 404,
        message: 'This model models/gemini-2.5-flash is no longer available to new users.',
      },
    });
    expect(extractApiErrorMessage(raw)).toBe(
      'This model models/gemini-2.5-flash is no longer available to new users.'
    );
    expect(extractApiErrorMessage('Plain network error')).toBe('Plain network error');
  });

  it('lists and ranks usable Gemini models from v1beta/models', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          models: [
            { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
            { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
            { name: 'models/gemini-tts-exp', supportedGenerationMethods: ['generateContent'] },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const list = await listGeminiModels('AIzaTestKey123456');
    expect(list[0]).toBe('gemini-3.5-flash-lite');
    expect(list).toContain('gemini-flash-latest');
    expect(list).not.toContain('text-embedding-004');
    expect(list).not.toContain('gemini-tts-exp');
  });

  it('recovers automatically from 404 by discovering an active model, retrying, and saving it', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    // 1st call: deprecated model returns 404
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 404, message: 'model not found' },
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    );
    // 2nd call: v1beta/models returns active models
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          models: [
            { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    // 3rd call: retry succeeds
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '¡Hola! Todo listo.' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const reply = await callAI(
      {
        provider: 'gemini',
        geminiApiKey: 'AIzaTestKey123456',
        geminiModel: 'gemini-old-deprecated',
        openaiApiKey: '',
        openaiModel: 'gpt-4o-mini',
      },
      { prompt: 'Hola' }
    );

    expect(reply).toBe('¡Hola! Todo listo.');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const saved = JSON.parse(localStorage.getItem(AI_SETTINGS_STORAGE_KEY) || '{}');
    expect(saved.geminiModel).toBe('gemini-3.5-flash-lite');
  });

  it('sends sanitized audio/mp4 MIME type for Safari audio transcription', async () => {
    let capturedBody: { contents?: Array<{ parts?: Array<{ inline_data?: { mime_type?: string } }> }> } | null = null;
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(async (_url, init) => {
      capturedBody = JSON.parse(String(init?.body || '{}'));
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'Transcripción lista.' }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const out = await callAI(
      {
        provider: 'gemini',
        geminiApiKey: 'AIzaTestKey123456',
        geminiModel: 'gemini-3.5-flash-lite',
        openaiApiKey: '',
        openaiModel: 'gpt-4o-mini',
      },
      {
        prompt: 'Transcribe este audio',
        audioBase64: 'AAAA',
        audioMimeType: 'audio/mp4;codecs=mp4a.40.2',
      }
    );

    expect(out).toBe('Transcripción lista.');
    expect(capturedBody!.contents?.[0]?.parts?.[1]?.inline_data?.mime_type).toBe('audio/mp4');
  });
});
