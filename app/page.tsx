'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { PanelLeft, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ChatInput } from '@/components/chat-input';
import { MessageBubble } from '@/components/message-bubble';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { TypingAnimation } from '@/components/typing-animation';
import { useChats } from '@/hooks/use-chats';
import { cn } from '@/lib/utils';

const STARTERS = [
  'Explain how closures work in JavaScript',
  'Write a Python function to debounce calls',
  'Give me a 3-day workout plan',
  'Summarize the key ideas of stoicism',
];

const DESKTOP_QUERY = '(min-width: 1024px)';

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const getDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;
const getServerDesktop = () => false;

export default function Home() {
  const {
    chats,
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
  } = useChats();

  const isDesktop = useSyncExternalStore(subscribeDesktop, getDesktop, getServerDesktop);
  const [sidebarOverride, setSidebarOverride] = useState<boolean | null>(null);
  const sidebarOpen = sidebarOverride ?? isDesktop;
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);

  const messages = activeChat?.messages ?? [];
  const lastMessage = messages[messages.length - 1];

  useEffect(() => {
    stickRef.current = true;
  }, [activeId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, lastMessage?.content, activeId]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }, []);

  const closeOnMobile = useCallback(() => {
    if (!getDesktop()) setSidebarOverride(false);
  }, []);

  const handleCopy = useCallback(async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      return true;
    } catch {
      toast.error('Could not copy to clipboard');
      return false;
    }
  }, []);

  const handleSend = useCallback(
    (text: string) => {
      stickRef.current = true;
      void sendMessage(text);
    },
    [sendMessage],
  );

  const awaitingFirstToken =
    isStreaming && lastMessage?.role === 'assistant' && lastMessage.content === '';

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <Sidebar
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOverride(!sidebarOpen)}
        chats={chats}
        activeChat={activeId}
        onChatSelect={(id) => {
          selectChat(id);
          closeOnMobile();
        }}
        onNewChat={() => {
          newChat();
          closeOnMobile();
        }}
        onDeleteChat={deleteChat}
        onRenameChat={renameChat}
      />

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-col transition-[padding] duration-300',
          sidebarOpen && 'lg:pl-80',
        )}
      >
        <header className="flex items-center justify-between border-b border-border/50 px-3 py-2">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOverride(!sidebarOpen)}
              aria-label="Toggle sidebar"
              aria-expanded={sidebarOpen}
            >
              <PanelLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-base font-semibold">InGPT</h1>
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={newChat} aria-label="New chat">
              <Plus className="h-5 w-5" />
            </Button>
            <ThemeToggle />
          </div>
        </header>

        <main
          ref={scrollRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto"
          role="log"
          aria-live="polite"
          aria-busy={isStreaming}
        >
          {hydrated && messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-4 py-10 text-center">
              <Sparkles className="mb-4 h-10 w-10 text-muted-foreground" />
              <h2 className="mb-2 text-2xl font-semibold">How can I help you today?</h2>
              <p className="mb-8 text-sm text-muted-foreground">Powered by Google Gemini</p>
              <div className="grid w-full gap-2 sm:grid-cols-2">
                {STARTERS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => handleSend(starter)}
                    className="rounded-xl border border-border/60 p-3 text-left text-sm transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
              {messages.map((message, index) => {
                const isLast = index === messages.length - 1;
                if (awaitingFirstToken && isLast) return null;
                return (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    onCopy={handleCopy}
                    onRegenerate={
                      isLast && message.role === 'assistant' && !isStreaming ? regenerate : undefined
                    }
                  />
                );
              })}
              {awaitingFirstToken && <TypingAnimation />}
            </div>
          )}
        </main>

        <ChatInput
          isStreaming={isStreaming}
          disabled={!hydrated}
          onSend={handleSend}
          onStop={stop}
        />
      </div>
    </div>
  );
}
