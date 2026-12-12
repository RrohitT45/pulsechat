import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import EmojiPicker, { Theme as EmojiTheme } from 'emoji-picker-react';
import { SendHorizontal, Smile } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { MAX_MESSAGE_LENGTH } from '../services/chatService';
import { setTypingStatus } from '../services/presenceService';

interface MessageInputProps {
  chatId: string;
  myUid: string;
  onSend: (text: string) => Promise<void>;
}

export function MessageInput({ chatId, myUid, onSend }: MessageInputProps) {
  const { theme } = useTheme();
  const { registerActiveTypingCleanup } = useAuth();
  const [text, setText] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const pickerContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);

  const clearTyping = useCallback(async () => {
    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      await setTypingStatus(chatId, myUid, false).catch(() => {});
    }
  }, [chatId, myUid]);

  useEffect(() => {
    registerActiveTypingCleanup(clearTyping);
    return () => {
      registerActiveTypingCleanup(null);
      void clearTyping();
    };
  }, [clearTyping, registerActiveTypingCleanup]);

  useEffect(() => {
    setText('');
    setShowPicker(false);
    setSendError('');
  }, [chatId]);

  useEffect(() => {
    if (!showPicker) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        pickerContainerRef.current &&
        !pickerContainerRef.current.contains(e.target as Node)
      ) {
        setShowPicker(false);
      }
    };
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPicker]);

  const signalTyping = (value: string) => {
    if (!value.trim()) {
      void clearTyping();
      return;
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      void setTypingStatus(chatId, myUid, true).catch(() => {});
    }

    if (typingTimerRef.current !== null) {
      window.clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = window.setTimeout(() => {
      isTypingRef.current = false;
      void setTypingStatus(chatId, myUid, false).catch(() => {});
    }, 2500);
  };

  const handleChange = (value: string) => {
    setText(value);
    if (sendError) setSendError('');
    signalTyping(value);
  };

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setSendError(
        `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
      );
      return;
    }

    setSending(true);
    setSendError('');
    setShowPicker(false);
    try {
      await onSend(trimmed);
      setText('');
      await clearTyping();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Failed to send message. Please try again.';
      setSendError(msg);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  return (
    <div
      ref={pickerContainerRef}
      className="relative border-t border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900"
    >
      {sendError && (
        <p
          role="alert"
          className="mb-2 rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
        >
          {sendError}
        </p>
      )}

      {showPicker && (
        <div className="absolute bottom-full left-3 z-20 mb-2 shadow-xl">
          <EmojiPicker
            theme={theme === 'dark' ? EmojiTheme.DARK : EmojiTheme.LIGHT}
            onEmojiClick={(emojiData) => {
              const next = `${text}${emojiData.emoji}`;
              handleChange(next);
              textareaRef.current?.focus();
            }}
          />
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setShowPicker((prev) => !prev)}
          aria-label="Open emoji picker"
          aria-expanded={showPicker}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <Smile className="h-5 w-5" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={MAX_MESSAGE_LENGTH}
          value={text}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-950"
        />

        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={!text.trim() || sending}
          aria-label="Send message"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
