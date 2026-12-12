import type { ChatThread, UserProfile } from '../types/chat';
import { ChatList } from './ChatList';
import { UserProfileBar } from './UserProfileBar';
import { UserSearch } from './UserSearch';

interface SidebarProps {
  myUid: string;
  myName: string;
  myPhotoURL: string | null;
  myAbout?: string;
  chats: ChatThread[];
  activeChatId: string | null;
  onEditProfile?: () => void;
  onCreateGroup?: () => void;
  onSelectUser: (user: UserProfile) => void;
  onSelectChat: (chat: ChatThread, peer: UserProfile | null) => void;
  onLogout: () => void;
}

export function Sidebar({
  myUid,
  myName,
  myPhotoURL,
  myAbout,
  chats,
  activeChatId,
  onEditProfile,
  onCreateGroup,
  onSelectUser,
  onSelectChat,
  onLogout,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <UserProfileBar
        myUid={myUid}
        myName={myName}
        myPhotoURL={myPhotoURL}
        myAbout={myAbout}
        onEditProfile={onEditProfile}
        onCreateGroup={onCreateGroup}
        onLogout={onLogout}
      />
      <UserSearch myUid={myUid} onSelectUser={onSelectUser} />
      <ChatList
        myUid={myUid}
        chats={chats}
        activeChatId={activeChatId}
        onSelectChat={onSelectChat}
      />
    </aside>
  );
}
