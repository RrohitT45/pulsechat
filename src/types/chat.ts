export interface UserProfile {
  uid: string;
  displayName: string;
  displayNameLower: string;
  photoURL: string | null;
  createdAt?: number | null;
}

export interface ChatThread {
  id: string;
  participants: [string, string];
  lastMessage: string;
  lastMessageAt: number | null;
  lastMessageSenderId: string;
  unreadCounts: Record<string, number>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: number | null;
  readAt: number | null;
}

export interface PresenceStatus {
  state: 'online' | 'offline';
  lastChanged: number | null;
}
