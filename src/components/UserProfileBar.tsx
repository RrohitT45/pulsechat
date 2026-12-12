import { LogOut } from 'lucide-react';
import { Avatar } from './Avatar';
import { ThemeToggle } from './ThemeToggle';

interface UserProfileBarProps {
  myUid: string;
  myName: string;
  myPhotoURL: string | null;
  onLogout: () => void;
}

export function UserProfileBar({
  myUid,
  myName,
  myPhotoURL,
  onLogout,
}: UserProfileBarProps) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar
          uid={myUid}
          name={myName}
          photoURL={myPhotoURL}
          isOnline={true}
          size="sm"
        />
        <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
          {myName}
        </span>
      </div>

      <div className="flex items-center gap-1">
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
