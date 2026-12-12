import { useEffect, useRef, useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import {
  deleteMessage,
  editMessage,
  markMessagesAsRead,
  sendMessage,
  subscribeToMessages,
} from '../services/chatService';
import {
  subscribeToPresence,
  subscribeToTyping,
} from '../services/presenceService';
import {
  getUsersByIds,
  subscribeToUserProfile,
} from '../services/userService';
import type {
  ChatMessage,
  ChatThread,
  PresenceStatus,
  UserProfile,
} from '../types/chat';
import { ChatHeader } from './ChatHeader';
import { ContactInfoModal } from './ContactInfoModal';
import { GroupInfoModal } from './GroupInfoModal';
import { MessageInput } from './MessageInput';
import { MessageList } from './MessageList';

interface ChatWindowProps {
  myUid: string;
  chatId: string | null;
  peerUid: string | null;
  initialPeer: UserProfile | null;
  activeChat: ChatThread | null;
  onBack: () => void;
}

export function ChatWindow({
  myUid,
  chatId,
  peerUid,
  initialPeer,
  activeChat,
  onBack,
}: ChatWindowProps) {
  const [peerProfile, setPeerProfile] = useState<UserProfile | null>(
    initialPeer
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadedChatId, setLoadedChatId] = useState<string | null>(null);
  const [presence, setPresence] = useState<PresenceStatus>({
    state: 'offline',
    lastChanged: null,
  });
  const [isPeerTyping, setIsPeerTyping] = useState(false);
  const [contactInfoOpen, setContactInfoOpen] = useState(false);
  const [groupMembers, setGroupMembers] = useState<UserProfile[]>([]);
  const [readResyncTick, setReadResyncTick] = useState(0);
  const markingReadRef = useRef(false);
  const pendingReadResyncRef = useRef(false);

  const isGroup = activeChat?.type === 'group';
  const participantsKey = activeChat?.participants.join(',') ?? '';

  useEffect(() => {
    setPeerProfile(initialPeer);
  }, [initialPeer, peerUid]);

  useEffect(() => {
    if (!isGroup || !activeChat?.participants.length) {
      setGroupMembers([]);
      return;
    }
    let cancelled = false;
    void getUsersByIds(activeChat.participants)
      .then((members) => {
        if (!cancelled) setGroupMembers(members);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isGroup, participantsKey, activeChat]);

  useEffect(() => {
    if (!peerUid) return;
    return subscribeToUserProfile(peerUid, (profile) => {
      if (profile) setPeerProfile(profile);
    });
  }, [peerUid]);

  useEffect(() => {
    if (!peerUid) return;
    return subscribeToPresence(peerUid, setPresence);
  }, [peerUid]);

  useEffect(() => {
    if (!chatId || !peerUid) {
      setIsPeerTyping(false);
      return;
    }
    return subscribeToTyping(chatId, peerUid, setIsPeerTyping);
  }, [chatId, peerUid]);

  const chatExists = Boolean(activeChat);

  useEffect(() => {
    setMessages([]);
    setLoadedChatId(null);

    if (!chatId || !chatExists) {
      return;
    }

    return subscribeToMessages(chatId, (nextMessages) => {
      setMessages(nextMessages);
      setLoadedChatId(chatId);
    });
  }, [chatId, chatExists]);

  useEffect(() => {
    if (!chatId || !chatExists || loadedChatId !== chatId) return;

    const unreadCount = activeChat?.unreadCounts[myUid] ?? 0;
    const syncRead = () => {
      if (document.visibilityState !== 'visible') return;

      const hasUnread =
        unreadCount > 0 ||
        messages.some((m) => m.senderId !== myUid && m.readAt === null);
      if (!hasUnread) return;

      if (markingReadRef.current) {
        pendingReadResyncRef.current = true;
        return;
      }

      markingReadRef.current = true;
      void markMessagesAsRead({
        chatId,
        myUid,
        messages,
        unreadCount,
      })
        .catch(() => {})
        .finally(() => {
          markingReadRef.current = false;
          if (pendingReadResyncRef.current) {
            pendingReadResyncRef.current = false;
            setReadResyncTick((t) => t + 1);
          }
        });
    };

    syncRead();
    document.addEventListener('visibilitychange', syncRead);
    window.addEventListener('focus', syncRead);
    return () => {
      document.removeEventListener('visibilitychange', syncRead);
      window.removeEventListener('focus', syncRead);
    };
  }, [chatId, chatExists, loadedChatId, myUid, messages, activeChat, readResyncTick]);

  if (!chatId || (!isGroup && !peerUid)) {
    return (
      <section className="flex h-full flex-1 flex-col items-center justify-center bg-slate-50 px-6 text-center dark:bg-slate-950">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
          <MessageSquareText className="h-8 w-8" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
          PulseChat Web
        </h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          Select a conversation or search for a user to start chatting in real time.
        </p>
      </section>
    );
  }

  const peerName = isGroup
    ? activeChat?.groupName || 'Group Chat'
    : peerProfile?.displayName ?? 'User';
  const senderNames = isGroup
    ? Object.fromEntries(groupMembers.map((m) => [m.uid, m.displayName]))
    : undefined;

  return (
    <section className="flex h-full flex-1 flex-col bg-slate-100 dark:bg-slate-950">
      <ChatHeader
        peerUid={peerUid ?? chatId}
        peerName={peerName}
        peerPhotoURL={isGroup ? null : peerProfile?.photoURL ?? null}
        presence={presence}
        isPeerTyping={isPeerTyping}
        isGroup={isGroup}
        memberCount={activeChat?.participants.length ?? 0}
        onOpenContactInfo={() => setContactInfoOpen(true)}
        onBack={onBack}
      />

      <MessageList
        messages={messages}
        myUid={myUid}
        senderNames={senderNames}
        onEditMessage={(messageId, newText, isLastMessage) =>
          editMessage({
            chatId,
            messageId,
            newText,
            isLastMessage,
          })
        }
        onDeleteMessage={(messageId, storagePath, isLastMessage) =>
          deleteMessage({
            chatId,
            messageId,
            storagePath,
            isLastMessage,
          })
        }
      />

      <MessageInput
        chatId={chatId}
        myUid={myUid}
        onSend={async (text, attachment) => {
          await sendMessage({
            senderId: myUid,
            ...(isGroup ? { chatId } : { recipientId: peerUid! }),
            text,
            attachment,
          });
        }}
      />

      {isGroup ? (
        <GroupInfoModal
          isOpen={contactInfoOpen}
          chat={activeChat}
          myUid={myUid}
          members={groupMembers}
          onClose={() => setContactInfoOpen(false)}
          onLeft={onBack}
        />
      ) : (
        <ContactInfoModal
          isOpen={contactInfoOpen}
          peerUid={peerUid!}
          peerName={peerName}
          peerPhotoURL={peerProfile?.photoURL ?? null}
          peerAbout={peerProfile?.about}
          presence={presence}
          onClose={() => setContactInfoOpen(false)}
        />
      )}
    </section>
  );
}
