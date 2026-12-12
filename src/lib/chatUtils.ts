export function getSortedParticipants(
  uidA: string,
  uidB: string
): [string, string] {
  if (!uidA || !uidB) {
    throw new Error('Both participant UIDs are required.');
  }
  if (uidA === uidB) {
    throw new Error('Cannot create a 1:1 chat with the same user.');
  }
  // Lexicographical codepoint comparison matches Firestore CEL `<` operator
  return uidA < uidB ? [uidA, uidB] : [uidB, uidA];
}

export function getChatId(uidA: string, uidB: string): string {
  const [first, second] = getSortedParticipants(uidA, uidB);
  return `${first}_${second}`;
}

export function getOtherParticipant(
  participants: string[],
  myUid: string
): string | null {
  return participants.find((id) => id !== myUid) ?? null;
}

function toDate(ts: Date | number | null | undefined): Date | null {
  if (ts === null || ts === undefined) return null;
  const date = ts instanceof Date ? ts : new Date(ts);
  return Number.isNaN(date.getTime()) ? null : date;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isYesterday(date: Date, now: Date): boolean {
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1
  );
  return isSameCalendarDay(date, yesterday);
}

function formatHHmm(date: Date): string {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function formatMessageTime(ts: Date | number | null): string {
  const date = toDate(ts);
  if (!date) return '';
  return formatHHmm(date);
}

export function formatChatTimestamp(
  ts: Date | number | null,
  now: Date = new Date()
): string {
  const date = toDate(ts);
  if (!date) return '';
  if (isSameCalendarDay(date, now)) {
    return formatHHmm(date);
  }
  if (isYesterday(date, now)) {
    return 'Yesterday';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateDivider(
  ts: Date | number,
  now: Date = new Date()
): string {
  const date = toDate(ts);
  if (!date) return '';
  if (isSameCalendarDay(date, now)) {
    return 'Today';
  }
  if (isYesterday(date, now)) {
    return 'Yesterday';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function formatLastSeen(
  ts: number | null,
  now: Date = new Date()
): string {
  const date = toDate(ts);
  if (!date) return 'Offline';
  const time = formatHHmm(date);
  if (isSameCalendarDay(date, now)) {
    return `Last seen today at ${time}`;
  }
  if (isYesterday(date, now)) {
    return `Last seen yesterday at ${time}`;
  }
  const day = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
  return `Last seen ${day} at ${time}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AVATAR_COLORS = [
  'bg-emerald-600',
  'bg-teal-600',
  'bg-cyan-600',
  'bg-sky-600',
  'bg-indigo-600',
  'bg-violet-600',
  'bg-amber-600',
  'bg-rose-600',
] as const;

export function getAvatarColor(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

const AUTH_ERROR_MAP: Record<string, string> = {
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/user-not-found': 'Invalid email or password.',
  'auth/wrong-password': 'Invalid email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Password must be at least 6 characters long.',
  'auth/too-many-requests': 'Too many attempts. Please try again later.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
};

export function mapAuthError(err: unknown): string {
  if (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string'
  ) {
    const code = (err as { code: string }).code;
    return AUTH_ERROR_MAP[code] ?? 'Something went wrong. Please try again.';
  }
  return 'Something went wrong. Please try again.';
}
