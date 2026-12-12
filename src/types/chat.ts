export interface UserProfile {
  uid: string;
  displayName: string;
  displayNameLower: string;
  photoURL: string | null;
  about?: string;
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

export interface MessageAttachment {
  url: string;
  name: string;
  size: number;
  mimeType: string;
  kind: 'image' | 'file';
  storagePath: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  attachment?: MessageAttachment | null;
  createdAt: number | null;
  readAt: number | null;
  editedAt?: number | null;
  deletedAt?: number | null;
}

export interface PresenceStatus {
  state: 'online' | 'offline';
  lastChanged: number | null;
}
