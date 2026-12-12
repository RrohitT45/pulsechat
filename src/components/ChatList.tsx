import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { formatChatTimestamp, getOtherParticipant } from '../lib/chatUtils';
import { subscribeToPresence } from '../services/presenceService';
import { subscribeToUserProfile } from '../services/userService';
import type { ChatThread, PresenceStatus, UserProfile } from '../types/chat';
import { Avatar } from './Avatar';

interface ChatListItemProps {
  chat: ChatThread;
  myUid: string;
  isActive: boolean;
  onSelect: (chat: ChatThread, peer: UserProfile | null) => void;
}

function ChatListItem({ chat, myUid, isActive, onSelect }: ChatListItemProps) {
  const isGroup = chat.type === 'group';
  const peerUid = isGroup ? null : getOtherParticipant(chat.participants, myUid);
  const [peer, setPeer] = useState<UserProfile | null>(null);
  const [presence, setPresence] = useState<PresenceStatus>({
    state: 'offline',
    lastChanged: null,
  });

  useEffect(() => {
    if (!peerUid) return;
    return subscribeToUserProfile(peerUid, setPeer);
  }, [peerUid]);

  useEffect(() => {
    if (!peerUid) return;
    return subscribeToPresence(peerUid, setPresence);
  }, [peerUid]);

  const title = isGroup
    ? chat.groupName || 'Group Chat'
    : peer?.displayName ?? 'User';
  const unreadCount = chat.unreadCounts[myUid] ?? 0;
  const previewPrefix = chat.lastMessageSenderId === myUid ? 'You: ' : '';
  const previewText = chat.lastMessage
    ? `${previewPrefix}${chat.lastMessage}`
    : 'Start chatting';

  return (
    <button
      type="button"
      onClick={() => onSelect(chat, isGroup ? null : peer)}
      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
        isActive
          ? 'bg-emerald-50/90 dark:bg-emerald-950/40'
          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
      }`}
    >
      {isGroup ? (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <Users className="h-5 w-5" />
        </div>
      ) : (
        <Avatar
          uid={peerUid ?? chat.id}
          name={title}
          photoURL={peer?.photoURL}
          isOnline={presence.state === 'online'}
        />
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
            {title}
          </span>
          <span
            className={`shrink-0 text-xs ${
              unreadCount > 0
                ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {formatChatTimestamp(chat.lastMessageAt)}
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {previewText}
          </p>
          {unreadCount > 0 && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

interface ChatListProps {
  myUid: string;
  chats: ChatThread[];
  activeChatId: string | null;
  onSelectChat: (chat: ChatThread, peer: UserProfile | null) => void;
}

export function ChatList({
  myUid,
  chats,
  activeChatId,
  onSelectChat,
}: ChatListProps) {
  if (chats.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          No conversations yet
        </p>
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
          Search for someone above to start a chat.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/70">
      {chats.map((chat) => (
        <ChatListItem
          key={chat.id}
          chat={chat}
          myUid={myUid}
          isActive={chat.id === activeChatId}
          onSelect={onSelectChat}
        />
      ))}
    </div>
  );
}
