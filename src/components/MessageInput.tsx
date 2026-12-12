import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import EmojiPicker, { Theme as EmojiTheme } from 'emoji-picker-react';
import {
  FileText,
  Mic,
  Paperclip,
  SendHorizontal,
  Smile,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { MAX_MESSAGE_LENGTH } from '../services/chatService';
import { setTypingStatus } from '../services/presenceService';
import {
  ATTACHMENT_MAX_BYTES,
  IMAGE_RAW_MAX_BYTES,
  formatFileSize,
  uploadChatAttachment,
  uploadVoiceNote,
} from '../services/storageService';
import type { MessageAttachment } from '../types/chat';

interface MessageInputProps {
  chatId: string;
  myUid: string;
  onSend: (
    text: string,
    attachment: MessageAttachment | null
  ) => Promise<void>;
}

export function MessageInput({ chatId, myUid, onSend }: MessageInputProps) {
  const { theme } = useTheme();
  const { registerActiveTypingCleanup } = useAuth();
  const [text, setText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const pickerContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartRef = useRef<number>(0);
  const discardRecordingRef = useRef(false);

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

  const stopMediaResources = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setRecording(false);
    setRecordingSeconds(0);
  }, []);

  useEffect(() => {
    setText('');
    setPendingFile(null);
    setPreviewUrl(null);
    setShowPicker(false);
    setSendError('');
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      discardRecordingRef.current = true;
      mediaRecorderRef.current.stop();
    } else {
      stopMediaResources();
    }
  }, [chatId, stopMediaResources]);

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        discardRecordingRef.current = true;
        mediaRecorderRef.current.stop();
      } else {
        stopMediaResources();
      }
    };
  }, [stopMediaResources]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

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

  const clearPendingAttachment = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileSelect = (file: File | null) => {
    if (!file) return;
    if (file.size <= 0) {
      setSendError('Cannot attach an empty file.');
      return;
    }
    const isImage = file.type.startsWith('image/');
    if (!isImage && file.size > ATTACHMENT_MAX_BYTES) {
      setSendError('Files must be 700 KB or smaller on the free Spark plan.');
      return;
    }
    if (isImage && file.size > IMAGE_RAW_MAX_BYTES) {
      setSendError('Image must be 10 MB or smaller.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(isImage ? URL.createObjectURL(file) : null);
    setSendError('');
  };

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if ((!trimmed && !pendingFile) || sending) return;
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
      let uploaded: MessageAttachment | null = null;
      if (pendingFile) {
        uploaded = await uploadChatAttachment(chatId, myUid, pendingFile);
      }
      await onSend(trimmed, uploaded);
      setText('');
      clearPendingAttachment();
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

  const startRecording = async () => {
    if (recording || sending) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setSendError('Voice recording is not supported in this browser.');
      return;
    }

    setSendError('');
    setShowPicker(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ];
      const mimeType = candidates.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );
      const recorder = mimeType
        ? new MediaRecorder(stream, {
            mimeType,
            audioBitsPerSecond: 32000,
          })
        : new MediaRecorder(stream);

      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      discardRecordingRef.current = false;
      recordStartRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const shouldDiscard = discardRecordingRef.current;
        const durationSec = Math.max(
          1,
          Math.round((Date.now() - recordStartRef.current) / 1000)
        );
        const chunks = audioChunksRef.current;
        const finalType = recorder.mimeType || mimeType || 'audio/webm';
        stopMediaResources();

        if (shouldDiscard || chunks.length === 0) return;

        const blob = new Blob(chunks, { type: finalType });
        setSending(true);
        void uploadVoiceNote(blob, durationSec)
          .then((attachment) => onSend('', attachment))
          .then(() => clearTyping())
          .catch((err) => {
            setSendError(
              err instanceof Error && err.message
                ? err.message
                : 'Failed to send voice message.'
            );
          })
          .finally(() => setSending(false));
      };

      recorder.start(250);
      setRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor(
          (Date.now() - recordStartRef.current) / 1000
        );
        setRecordingSeconds(elapsed);
        if (elapsed >= 60 && recorder.state !== 'inactive') {
          discardRecordingRef.current = false;
          recorder.stop();
        }
      }, 500);
    } catch {
      stopMediaResources();
      setSendError('Microphone permission denied or unavailable.');
    }
  };

  const cancelRecording = () => {
    if (!mediaRecorderRef.current) {
      stopMediaResources();
      return;
    }
    discardRecordingRef.current = true;
    if (mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopMediaResources();
    }
  };

  const finishRecording = () => {
    if (!mediaRecorderRef.current) return;
    discardRecordingRef.current = false;
    if (mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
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

      {pendingFile && (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={pendingFile.name}
              className="h-12 w-12 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
              <FileText className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-slate-900 dark:text-white">
              {pendingFile.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {formatFileSize(pendingFile.size)}
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={clearPendingAttachment}
            aria-label="Remove attachment"
            className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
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

      {recording ? (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={cancelRecording}
            aria-label="Cancel voice recording"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-rose-500 transition hover:bg-rose-50 dark:hover:bg-rose-950/50"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-2 dark:border-rose-900/50 dark:bg-rose-950/30">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500" />
            <span className="text-sm font-medium text-rose-700 dark:text-rose-300">
              Recording {formatTimer(recordingSeconds)}
            </span>
            <span className="ml-auto text-xs text-rose-500/80 dark:text-rose-400/80">
              max 01:00
            </span>
          </div>

          <button
            type="button"
            onClick={finishRecording}
            aria-label="Send voice message"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700"
          >
            <SendHorizontal className="h-5 w-5" />
          </button>
        </div>
      ) : (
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

          <input
            ref={fileInputRef}
            type="file"
            aria-label="Attach image or file"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={sending}
            aria-label="Attach file"
            title="Send image or file"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <Paperclip className="h-5 w-5" />
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            value={text}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              pendingFile ? 'Add a caption (optional)...' : 'Type a message...'
            }
            className="max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-950"
          />

          {text.trim() || pendingFile ? (
            <button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={sending}
              aria-label="Send message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <SendHorizontal className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startRecording()}
              disabled={sending}
              aria-label="Record voice message"
              title="Record voice message"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Mic className="h-5 w-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
