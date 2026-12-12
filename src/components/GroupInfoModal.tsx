import { useEffect, useState } from 'react';
import { LogOut, UserPlus, Users, X } from 'lucide-react';
import { addGroupMembers, leaveGroupChat } from '../services/chatService';
import { searchUsersByName } from '../services/userService';
import type { ChatThread, UserProfile } from '../types/chat';
import { Avatar } from './Avatar';

interface GroupInfoModalProps {
  isOpen: boolean;
  chat: ChatThread | null;
  myUid: string;
  members: UserProfile[];
  onClose: () => void;
  onLeft: () => void;
}

export function GroupInfoModal({
  isOpen,
  chat,
  myUid,
  members,
  onClose,
  onLeft,
}: GroupInfoModalProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<UserProfile[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSearchTerm('');
    setResults([]);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, busy, onClose]);

  useEffect(() => {
    if (!isOpen || !chat) return;
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchUsersByName(trimmed, myUid)
        .then((users) => {
          if (!cancelled) {
            setResults(
              users.filter((u) => !chat.participants.includes(u.uid))
            );
          }
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, chat, searchTerm, myUid]);

  if (!isOpen || !chat) return null;

  const isAdmin = Boolean(chat.admins?.includes(myUid));

  const handleAddMember = async (uid: string) => {
    setBusy(true);
    try {
      await addGroupMembers({ chatId: chat.id, memberUids: [uid] });
      setSearchTerm('');
      setResults([]);
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    setBusy(true);
    try {
      await leaveGroupChat({ chatId: chat.id, uid: myUid });
      onLeft();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Group info"
      onClick={() => !busy && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                {chat.groupName || 'Group Chat'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {chat.participants.length} members
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isAdmin && (
          <div className="mt-4">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Add member by name..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {results.length > 0 && (
              <div className="mt-1.5 max-h-32 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {results.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleAddMember(u.uid)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="truncate font-medium text-slate-900 dark:text-white">
                      {u.displayName}
                    </span>
                    <UserPlus className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 max-h-60 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {members.map((member) => (
            <div
              key={member.uid}
              className="flex items-center justify-between gap-3 px-3 py-2.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar
                  uid={member.uid}
                  name={member.displayName}
                  photoURL={member.photoURL}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                    {member.uid === myUid ? 'You' : member.displayName}
                  </p>
                  {member.about && (
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {member.about}
                    </p>
                  )}
                </div>
              </div>
              {chat.admins?.includes(member.uid) && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  Admin
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-between">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLeave()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave group
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
