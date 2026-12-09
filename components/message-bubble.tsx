'use client';

import { memo, useState } from 'react';
import { AlertCircle, Bot, Check, Copy, RefreshCw, User } from 'lucide-react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/code-block';
import { cn } from '@/lib/utils';
import type { Message } from '@/lib/chat';

interface MessageBubbleProps {
  message: Message;
  onCopy: (content: string) => Promise<boolean>;
  onRegenerate?: () => void;
}

const markdownComponents: Components = {
  pre: ({ children }) => <>{children}</>,
  code({ className, children, ...props }) {
    const text = String(children).replace(/\n$/, '');
    const match = /language-([\w-]+)/.exec(className ?? '');
    if (match || text.includes('\n')) {
      return <CodeBlock language={match?.[1] ?? 'text'} code={text} />;
    }
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
};

function MessageBubbleBase({ message, onCopy, onRegenerate }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    if (await onCopy(message.content)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={cn('flex w-full animate-fade-up items-start gap-3', isUser && 'flex-row-reverse')}>
      <div
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
          isUser ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
        )}
        aria-hidden="true"
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      <div className={cn('min-w-0 max-w-[85%]', isUser && 'flex flex-col items-end')}>
        <div
          className={cn(
            'min-w-0 rounded-2xl px-4 py-2.5 text-sm',
            isUser ? 'bg-primary/10' : 'bg-transparent px-0 py-1',
            message.isError && 'border border-destructive/40 bg-destructive/10 px-4 text-destructive',
          )}
        >
          {isUser || message.isError ? (
            <p className="flex items-start gap-2 whitespace-pre-wrap break-words leading-relaxed">
              {message.isError && <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <span>{message.content}</span>
            </p>
          ) : (
            <div className="prose prose-sm max-w-none break-words dark:prose-invert prose-p:leading-relaxed prose-pre:bg-transparent prose-pre:p-0 prose-code:before:content-none prose-code:after:content-none prose-code:rounded prose-code:bg-muted prose-code:px-1 prose-code:py-0.5 prose-code:font-normal">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        <div className="mt-1 flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs opacity-60 hover:opacity-100"
            onClick={handleCopy}
            aria-label="Copy message"
          >
            {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
          </Button>
          {onRegenerate && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs opacity-60 hover:opacity-100"
              onClick={onRegenerate}
              aria-label="Regenerate response"
            >
              <RefreshCw className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export const MessageBubble = memo(MessageBubbleBase);
