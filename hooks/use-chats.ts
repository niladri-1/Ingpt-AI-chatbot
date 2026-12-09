'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  buildRequestMessages,
  makeId,
  type Chat,
  type Message,
  type StreamEvent,
} from '@/lib/chat';

const STORAGE_KEY = 'ingpt:chats:v1';
const MAX_CHATS = 50;
const GENERIC_ERROR = 'Something went wrong. Please try again.';

function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    (m.role === 'user' || m.role === 'assistant') &&
    typeof m.content === 'string' &&
    typeof m.createdAt === 'number'
  );
}

function loadChats(): Chat[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is Chat =>
          typeof c === 'object' &&
          c !== null &&
          typeof (c as Chat).id === 'string' &&
          typeof (c as Chat).title === 'string' &&
          typeof (c as Chat).updatedAt === 'number' &&
          Array.isArray((c as Chat).messages),
      )
      .map((c) => ({ ...c, messages: c.messages.filter(isMessage) }))
      .slice(0, MAX_CHATS);
  } catch {
    return [];
  }
}

function saveChats(chats: Chat[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(chats.slice(0, MAX_CHATS)));
  } catch {}
}

function mergeChats(current: Chat[], stored: Chat[], protectedId: string | null): Chat[] {
  const local = new Map(current.map((c) => [c.id, c]));
  const merged = stored.map((s) => {
    const m = local.get(s.id);
    return m && m.updatedAt > s.updatedAt ? m : s;
  });
  if (protectedId && !merged.some((c) => c.id === protectedId)) {
    const mine = local.get(protectedId);
    if (mine) merged.push(mine);
  }
  return merged;
}

function makeTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 40 ? `${clean.slice(0, 40).trimEnd()}…` : clean || 'New chat';
}

async function readError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    if (typeof data.error === 'string' && data.error) return data.error;
  } catch {}
  return GENERIC_ERROR;
}

export function useChats() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const abortRef = useRef<AbortController | null>(null);
  const streamingChatRef = useRef<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const chatsRef = useRef<Chat[]>([]);
  chatsRef.current = chats;

  if (isClient && !hydrated) {
    setHydrated(true);
    setChats(loadChats().sort((a, b) => b.updatedAt - a.updatedAt));
  }

  useEffect(() => {
    if (!hydrated || saveTimerRef.current !== null) return;
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      saveChats(chatsRef.current);
    }, 500);
  }, [chats, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const flush = () => saveChats(chatsRef.current);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === JSON.stringify(chatsRef.current)) return;
      setChats((prev) => mergeChats(prev, loadChats(), streamingChatRef.current));
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('storage', onStorage);
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    };
  }, [hydrated]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const sortedChats = useMemo(() => [...chats].sort((a, b) => b.updatedAt - a.updatedAt), [chats]);

  const activeChat = useMemo(
    () => chats.find((c) => c.id === activeId) ?? null,
    [chats, activeId],
  );

  const patchMessage = useCallback(
    (chatId: string, messageId: string, update: (m: Message) => Message) => {
      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) => (m.id === messageId ? update(m) : m)),
              }
            : c,
        ),
      );
    },
    [],
  );

  const runCompletion = useCallback(
    async (chatId: string, history: Message[]) => {
      const assistantId = makeId();
      const controller = new AbortController();
      abortRef.current = controller;
      streamingChatRef.current = chatId;
      setIsStreaming(true);

      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [
                  ...history,
                  { id: assistantId, role: 'assistant', content: '', createdAt: Date.now() },
                ],
              }
            : c,
        ),
      );

      let buffer = '';
      let frame = 0;
      const flush = () => {
        frame = 0;
        if (!buffer) return;
        const chunk = buffer;
        buffer = '';
        patchMessage(chatId, assistantId, (m) => ({ ...m, content: m.content + chunk }));
      };
      const queue = (text: string) => {
        buffer += text;
        if (!frame) frame = window.requestAnimationFrame(flush);
      };
      const fail = (message: string) => {
        if (frame) window.cancelAnimationFrame(frame);
        flush();
        patchMessage(chatId, assistantId, (m) => ({
          ...m,
          content: m.content ? `${m.content}\n\n_${message}_` : message,
          isError: !m.content,
        }));
      };

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: buildRequestMessages(history) }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          fail(await readError(res));
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let pending = '';
        let finished = false;

        const handleLine = (line: string) => {
          if (!line.trim()) return;
          let event: StreamEvent;
          try {
            event = JSON.parse(line) as StreamEvent;
          } catch {
            return;
          }
          if (event.type === 'delta') queue(event.text);
          else if (event.type === 'error') fail(event.message);
          else finished = true;
        };

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          pending += decoder.decode(value, { stream: true });
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          lines.forEach(handleLine);
        }
        pending += decoder.decode();
        handleLine(pending);

        if (frame) window.cancelAnimationFrame(frame);
        flush();
        if (!finished) {
          patchMessage(chatId, assistantId, (m) =>
            m.content ? m : { ...m, content: GENERIC_ERROR, isError: true },
          );
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          if (frame) window.cancelAnimationFrame(frame);
          flush();
          setChats((prev) =>
            prev.map((c) =>
              c.id === chatId
                ? { ...c, messages: c.messages.filter((m) => m.id !== assistantId || m.content) }
                : c,
            ),
          );
        } else {
          fail(GENERIC_ERROR);
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          streamingChatRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [patchMessage],
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || isStreaming) return;

      const userMessage: Message = { id: makeId(), role: 'user', content, createdAt: Date.now() };
      let chatId = activeId;
      let history: Message[];

      const existing = chatId ? chatsRef.current.find((c) => c.id === chatId) : null;
      if (existing) {
        history = [...existing.messages, userMessage];
      } else {
        chatId = makeId();
        history = [userMessage];
        const created: Chat = {
          id: chatId,
          title: makeTitle(content),
          messages: [],
          updatedAt: Date.now(),
        };
        setChats((prev) => [created, ...prev].slice(0, MAX_CHATS));
        setActiveId(chatId);
      }

      await runCompletion(chatId as string, history);
    },
    [activeId, isStreaming, runCompletion],
  );

  const regenerate = useCallback(async () => {
    if (!activeChat || isStreaming) return;
    const messages = [...activeChat.messages];
    while (messages.length > 0 && messages[messages.length - 1].role === 'assistant') {
      messages.pop();
    }
    if (messages.length === 0) return;
    await runCompletion(activeChat.id, messages);
  }, [activeChat, isStreaming, runCompletion]);

  const newChat = useCallback(() => {
    abortRef.current?.abort();
    setActiveId(null);
  }, []);

  const selectChat = useCallback(
    (id: string) => {
      if (id === activeId) return;
      abortRef.current?.abort();
      setActiveId(id);
    },
    [activeId],
  );

  const deleteChat = useCallback(
    (id: string) => {
      if (id === activeId) abortRef.current?.abort();
      setChats((prev) => prev.filter((c) => c.id !== id));
      setActiveId((current) => (current === id ? null : current));
    },
    [activeId],
  );

  const renameChat = useCallback((id: string, title: string) => {
    const clean = title.trim().slice(0, 80);
    if (!clean) return;
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, title: clean } : c)));
  }, []);

  return {
    chats: sortedChats,
    activeChat,
    activeId,
    isStreaming,
    hydrated,
    sendMessage,
    regenerate,
    stop,
    newChat,
    selectChat,
    deleteChat,
    renameChat,
  };
}
