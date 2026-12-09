import { ApiError, GoogleGenAI, type Content } from '@google/genai';
import type { ChatRequestMessage } from '@/lib/chat';

const DEFAULT_MODELS = [
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
];

const SYSTEM_INSTRUCTION =
  'You are InGPT, a helpful, accurate and concise AI assistant. Respond in the language of the user. Use Markdown for structure and fenced code blocks with a language tag for code.';

export class ChatError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ChatError';
  }
}

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ChatError('The server is missing its Gemini API key.', 500);
  }
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

function getModels(): string[] {
  const configured = (process.env.GEMINI_MODELS ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  return configured.length > 0 ? configured : DEFAULT_MODELS;
}

function toContents(messages: ChatRequestMessage[]): Content[] {
  return messages.map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: m.content }],
  }));
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && (error.name === 'AbortError' || /aborted/i.test(error.message));
}

function statusOf(error: unknown): number {
  if (error instanceof ApiError) return error.status;
  if (typeof error === 'object' && error !== null) {
    const status = (error as { status?: unknown; code?: unknown }).status ?? (error as { code?: unknown }).code;
    if (typeof status === 'number') return status;
  }
  return 0;
}

function toChatError(error: unknown): ChatError {
  if (error instanceof ChatError) return error;
  const status = statusOf(error);
  const message = error instanceof Error ? error.message : '';

  if (status === 429) {
    return new ChatError('Gemini free-tier rate limit reached. Please wait a moment and try again.', 429);
  }
  if (status === 400 && /api key/i.test(message)) {
    return new ChatError('The server Gemini API key is invalid.', 500);
  }
  if (status === 401 || status === 403) {
    return new ChatError('The server Gemini API key is not authorized for this request.', 500);
  }
  if (status === 404) {
    return new ChatError('No configured Gemini model is available. Check GEMINI_MODELS.', 502);
  }
  if (status === 503 || status === 500) {
    return new ChatError('Gemini is temporarily overloaded. Please try again shortly.', 503);
  }
  if (status === 400) {
    return new ChatError('Gemini rejected the request.', 400);
  }
  return new ChatError('Failed to generate a response.', 502);
}

function shouldFallback(error: unknown): boolean {
  const status = statusOf(error);
  return status === 404 || status === 429 || status === 500 || status === 503;
}

export async function streamChat(
  messages: ChatRequestMessage[],
  signal: AbortSignal,
): Promise<AsyncGenerator<string, void, void>> {
  const ai = getClient();
  const contents = toContents(messages);
  const models = getModels();
  let reported: unknown = null;

  for (const model of models) {
    if (signal.aborted) throw new ChatError('Request aborted.', 499);
    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.7,
          maxOutputTokens: 8192,
          abortSignal: signal,
        },
      });

      const iterator = stream[Symbol.asyncIterator]();
      let first = await iterator.next();
      while (!first.done && !first.value.text) {
        const reason = first.value.promptFeedback?.blockReason;
        if (reason) throw new ChatError('That request was blocked by Gemini safety filters.', 422);
        first = await iterator.next();
      }

      return (async function* () {
        try {
          let current = first;
          while (!current.done) {
            const text = current.value.text;
            if (text) yield text;
            current = await iterator.next();
          }
        } catch (error) {
          if (isAbort(error) || signal.aborted) return;
          throw toChatError(error);
        }
      })();
    } catch (error) {
      if (isAbort(error) || signal.aborted) throw new ChatError('Request aborted.', 499);
      if (error instanceof ChatError) throw error;
      if (reported === null || (statusOf(error) === 429 && statusOf(reported) !== 429)) {
        reported = error;
      }
      if (!shouldFallback(error)) break;
    }
  }

  throw toChatError(reported);
}
