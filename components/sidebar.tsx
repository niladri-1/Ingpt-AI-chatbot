'use client';

import { useState } from 'react';
import { Check, Edit3, MessageSquare, PanelLeftClose, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Chat } from '@/lib/chat';

interface SidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  chats: Chat[];
  activeChat: string | null;
  onChatSelect: (chatId: string) => void;
  onNewChat: () => void;
  onDeleteChat: (chatId: string) => void;
  onRenameChat: (chatId: string, newTitle: string) => void;
}

function formatDate(timestamp: number): string {
  const days = Math.floor((Date.now() - timestamp) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(timestamp).toLocaleDateString();
}

export function Sidebar({
  isOpen,
  onToggle,
  chats,
  activeChat,
  onChatSelect,
  onNewChat,
  onDeleteChat,
  onRenameChat,
}: SidebarProps) {
  const [editingChat, setEditingChat] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState<string | null>(null);

  const startEdit = (chat: Chat) => {
    setConfirmingDelete(null);
    setEditingChat(chat.id);
    setEditTitle(chat.title);
  };

  const saveEdit = () => {
    if (editingChat && editTitle.trim()) onRenameChat(editingChat, editTitle);
    setEditingChat(null);
    setEditTitle('');
  };

  const cancelEdit = () => {
    setEditingChat(null);
    setEditTitle('');
  };

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 transition-opacity duration-300 lg:hidden',
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onToggle}
        aria-hidden="true"
      />

      <aside
        className={cn(
          'fixed left-0 top-0 z-50 flex h-full w-80 max-w-[85vw] flex-col border-r border-border/50 bg-background transition-[transform,visibility] duration-300',
          isOpen ? 'visible translate-x-0' : 'invisible -translate-x-full',
        )}
        aria-label="Chat history"
        aria-hidden={!isOpen}
      >
            <div className="border-b border-border/50 p-4">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Chat History</h2>
                <Button variant="ghost" size="icon" onClick={onToggle} aria-label="Close sidebar">
                  <PanelLeftClose className="h-5 w-5" />
                </Button>
              </div>
              <Button
                onClick={onNewChat}
                className="w-full justify-start"
                variant="outline"
              >
                <Plus className="mr-2 h-4 w-4" />
                New Chat
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-2">
              <div className="space-y-1">
                {chats.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">
                    <MessageSquare className="mx-auto mb-2 h-8 w-8 opacity-50" />
                    <p className="text-sm">No chats yet</p>
                  </div>
                ) : (
                  chats.map((chat) => (
                    <div
                      key={chat.id}
                      className={cn(
                        'group relative rounded-lg transition-colors hover:bg-muted/50 focus-within:bg-muted/50',
                        activeChat === chat.id && 'bg-muted',
                      )}
                    >
                      {editingChat === chat.id ? (
                        <div className="flex items-center gap-1 p-2">
                          <input
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            maxLength={80}
                            aria-label="Chat title"
                            className="h-8 min-w-0 flex-1 rounded-md border border-input bg-transparent px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveEdit();
                              if (e.key === 'Escape') cancelEdit();
                            }}
                            autoFocus
                          />
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={saveEdit} aria-label="Save title">
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={cancelEdit} aria-label="Cancel rename">
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : confirmingDelete === chat.id ? (
                        <div className="flex items-center justify-between gap-2 p-3">
                          <span className="text-sm text-destructive">Delete this chat?</span>
                          <div className="flex gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive"
                              onClick={() => {
                                setConfirmingDelete(null);
                                onDeleteChat(chat.id);
                              }}
                              aria-label="Confirm delete"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => setConfirmingDelete(null)}
                              aria-label="Cancel delete"
                            >
                              <X className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => onChatSelect(chat.id)}
                            aria-current={activeChat === chat.id ? 'true' : undefined}
                            className="min-w-0 flex-1 rounded-lg p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <h3 className="truncate text-sm font-medium">{chat.title}</h3>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {chat.messages.length} messages · {formatDate(chat.updatedAt)}
                            </p>
                          </button>
                          <div className="flex items-center gap-0.5 pr-2 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => startEdit(chat)}
                              aria-label={`Rename ${chat.title}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => {
                                cancelEdit();
                                setConfirmingDelete(chat.id);
                              }}
                              aria-label={`Delete ${chat.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
      </aside>
    </>
  );
}
