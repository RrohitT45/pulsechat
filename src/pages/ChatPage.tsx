import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getChatId, getOtherParticipant } from '../lib/chatUtils';
import { subscribeToUserChats } from '../services/chatService';
import { subscribeToUserProfile } from '../services/userService';
import type { ChatThread, UserProfile } from '../types/chat';
import { ChatWindow } from '../components/ChatWindow';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { ProfileModal } from '../components/ProfileModal';
import { Sidebar } from '../components/Sidebar';

export function ChatPage() {
  const { user, logout } = useAuth();
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [activeGroupChatId, setActiveGroupChatId] = useState<string | null>(
    null
  );
  const [activePeerUid, setActivePeerUid] = useState<string | null>(null);
  const [activePeerProfile, setActivePeerProfile] =
    useState<UserProfile | null>(null);

  const myUid = user?.uid ?? '';
  const myName =
    myProfile?.displayName?.trim() || user?.displayName?.trim() || 'User';
  const myPhotoURL =
    myProfile !== null ? myProfile.photoURL : (user?.photoURL ?? null);
  const myAbout = myProfile?.about ?? '';

  useEffect(() => {
    if (!myUid) return;
    return subscribeToUserProfile(myUid, setMyProfile);
  }, [myUid]);

  useEffect(() => {
    if (!myUid) return;
    return subscribeToUserChats(myUid, setChats);
  }, [myUid]);

  const activeChatId =
    activeGroupChatId ??
    (myUid && activePeerUid ? getChatId(myUid, activePeerUid) : null);
  const activeChat = chats.find((c) => c.id === activeChatId) ?? null;

  const handleSelectUser = (selectedUser: UserProfile) => {
    setActiveGroupChatId(null);
    setActivePeerUid(selectedUser.uid);
    setActivePeerProfile(selectedUser);
  };

  const handleSelectChat = (chat: ChatThread, peer: UserProfile | null) => {
    if (chat.type === 'group') {
      setActiveGroupChatId(chat.id);
      setActivePeerUid(null);
      setActivePeerProfile(null);
      return;
    }
    const otherUid = getOtherParticipant(chat.participants, myUid);
    if (!otherUid) return;
    setActiveGroupChatId(null);
    setActivePeerUid(otherUid);
    setActivePeerProfile(peer);
  };

  return (
    <main className="flex h-dvh w-screen overflow-hidden bg-slate-100 dark:bg-slate-950">
      <div
        className={`h-full shrink-0 ${
          activeChatId
            ? 'hidden md:flex md:w-80 lg:w-96'
            : 'flex w-full md:w-80 lg:w-96'
        }`}
      >
        <Sidebar
          myUid={myUid}
          myName={myName}
          myPhotoURL={myPhotoURL}
          myAbout={myAbout}
          chats={chats}
          activeChatId={activeChatId}
          onEditProfile={() => setProfileOpen(true)}
          onCreateGroup={() => setCreateGroupOpen(true)}
          onSelectUser={handleSelectUser}
          onSelectChat={handleSelectChat}
          onLogout={() => void logout()}
        />
      </div>

      <div
        className={`h-full min-w-0 flex-1 ${
          activeChatId ? 'flex' : 'hidden md:flex'
        }`}
      >
        <ChatWindow
          key={activeChatId ?? 'empty'}
          myUid={myUid}
          chatId={activeChatId}
          peerUid={activePeerUid}
          initialPeer={activePeerProfile}
          activeChat={activeChat}
          onBack={() => {
            setActiveGroupChatId(null);
            setActivePeerUid(null);
            setActivePeerProfile(null);
          }}
        />
      </div>

      {myUid && (
        <CreateGroupModal
          isOpen={createGroupOpen}
          myUid={myUid}
          onClose={() => setCreateGroupOpen(false)}
          onCreated={(groupChatId) => {
            setActiveGroupChatId(groupChatId);
            setActivePeerUid(null);
            setActivePeerProfile(null);
          }}
        />
      )}

      {myUid && (
        <ProfileModal
          isOpen={profileOpen}
          uid={myUid}
          initialName={myName}
          initialAbout={myAbout}
          initialPhotoURL={myPhotoURL}
          onClose={() => setProfileOpen(false)}
          onSaved={(updated) => {
            setMyProfile((prev) => ({
              uid: myUid,
              displayName: updated.displayName,
              displayNameLower: updated.displayName.toLowerCase(),
              photoURL: updated.photoURL,
              about: updated.about,
              createdAt: prev?.createdAt ?? null,
            }));
          }}
        />
      )}
    </main>
  );
}
