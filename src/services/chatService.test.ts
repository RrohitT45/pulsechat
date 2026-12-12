import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockAddDoc = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn();

vi.mock('../lib/firebase', () => ({
  db: { __mock: true },
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  writeBatch: vi.fn(() => ({
    update: (...args: unknown[]) => mockBatchUpdate(...args),
    commit: (...args: unknown[]) => mockBatchCommit(...args),
  })),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  increment: vi.fn((n: number) => ({ __increment: n })),
}));

import { sendMessage, markMessagesAsRead } from './chatService';

describe('chatService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sendMessage ignores blank text', async () => {
    await sendMessage({ senderId: 'u2', recipientId: 'u1', text: '   ' });
    expect(mockGetDoc).not.toHaveBeenCalled();
    expect(mockAddDoc).not.toHaveBeenCalled();
  });

  it('sendMessage creates new chat doc with sorted participants before adding message', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => false });

    await sendMessage({ senderId: 'u2', recipientId: 'u1', text: ' Hello! ' });

    expect(mockSetDoc).toHaveBeenCalledWith(
      { path: 'chats/u1_u2' },
      {
        participants: ['u1', 'u2'],
        lastMessage: 'Hello!',
        lastMessageAt: 'SERVER_TS',
        lastMessageSenderId: 'u2',
        unreadCounts: {
          u1: 1,
          u2: 0,
        },
      }
    );
    expect(mockAddDoc).toHaveBeenCalledWith(
      { path: 'chats/u1_u2/messages' },
      {
        senderId: 'u2',
        text: 'Hello!',
        createdAt: 'SERVER_TS',
        readAt: null,
      }
    );
  });

  it('sendMessage updates existing chat doc and increments recipient unread count', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => true });

    await sendMessage({ senderId: 'u1', recipientId: 'u2', text: 'Ping' });

    expect(mockUpdateDoc).toHaveBeenCalledWith(
      { path: 'chats/u1_u2' },
      {
        lastMessage: 'Ping',
        lastMessageAt: 'SERVER_TS',
        lastMessageSenderId: 'u1',
        'unreadCounts.u2': { __increment: 1 },
      }
    );
    expect(mockAddDoc).toHaveBeenCalledTimes(1);
  });

  it('markMessagesAsRead updates only unread incoming messages and resets own unread count', async () => {
    await markMessagesAsRead({
      chatId: 'u1_u2',
      myUid: 'u1',
      messages: [
        { id: 'm1', senderId: 'u1', text: 'mine', createdAt: 1, readAt: null },
        { id: 'm2', senderId: 'u2', text: 'already read', createdAt: 2, readAt: 10 },
        { id: 'm3', senderId: 'u2', text: 'unread', createdAt: 3, readAt: null },
      ],
    });

    expect(mockBatchUpdate).toHaveBeenCalledTimes(2);
    expect(mockBatchUpdate).toHaveBeenNthCalledWith(
      1,
      { path: 'chats/u1_u2/messages/m3' },
      { readAt: 'SERVER_TS' }
    );
    expect(mockBatchUpdate).toHaveBeenNthCalledWith(
      2,
      { path: 'chats/u1_u2' },
      { 'unreadCounts.u1': 0 }
    );
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('markMessagesAsRead skips commit when there are no unread incoming messages', async () => {
    await markMessagesAsRead({
      chatId: 'u1_u2',
      myUid: 'u1',
      messages: [
        { id: 'm1', senderId: 'u1', text: 'mine', createdAt: 1, readAt: null },
      ],
    });

    expect(mockBatchCommit).not.toHaveBeenCalled();
  });
});
