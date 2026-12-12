import { useEffect, useState } from 'react';
import { getAvatarColor, getInitials } from '../lib/chatUtils';

interface AvatarProps {
  uid: string;
  name: string;
  photoURL?: string | null;
  isOnline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-12 w-12 text-base',
};

export function Avatar({
  uid,
  name,
  photoURL,
  isOnline = false,
  size = 'md',
}: AvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL, uid]);

  const showImage = Boolean(photoURL) && !imgFailed;

  return (
    <div className="relative inline-flex shrink-0">
      {showImage ? (
        <img
          src={photoURL!}
          alt={name}
          onError={() => setImgFailed(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover ring-1 ring-black/5 dark:ring-white/10`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${SIZE_CLASSES[size]} ${getAvatarColor(uid)} flex items-center justify-center rounded-full font-semibold text-white select-none`}
        >
          {getInitials(name)}
        </div>
      )}

      {isOnline && (
        <span
          aria-label="Online"
          className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900"
        />
      )}
    </div>
  );
}
