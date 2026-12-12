import { ArrowLeft, Users } from 'lucide-react';
import { formatLastSeen } from '../lib/chatUtils';
import type { PresenceStatus } from '../types/chat';
import { Avatar } from './Avatar';

interface ChatHeaderProps {
  peerUid: string;
  peerName: string;
  peerPhotoURL: string | null;
  presence: PresenceStatus;
  isPeerTyping: boolean;
  isGroup?: boolean;
  memberCount?: number;
  onOpenContactInfo?: () => void;
  onBack: () => void;
}

export function ChatHeader({
  peerUid,
  peerName,
  peerPhotoURL,
  presence,
  isPeerTyping,
  isGroup = false,
  memberCount = 0,
  onOpenContactInfo,
  onBack,
}: ChatHeaderProps) {
  const isOnline = !isGroup && presence.state === 'online';
  const statusText = isGroup
    ? `${memberCount} members`
    : isPeerTyping
      ? 'typing...'
      : isOnline
        ? 'Online'
        : formatLastSeen(presence.lastChanged);

  return (
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back to chats"
        className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 md:hidden dark:text-slate-300 dark:hover:bg-slate-800"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>

      <button
        type="button"
        onClick={onOpenContactInfo}
        aria-label={isGroup ? 'View group info' : 'View contact info'}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1 py-0.5 text-left transition hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
      >
        {isGroup ? (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <Users className="h-4 w-4" />
          </div>
        ) : (
          <Avatar
            uid={peerUid}
            name={peerName}
            photoURL={peerPhotoURL}
            isOnline={isOnline}
            size="sm"
          />
        )}

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {peerName}
          </h2>
          <p
            className={`truncate text-xs ${
              isPeerTyping
                ? 'font-medium text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {statusText}
          </p>
        </div>
      </button>
    </header>
  );
}
