import { useEffect } from 'react';
import { X } from 'lucide-react';
import { formatLastSeen } from '../lib/chatUtils';
import type { PresenceStatus } from '../types/chat';
import { Avatar } from './Avatar';

interface ContactInfoModalProps {
  isOpen: boolean;
  peerUid: string;
  peerName: string;
  peerPhotoURL: string | null;
  peerAbout?: string;
  presence: PresenceStatus;
  onClose: () => void;
}

export function ContactInfoModal({
  isOpen,
  peerUid,
  peerName,
  peerPhotoURL,
  peerAbout,
  presence,
  onClose,
}: ContactInfoModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isOnline = presence.state === 'online';
  const statusText = isOnline
    ? 'Online'
    : formatLastSeen(presence.lastChanged);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Contact info"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Contact Info
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close contact info"
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center text-center">
          <Avatar
            uid={peerUid}
            name={peerName}
            photoURL={peerPhotoURL}
            isOnline={isOnline}
            size="lg"
          />
          <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
            {peerName}
          </h3>
          <p
            className={`text-xs ${
              isOnline
                ? 'font-medium text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {statusText}
          </p>
        </div>

        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            About
          </p>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            {peerAbout?.trim() || 'Hey there! I am using PulseChat.'}
          </p>
        </div>
      </div>
    </div>
  );
}
