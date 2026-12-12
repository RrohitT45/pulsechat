import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getChatId, getSortedParticipants } from '../lib/chatUtils';
import { deleteStorageObject } from './storageService';
import type { ChatMessage, ChatThread, MessageAttachment } from '../types/chat';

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

function mapAttachment(raw: unknown): MessageAttachment | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.url !== 'string' || typeof obj.name !== 'string') return null;
  const kind =
    obj.kind === 'image'
      ? 'image'
      : obj.kind === 'audio'
        ? 'audio'
        : 'file';
  return {
    url: obj.url,
    name: obj.name,
    size: typeof obj.size === 'number' ? obj.size : 0,
    mimeType:
      typeof obj.mimeType === 'string'
        ? obj.mimeType
        : 'application/octet-stream',
    kind,
    durationSec:
      typeof obj.durationSec === 'number' ? obj.durationSec : undefined,
    storagePath: typeof obj.storagePath === 'string' ? obj.storagePath : '',
  };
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
          : [];
        return {
          id: docSnap.id,
          type: data.type === 'group' ? 'group' : 'direct',
          participants: rawParticipants,
          groupName:
            typeof data.groupName === 'string' ? data.groupName : undefined,
          groupPhotoURL:
            typeof data.groupPhotoURL === 'string' ? data.groupPhotoURL : null,
          createdBy:
            typeof data.createdBy === 'string' ? data.createdBy : undefined,
          admins: Array.isArray(data.admins)
            ? data.admins.map(String)
            : undefined,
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
          attachment: mapAttachment(data.attachment),
          createdAt: toMillis(data.createdAt),
          readAt: toMillis(data.readAt),
          editedAt: toMillis(data.editedAt),
          deletedAt: toMillis(data.deletedAt),
        };
      });
      onChange(items);
    },
    (error) => {
      onError?.(error);
    }
  );
}

export async function createGroupChat(params: {
  creatorUid: string;
  memberUids: string[];
  groupName: string;
}): Promise<string> {
  if (!db) throw new Error('Firebase is not configured.');
  const trimmedName = params.groupName.trim();
  if (!trimmedName || trimmedName.length > 60) {
    throw new Error('Group name must be 1 to 60 characters.');
  }

  const participants = Array.from(
    new Set([params.creatorUid, ...params.memberUids.filter(Boolean)])
  );
  if (participants.length < 2) {
    throw new Error('Select at least 1 friend to create a group.');
  }

  const unreadCounts: Record<string, number> = {};
  for (const uid of participants) {
    unreadCounts[uid] = 0;
  }

  const chatRef = doc(collection(db, 'chats'));
  const groupChatId = `group_${chatRef.id}`;
  await setDoc(doc(db, 'chats', groupChatId), {
    type: 'group',
    participants,
    groupName: trimmedName,
    groupPhotoURL: null,
    createdBy: params.creatorUid,
    admins: [params.creatorUid],
    lastMessage: 'Group created',
    lastMessageAt: serverTimestamp(),
    lastMessageSenderId: params.creatorUid,
    unreadCounts,
  });

  return groupChatId;
}

export async function addGroupMembers(params: {
  chatId: string;
  memberUids: string[];
}): Promise<void> {
  if (!db || params.memberUids.length === 0) return;
  const chatRef = doc(db, 'chats', params.chatId);
  const updates: Record<string, unknown> = {
    participants: arrayUnion(...params.memberUids),
  };
  for (const uid of params.memberUids) {
    updates[`unreadCounts.${uid}`] = 0;
  }
  await updateDoc(chatRef, updates);
}

export async function leaveGroupChat(params: {
  chatId: string;
  uid: string;
}): Promise<void> {
  if (!db) return;
  const chatRef = doc(db, 'chats', params.chatId);
  await updateDoc(chatRef, {
    participants: arrayRemove(params.uid),
  });
}

export async function sendMessage(params: {
  senderId: string;
  recipientId?: string;
  chatId?: string;
  text: string;
  attachment?: MessageAttachment | null;
}): Promise<void> {
  if (!db) return;
  const trimmed = params.text.trim();
  const attachment = params.attachment ?? null;
  if (!trimmed && !attachment) return;
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(
      `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const previewText = trimmed
    ? trimmed
    : attachment!.kind === 'image'
      ? '📷 Photo'
      : attachment!.kind === 'audio'
        ? '🎤 Voice message'
        : `📎 ${attachment!.name}`;

  const isGroupTarget = Boolean(params.chatId && !params.recipientId);
  const chatId = isGroupTarget
    ? params.chatId!
    : getChatId(params.senderId, params.recipientId!);
  const chatRef = doc(db, 'chats', chatId);

  // Transaction prevents simultaneous first-message writes from overwriting unreadCounts,
  // and ensures /chats/{chatId} exists before adding the message doc.
  await runTransaction(db, async (tx) => {
    const chatSnap = await tx.get(chatRef);
    if (!chatSnap.exists()) {
      if (isGroupTarget || !params.recipientId) {
        throw new Error('Group chat does not exist.');
      }
      const participants = getSortedParticipants(
        params.senderId,
        params.recipientId
      );
      tx.set(chatRef, {
        type: 'direct',
        participants,
        lastMessage: previewText,
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: params.senderId,
        unreadCounts: {
          [params.senderId]: 0,
          [params.recipientId]: 1,
        },
      });
    } else {
      const data =
        typeof chatSnap.data === 'function'
          ? (chatSnap.data() as Record<string, unknown>)
          : {};
      const participants = Array.isArray(data.participants)
        ? data.participants.map(String)
        : params.recipientId
          ? [params.senderId, params.recipientId]
          : [];
      const updates: Record<string, unknown> = {
        lastMessage: previewText,
        lastMessageAt: serverTimestamp(),
        lastMessageSenderId: params.senderId,
      };
      for (const uid of participants) {
        if (uid && uid !== params.senderId) {
          updates[`unreadCounts.${uid}`] = increment(1);
        }
      }
      tx.update(chatRef, updates);
    }
  });

  const messagesRef = collection(db, 'chats', chatId, 'messages');
  await addDoc(messagesRef, {
    senderId: params.senderId,
    text: trimmed,
    attachment,
    createdAt: serverTimestamp(),
    readAt: null,
    editedAt: null,
    deletedAt: null,
  });
}

export async function editMessage(params: {
  chatId: string;
  messageId: string;
  newText: string;
  isLastMessage?: boolean;
}): Promise<void> {
  if (!db) return;
  const trimmed = params.newText.trim();
  if (!trimmed) {
    throw new Error('Message cannot be empty.');
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(
      `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`
    );
  }

  const msgRef = doc(db, 'chats', params.chatId, 'messages', params.messageId);
  await updateDoc(msgRef, {
    text: trimmed,
    editedAt: serverTimestamp(),
  });

  if (params.isLastMessage) {
    const chatRef = doc(db, 'chats', params.chatId);
    await updateDoc(chatRef, { lastMessage: trimmed });
  }
}

export async function deleteMessage(params: {
  chatId: string;
  messageId: string;
  storagePath?: string | null;
  isLastMessage?: boolean;
}): Promise<void> {
  if (!db) return;
  const msgRef = doc(db, 'chats', params.chatId, 'messages', params.messageId);
  await updateDoc(msgRef, {
    text: '',
    attachment: null,
    deletedAt: serverTimestamp(),
  });

  if (params.isLastMessage) {
    const chatRef = doc(db, 'chats', params.chatId);
    await updateDoc(chatRef, { lastMessage: 'This message was deleted' });
  }

  if (params.storagePath) {
    await deleteStorageObject(params.storagePath);
  }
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
