import { CHAT_LIMITS, parseChatRequest, type StreamEvent } from '@/lib/chat';
import { ChatError, streamChat } from '@/lib/gemini';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function json(body: { error: string }, status: number, headers?: Record<string, string>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function readBody(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get('content-length')) > max) return null;
  if (!req.body) return '';
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) return json({ error: 'Forbidden.' }, 403);

  if (!req.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return json({ error: 'Content-Type must be application/json.' }, 415);
  }

  const limit = checkRateLimit(getClientKey(req.headers));
  if (!limit.ok) {
    return json({ error: 'Too many requests. Please slow down.' }, 429, {
      'Retry-After': String(limit.retryAfter),
    });
  }

  let raw: string | null;
  try {
    raw = await readBody(req, CHAT_LIMITS.maxBodyBytes);
  } catch {
    return json({ error: 'Invalid request body.' }, 400);
  }
  if (raw === null) return json({ error: 'Request too large.' }, 413);

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: 'Invalid JSON.' }, 400);
  }

  const messages = parseChatRequest(payload);
  if (!messages) return json({ error: 'Invalid chat payload.' }, 400);

  const controller = new AbortController();
  req.signal.addEventListener('abort', () => controller.abort(), { once: true });

  let source: AsyncGenerator<string, void, void>;
  try {
    source = await streamChat(messages, controller.signal);
  } catch (error) {
    const chatError = error instanceof ChatError ? error : new ChatError('Failed to generate a response.', 502);
    if (chatError.status >= 500) console.error('[api/chat]', error);
    return json({ error: chatError.message }, chatError.status === 499 ? 400 : chatError.status);
  }

  const encoder = new TextEncoder();
  const send = (controllerStream: ReadableStreamDefaultController<Uint8Array>, event: StreamEvent) =>
    controllerStream.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));

  const body = new ReadableStream<Uint8Array>({
    async start(stream) {
      try {
        let received = false;
        for await (const text of source) {
          received = true;
          send(stream, { type: 'delta', text });
        }
        if (controller.signal.aborted) return;
        send(
          stream,
          received
            ? { type: 'done' }
            : { type: 'error', message: 'Gemini returned an empty answer. Please try again.' },
        );
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error('[api/chat:stream]', error);
          send(stream, {
            type: 'error',
            message: error instanceof ChatError ? error.message : 'The response was interrupted.',
          });
        }
      } finally {
        try {
          stream.close();
        } catch {}
      }
    },
    cancel() {
      controller.abort();
    },
  });

  return new Response(body, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
