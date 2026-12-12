import { useState, type KeyboardEvent } from 'react';
import {
  Ban,
  Check,
  CheckCheck,
  Download,
  FileText,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { formatMessageTime } from '../lib/chatUtils';
import { formatFileSize } from '../services/storageService';
import type { ChatMessage } from '../types/chat';

interface MessageBubbleProps {
  message: ChatMessage;
  isMine: boolean;
  isLastMessage?: boolean;
  onEdit?: (
    messageId: string,
    newText: string,
    isLastMessage: boolean
  ) => Promise<void>;
  onDelete?: (
    messageId: string,
    storagePath: string | null,
    isLastMessage: boolean
  ) => Promise<void>;
}

export function MessageBubble({
  message,
  isMine,
  isLastMessage = false,
  onEdit,
  onDelete,
}: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.text);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const isDeleted = message.deletedAt != null;
  const isRead = message.readAt !== null;
  const isEdited = message.editedAt != null;
  const attachment = message.attachment ?? null;

  const handleSaveEdit = async () => {
    const trimmed = editText.trim();
    if (!trimmed || !onEdit || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await onEdit(message.id, trimmed, isLastMessage);
      setIsEditing(false);
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to edit message.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!onDelete || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await onDelete(
        message.id,
        attachment?.storagePath ?? null,
        isLastMessage
      );
      setConfirmingDelete(false);
    } catch (err) {
      setActionError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to delete message.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void handleSaveEdit();
    } else if (e.key === 'Escape') {
      setIsEditing(false);
      setEditText(message.text);
      setActionError('');
    }
  };

  if (isDeleted) {
    return (
      <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
        <div
          className={`max-w-[78%] rounded-2xl px-3.5 py-2 sm:max-w-[68%] ${
            isMine
              ? 'rounded-br-sm bg-emerald-700/75 text-emerald-100 dark:bg-emerald-900/70'
              : 'rounded-bl-sm bg-white/80 text-slate-500 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:text-slate-400 dark:ring-slate-700/70'
          }`}
        >
          <p className="flex items-center gap-1.5 text-xs italic">
            <Ban className="h-3.5 w-3.5 shrink-0" />
            <span>This message was deleted</span>
          </p>
          <div className="mt-1 flex justify-end text-[11px] opacity-80">
            <span>{formatMessageTime(message.createdAt)}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
    >
      <div
        className={`flex max-w-[85%] items-end gap-1.5 sm:max-w-[72%] ${
          isMine ? 'flex-row' : 'flex-row-reverse'
        }`}
      >
        {isMine && !isEditing && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
            {confirmingDelete ? (
              <div className="flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-1.5 py-1 shadow-xs dark:border-rose-900/60 dark:bg-slate-900">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmDelete()}
                  aria-label="Confirm delete"
                  className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmingDelete(false)}
                  aria-label="Cancel delete"
                  className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                {Boolean(message.text) && onEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditText(message.text);
                      setIsEditing(true);
                      setConfirmingDelete(false);
                      setActionError('');
                    }}
                    aria-label="Edit message"
                    title="Edit message"
                    className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingDelete(true);
                      setActionError('');
                    }}
                    aria-label="Delete message"
                    title="Delete message"
                    className="rounded-full p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div
          className={`rounded-2xl px-3.5 py-2 shadow-xs ${
            isMine
              ? 'rounded-br-sm bg-emerald-600 text-white dark:bg-emerald-700'
              : 'rounded-bl-sm bg-white text-slate-900 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700/70'
          }`}
        >
          {attachment && attachment.kind === 'image' && (
            <a
              href={attachment.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-1.5 block overflow-hidden rounded-xl"
            >
              <img
                src={attachment.url}
                alt={attachment.name}
                className="max-h-64 w-full rounded-xl object-cover transition hover:opacity-95"
              />
            </a>
          )}

          {attachment && attachment.kind === 'file' && (
            <a
              href={attachment.url}
              target="_blank"
              rel="noopener noreferrer"
              download={attachment.name}
              className={`mb-1.5 flex items-center gap-2.5 rounded-xl px-3 py-2 transition ${
                isMine
                  ? 'bg-emerald-700/70 hover:bg-emerald-800/70'
                  : 'bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-900/70 dark:hover:bg-slate-900'
              }`}
            >
              <FileText className="h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium">
                  {attachment.name}
                </p>
                <p className="text-[10px] opacity-80">
                  {formatFileSize(attachment.size)}
                </p>
              </div>
              <Download className="h-4 w-4 shrink-0 opacity-85" />
            </a>
          )}

          {isEditing ? (
            <div className="space-y-1.5">
              <input
                type="text"
                aria-label="Edit message text"
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                onKeyDown={handleEditKeyDown}
                autoFocus
                className="w-full min-w-44 rounded-lg bg-white/95 px-2.5 py-1 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-emerald-300"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setIsEditing(false);
                    setEditText(message.text);
                    setActionError('');
                  }}
                  className="rounded px-2 py-0.5 text-[11px] font-medium text-emerald-100 hover:bg-emerald-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || !editText.trim()}
                  onClick={() => void handleSaveEdit()}
                  aria-label="Save edit"
                  className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-60"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            Boolean(message.text) && (
              <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                {message.text}
              </p>
            )
          )}

          {actionError && (
            <p role="alert" className="mt-1 text-[11px] text-rose-200">
              {actionError}
            </p>
          )}

          <div
            className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${
              isMine
                ? 'text-emerald-100'
                : 'text-slate-400 dark:text-slate-400'
            }`}
          >
            {isEdited && <span className="italic">edited</span>}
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
    </div>
  );
}
