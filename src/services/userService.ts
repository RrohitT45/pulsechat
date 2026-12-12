import { updateProfile } from 'firebase/auth';
import {
  collection,
  doc,
  endAt,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAt,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import type { UserProfile } from '../types/chat';

export const MAX_ABOUT_LENGTH = 140;

function toMillis(value: unknown): number | null {
  if (typeof value === 'number') return value;
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return null;
}

function mapDocToProfile(data: Record<string, unknown>): UserProfile {
  return {
    uid: String(data.uid ?? ''),
    displayName: String(data.displayName ?? 'User'),
    displayNameLower: String(data.displayNameLower ?? ''),
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
    about: typeof data.about === 'string' ? data.about : undefined,
    createdAt: toMillis(data.createdAt),
  };
}

export async function upsertPublicProfile(user: {
  uid: string;
  displayName: string;
  photoURL?: string | null;
}): Promise<void> {
  if (!db) return;
  const userRef = doc(db, 'users', user.uid);
  const existing = await getDoc(userRef);

  // Preserve customized displayName, about, and photoURL on subsequent refreshes/logins
  if (existing.exists()) {
    return;
  }

  const trimmedName = user.displayName.trim() || 'User';

  // Never store email on public /users documents
  await setDoc(
    userRef,
    {
      uid: user.uid,
      displayName: trimmedName,
      displayNameLower: trimmedName.toLowerCase(),
      photoURL: user.photoURL ?? null,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function updateUserProfileDetails(params: {
  uid: string;
  displayName: string;
  about: string;
  photoURL?: string | null;
}): Promise<void> {
  const trimmedName = params.displayName.trim();
  const trimmedAbout = params.about.trim();

  if (trimmedName.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  if (trimmedAbout.length > MAX_ABOUT_LENGTH) {
    throw new Error(`About cannot exceed ${MAX_ABOUT_LENGTH} characters.`);
  }

  if (auth?.currentUser && auth.currentUser.uid === params.uid) {
    // Firebase Auth photoUrl rejects data: URLs (>2KB) and JSON null; store data-URL avatars in Firestore only
    const authPayload: { displayName: string; photoURL?: string } = {
      displayName: trimmedName,
    };
    if (!params.photoURL || !params.photoURL.startsWith('data:')) {
      authPayload.photoURL = params.photoURL || '';
    }
    await updateProfile(auth.currentUser, authPayload);
  }

  if (!db) return;
  const userRef = doc(db, 'users', params.uid);
  const existing = await getDoc(userRef);

  const payload: Record<string, unknown> = {
    uid: params.uid,
    displayName: trimmedName,
    displayNameLower: trimmedName.toLowerCase(),
    about: trimmedAbout,
    photoURL: params.photoURL ?? null,
  };

  if (!existing.exists()) {
    payload.createdAt = serverTimestamp();
  }

  await setDoc(userRef, payload, { merge: true });
}

export async function searchUsersByName(
  searchTerm: string,
  excludeUid: string
): Promise<UserProfile[]> {
  if (!db) return [];
  const normalized = searchTerm.trim().toLowerCase();
  if (!normalized) return [];

  const usersRef = collection(db, 'users');
  const q = query(
    usersRef,
    orderBy('displayNameLower'),
    startAt(normalized),
    endAt(`${normalized}\uf8ff`),
    limit(20)
  );

  const snapshot = await getDocs(q);
  return snapshot.docs
    .map((d) => mapDocToProfile(d.data() as Record<string, unknown>))
    .filter((profile) => profile.uid !== excludeUid);
}

export async function getUsersByIds(uids: string[]): Promise<UserProfile[]> {
  if (!db || uids.length === 0) return [];
  const database = db;
  const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
  const snaps = await Promise.all(
    uniqueUids.map((uid) => getDoc(doc(database, 'users', uid)))
  );
  return snaps
    .filter((snap) => snap.exists())
    .map((snap) => mapDocToProfile(snap.data() as Record<string, unknown>));
}

export function subscribeToUserProfile(
  uid: string,
  onChange: (profile: UserProfile | null) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!db || !uid) {
    onChange(null);
    return () => {};
  }

  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      onChange(mapDocToProfile(snap.data() as Record<string, unknown>));
    },
    (error) => {
      onError?.(error);
    }
  );
}
