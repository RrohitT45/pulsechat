import { LogOut, Users } from 'lucide-react';
import { Avatar } from './Avatar';
import { ThemeToggle } from './ThemeToggle';

interface UserProfileBarProps {
  myUid: string;
  myName: string;
  myPhotoURL: string | null;
  myAbout?: string;
  onEditProfile?: () => void;
  onCreateGroup?: () => void;
  onLogout: () => void;
}

export function UserProfileBar({
  myUid,
  myName,
  myPhotoURL,
  myAbout,
  onEditProfile,
  onCreateGroup,
  onLogout,
}: UserProfileBarProps) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={onEditProfile}
        title="Edit profile"
        aria-label="Edit profile"
        className="flex min-w-0 items-center gap-3 rounded-xl px-1 py-0.5 text-left transition hover:bg-slate-200/60 dark:hover:bg-slate-800"
      >
        <Avatar
          uid={myUid}
          name={myName}
          photoURL={myPhotoURL}
          isOnline={true}
          size="sm"
        />
        <div className="min-w-0">
          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
            {myName}
          </span>
          {myAbout && (
            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
              {myAbout}
            </span>
          )}
        </div>
      </button>

      <div className="flex items-center gap-1">
        {onCreateGroup && (
          <button
            type="button"
            onClick={onCreateGroup}
            aria-label="New group"
            title="New group"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Users className="h-5 w-5" />
          </button>
        )}
        <ThemeToggle />
        <button
          type="button"
          onClick={onLogout}
          aria-label="Log out"
          title="Log out"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-300 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
