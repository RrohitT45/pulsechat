import { useEffect, useRef } from 'react';
import { formatDateDivider } from '../lib/chatUtils';
import type { ChatMessage } from '../types/chat';
import { MessageBubble } from './MessageBubble';

interface MessageListProps {
  messages: ChatMessage[];
  myUid: string;
  senderNames?: Record<string, string>;
  onEditMessage?: (
    messageId: string,
    newText: string,
    isLastMessage: boolean
  ) => Promise<void>;
  onDeleteMessage?: (
    messageId: string,
    storagePath: string | null,
    isLastMessage: boolean
  ) => Promise<void>;
}

export function MessageList({
  messages,
  myUid,
  senderNames,
  onEditMessage,
  onDeleteMessage,
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages.length]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center">
        <p className="rounded-xl bg-white/80 px-4 py-2 text-xs text-slate-500 shadow-xs dark:bg-slate-900/80 dark:text-slate-400">
          Say hello to start the conversation!
        </p>
      </div>
    );
  }

  let lastDivider = '';

  return (
    <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
      {messages.map((msg, idx) => {
        const divider = msg.createdAt
          ? formatDateDivider(msg.createdAt)
          : '';
        const showDivider = Boolean(divider) && divider !== lastDivider;
        if (showDivider) {
          lastDivider = divider;
        }

        return (
          <div key={msg.id} className="space-y-2.5">
            {showDivider && (
              <div className="flex justify-center py-1">
                <span className="rounded-full bg-slate-200/80 px-3 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {divider}
                </span>
              </div>
            )}
            <MessageBubble
              message={msg}
              isMine={msg.senderId === myUid}
              isLastMessage={idx === messages.length - 1}
              senderName={senderNames?.[msg.senderId]}
              onEdit={onEditMessage}
              onDelete={onDeleteMessage}
            />
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
