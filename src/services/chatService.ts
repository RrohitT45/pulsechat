import {
  addDoc,
  collection,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getChatId, getSortedParticipants } from '../lib/chatUtils';
import type { ChatMessage, ChatThread } from '../types/chat';

export const MAX_MESSAGE_LENGTH = 4000;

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

export function subscribeToUserChats(
  myUid: string,
  onChange: (chats: ChatThread[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!db || !myUid) {
    onChange([]);
    return () => {};
  }

  const chatsRef = collection(db, 'chats');
  // Single-field array-contains query avoids manual Firestore composite indexes
  const q = query(chatsRef, where('participants', 'array-contains', myUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChatThread[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        const rawParticipants = Array.isArray(data.participants)
          ? data.participants.map(String)
          : ['', ''];
        return {
          id: docSnap.id,
          participants: [rawParticipants[0] ?? '', rawParticipants[1] ?? ''],
          lastMessage: String(data.lastMessage ?? ''),
          lastMessageAt: toMillis(data.lastMessageAt),
          lastMessageSenderId: String(data.lastMessageSenderId ?? ''),
          unreadCounts:
            typeof data.unreadCounts === 'object' && data.unreadCounts !== null
              ? (data.unreadCounts as Record<string, number>)
              : {},
        };
      });

      items.sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0));
      onChange(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeToMessages(
  chatId: string,
  onChange: (messages: ChatMessage[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  if (!db || !chatId) {
    onChange([]);
    return () => {};
  }

  const messagesRef = collection(db, 'chats', chatId, 'messages');
  const q = query(messagesRef, orderBy('createdAt', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChatMessage[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          senderId: String(data.senderId ?? ''),
          text: String(data.text ?? ''),
          createdAt: toMillis(data.createdAt),
          readAt: toMillis(data.readAt),
        };
      });
      onChange(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function sendMessage(params: {
  senderId: string;
  recipientId: string;
  text: string;
}): Promise<void> {
  if (!db) return;
  const trimmed = params.text.trim();
  if (!trimmed) return;
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(
      `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const chatId = getChatId(params.senderId, params.recipientId);
  const participants = getSortedParticipants(
    params.senderId,
    params.recipientId
  );
  const chatRef = doc(db, 'chats', chatId);

  // Transaction prevents simultaneous first-message writes from overwriting unreadCounts,
  // and ensures /chats/{chatId} exists before adding the message doc.
  await runTransaction(db, async (tx) => {
    const chatSnap = await tx.get(chatRef);
    if (!chatSnap.exists()) {
      tx.set(chatRef, {
        participants,
        lastMessage: trimmed,
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: params.senderId,
        unreadCounts: {
          [params.senderId]: 0,
          [params.recipientId]: 1,
        },
      });
    } else {
      tx.update(chatRef, {
        lastMessage: trimmed,
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: params.senderId,
        [`unreadCounts.${params.recipientId}`]: increment(1),
      });
    }
  });

  const messagesRef = collection(db, 'chats', chatId, 'messages');
  await addDoc(messagesRef, {
    senderId: params.senderId,
    text: trimmed,
    createdAt: serverTimestamp(),
    readAt: null,
  });
}

const MAX_BATCH_OPS = 450;

export async function markMessagesAsRead(params: {
  chatId: string;
  myUid: string;
  messages: ChatMessage[];
  unreadCount?: number;
}): Promise<void> {
  if (!db) return;
  const unreadIncoming = params.messages.filter(
    (msg) => msg.senderId !== params.myUid && msg.readAt === null
  );

  if (unreadIncoming.length === 0 && !params.unreadCount) {
    return;
  }

  const chatRef = doc(db, 'chats', params.chatId);

  if (unreadIncoming.length === 0) {
    const batch = writeBatch(db);
    batch.update(chatRef, { [`unreadCounts.${params.myUid}`]: 0 });
    await batch.commit();
    return;
  }

  for (let i = 0; i < unreadIncoming.length; i += MAX_BATCH_OPS) {
    const slice = unreadIncoming.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    for (const msg of slice) {
      const msgRef = doc(db, 'chats', params.chatId, 'messages', msg.id);
      batch.update(msgRef, { readAt: serverTimestamp() });
    }
    if (i === 0) {
      batch.update(chatRef, { [`unreadCounts.${params.myUid}`]: 0 });
    }
    await batch.commit();
  }
}
