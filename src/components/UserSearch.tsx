import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchUsersByName } from '../services/userService';
import type { UserProfile } from '../types/chat';
import { Avatar } from './Avatar';

interface UserSearchProps {
  myUid: string;
  onSelectUser: (user: UserProfile) => void;
}

export function UserSearch({ myUid, onSelectUser }: UserSearchProps) {
  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState<UserProfile[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = queryText.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      void searchUsersByName(trimmed, myUid)
        .then((users) => {
          if (!cancelled) {
            setResults(users);
            setSearching(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults([]);
            setSearching(false);
          }
        });
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [queryText, myUid]);

  const hasQuery = queryText.trim().length > 0;

  return (
    <div className="relative border-b border-slate-200 px-3 py-2.5 dark:border-slate-800">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder="Search users by name..."
          aria-label="Search users"
          className="w-full rounded-xl bg-slate-100 py-2 pr-9 pl-9 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:bg-white focus:ring-2 focus:ring-emerald-500/30 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-950"
        />
        {queryText && (
          <button
            type="button"
            onClick={() => setQueryText('')}
            aria-label="Clear search"
            className="absolute right-2.5 rounded-full p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {hasQuery && (
        <div className="mt-2 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          {searching ? (
            <p className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              Searching...
            </p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
              No users found.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.map((profile) => (
                <li key={profile.uid}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectUser(profile);
                      setQueryText('');
                      setResults([]);
                    }}
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  >
                    <Avatar
                      uid={profile.uid}
                      name={profile.displayName}
                      photoURL={profile.photoURL}
                      size="sm"
                    />
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {profile.displayName}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
