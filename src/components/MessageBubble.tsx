import { Check, CheckCheck } from 'lucide-react';
import { formatMessageTime } from '../lib/chatUtils';
import type { ChatMessage } from '../types/chat';

interface MessageBubbleProps {
  message: ChatMessage;
  isMine: boolean;
}

export function MessageBubble({ message, isMine }: MessageBubbleProps) {
  const isRead = message.readAt !== null;

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[78%] rounded-2xl px-3.5 py-2 shadow-xs sm:max-w-[68%] ${
          isMine
            ? 'rounded-br-sm bg-emerald-600 text-white dark:bg-emerald-700'
            : 'rounded-bl-sm bg-white text-slate-900 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700/70'
        }`}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
          {message.text}
        </p>

        <div
          className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${
            isMine
              ? 'text-emerald-100'
              : 'text-slate-400 dark:text-slate-400'
          }`}
        >
          <span>{formatMessageTime(message.createdAt)}</span>
          {isMine &&
            (isRead ? (
              <CheckCheck
                aria-label="Read"
                className="h-3.5 w-3.5 text-sky-200 dark:text-sky-300"
              />
            ) : (
              <Check
                aria-label="Sent"
                className="h-3.5 w-3.5 text-emerald-100/90"
              />
            ))}
        </div>
      </div>
    </div>
  );
}
