import {
  onDisconnect,
  onValue,
  ref,
  remove,
  serverTimestamp,
  set,
} from 'firebase/database';
import { rtdb } from '../lib/firebase';
import type { PresenceStatus } from '../types/chat';

export function initUserPresence(uid: string): () => void {
  if (!rtdb || !uid) return () => {};

  const connectedRef = ref(rtdb, '.info/connected');
  const userStatusRef = ref(rtdb, `status/${uid}`);

  const unsubscribe = onValue(connectedRef, (snap) => {
    if (snap.val() !== true) return;

    void onDisconnect(userStatusRef)
      .set({
        state: 'offline',
        lastChanged: serverTimestamp(),
      })
      .then(() =>
        set(userStatusRef, {
          state: 'online',
          lastChanged: serverTimestamp(),
        })
      );
  });

  return () => {
    unsubscribe();
  };
}

export async function setOfflinePresence(uid: string): Promise<void> {
  if (!rtdb || !uid) return;
  const userStatusRef = ref(rtdb, `status/${uid}`);
  await set(userStatusRef, {
    state: 'offline',
    lastChanged: serverTimestamp(),
  });
}

export function subscribeToPresence(
  uid: string,
  onChange: (status: PresenceStatus) => void
): () => void {
  if (!rtdb || !uid) {
    onChange({ state: 'offline', lastChanged: null });
    return () => {};
  }

  const userStatusRef = ref(rtdb, `status/${uid}`);
  return onValue(userStatusRef, (snap) => {
    const val = snap.val() as {
      state?: unknown;
      lastChanged?: unknown;
    } | null;

    if (!val) {
      onChange({ state: 'offline', lastChanged: null });
      return;
    }

    onChange({
      state: val.state === 'online' ? 'online' : 'offline',
      lastChanged: typeof val.lastChanged === 'number' ? val.lastChanged : null,
    });
  });
}

export async function setTypingStatus(
  chatId: string,
  uid: string,
  isTyping: boolean
): Promise<void> {
  if (!rtdb || !chatId || !uid) return;
  const typingRef = ref(rtdb, `typing/${chatId}/${uid}`);
  if (isTyping) {
    await onDisconnect(typingRef).remove();
    await set(typingRef, true);
  } else {
    await remove(typingRef);
  }
}

export function subscribeToTyping(
  chatId: string,
  otherUid: string,
  onChange: (isTyping: boolean) => void
): () => void {
  if (!rtdb || !chatId || !otherUid) {
    onChange(false);
    return () => {};
  }

  const typingRef = ref(rtdb, `typing/${chatId}/${otherUid}`);
  return onValue(typingRef, (snap) => {
    onChange(snap.val() === true);
  });
}
