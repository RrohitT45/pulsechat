import { useEffect, useState, type FormEvent } from 'react';
import { Check, Users, X } from 'lucide-react';
import { createGroupChat } from '../services/chatService';
import { searchUsersByName } from '../services/userService';
import type { UserProfile } from '../types/chat';
import { Avatar } from './Avatar';

interface CreateGroupModalProps {
  isOpen: boolean;
  myUid: string;
  onClose: () => void;
  onCreated: (chatId: string) => void;
}

export function CreateGroupModal({
  isOpen,
  myUid,
  onClose,
  onCreated,
}: CreateGroupModalProps) {
  const [groupName, setGroupName] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState<UserProfile[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setGroupName('');
    setSearchTerm('');
    setResults([]);
    setSelectedUsers([]);
    setError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !creating) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, creating, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = searchTerm.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      searchUsersByName(trimmed, myUid)
        .then((users) => {
          if (!cancelled) setResults(users);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, searchTerm, myUid]);

  if (!isOpen) return null;

  const toggleUser = (user: UserProfile) => {
    setSelectedUsers((prev) =>
      prev.some((u) => u.uid === user.uid)
        ? prev.filter((u) => u.uid !== user.uid)
        : [...prev, user]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = groupName.trim();
    if (!trimmed) {
      setError('Please enter a group name.');
      return;
    }
    if (selectedUsers.length < 1) {
      setError('Select at least 1 friend to add to the group.');
      return;
    }

    setCreating(true);
    try {
      const chatId = await createGroupChat({
        creatorUid: myUid,
        memberUids: selectedUsers.map((u) => u.uid),
        groupName: trimmed,
      });
      onCreated(chatId);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to create group.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create group chat"
      onClick={() => !creating && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              New Group
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={creating}
            aria-label="Close"
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="group-name-input"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Group name
            </label>
            <input
              id="group-name-input"
              type="text"
              maxLength={60}
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. Weekend Trip"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {selectedUsers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedUsers.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => toggleUser(u)}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-200"
                >
                  <span>{u.displayName}</span>
                  <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}

          <div>
            <label
              htmlFor="group-member-search"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Add friends
            </label>
            <input
              id="group-member-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search friends by name..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="max-h-44 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {searching ? (
              <p className="p-3 text-center text-xs text-slate-400">
                Searching...
              </p>
            ) : !searchTerm.trim() ? (
              <p className="p-3 text-center text-xs text-slate-400">
                Type a friend&apos;s name to add them
              </p>
            ) : results.length === 0 ? (
              <p className="p-3 text-center text-xs text-slate-400">
                No users found
              </p>
            ) : (
              results.map((u) => {
                const isSelected = selectedUsers.some((s) => s.uid === u.uid);
                return (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => toggleUser(u)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar
                        uid={u.uid}
                        name={u.displayName}
                        photoURL={u.photoURL}
                        size="sm"
                      />
                      <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {u.displayName}
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={creating}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create group'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
