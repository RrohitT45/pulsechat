import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockTxGet = vi.fn();
const mockTxSet = vi.fn();
const mockTxUpdate = vi.fn();
const mockRunTransaction = vi.fn(
  async (
    _db: unknown,
    fn: (tx: {
      get: typeof mockTxGet;
      set: typeof mockTxSet;
      update: typeof mockTxUpdate;
    }) => Promise<void>
  ) => {
    await fn({ get: mockTxGet, set: mockTxSet, update: mockTxUpdate });
  }
);
const mockAddDoc = vi.fn();
const mockUpdateDoc = vi.fn();
const mockBatchUpdate = vi.fn();
const mockBatchCommit = vi.fn();
const mockOnSnapshot = vi.fn((..._args: unknown[]) => () => {});
const mockDeleteStorageObject = vi.fn();

vi.mock('../lib/firebase', () => ({
  db: { __mock: true },
}));

vi.mock('./storageService', () => ({
  deleteStorageObject: (...args: unknown[]) => mockDeleteStorageObject(...args),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((_db: unknown, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  runTransaction: (...args: unknown[]) =>
    mockRunTransaction(args[0], args[1] as never),
  addDoc: (...args: unknown[]) => mockAddDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  writeBatch: vi.fn(() => ({
    update: (...args: unknown[]) => mockBatchUpdate(...args),
    commit: (...args: unknown[]) => mockBatchCommit(...args),
  })),
  query: vi.fn(),
  where: vi.fn(),
  orderBy: vi.fn(),
  onSnapshot: (...args: unknown[]) => mockOnSnapshot(...args),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  increment: vi.fn((n: number) => ({ __increment: n })),
}));

import {
  sendMessage,
  editMessage,
  deleteMessage,
  markMessagesAsRead,
  subscribeToMessages,
  subscribeToUserChats,
} from './chatService';

describe('chatService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateDoc.mockResolvedValue(undefined);
    mockDeleteStorageObject.mockResolvedValue(undefined);
  });

  it('sendMessage ignores blank text without attachment and rejects > 4000 char messages', async () => {
    await sendMessage({ senderId: 'u2', recipientId: 'u1', text: '   ' });
    expect(mockRunTransaction).not.toHaveBeenCalled();

    await expect(
      sendMessage({
        senderId: 'u2',
        recipientId: 'u1',
        text: 'a'.repeat(4001),
      })
    ).rejects.toThrow(/4000/);
    expect(mockRunTransaction).not.toHaveBeenCalled();
  });

  it('sendMessage atomically creates new chat doc via transaction before adding message', async () => {
    mockTxGet.mockResolvedValueOnce({ exists: () => false });

    await sendMessage({ senderId: 'u2', recipientId: 'u1', text: ' Hello! ' });

    expect(mockRunTransaction).toHaveBeenCalledTimes(1);
    expect(mockTxSet).toHaveBeenCalledWith(
      { path: 'chats/u1_u2' },
      {
        type: 'direct',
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
        attachment: null,
        createdAt: 'SERVER_TS',
        readAt: null,
        editedAt: null,
        deletedAt: null,
      }
    );
  });

  it('sendMessage supports image/file attachment with empty caption', async () => {
    mockTxGet.mockResolvedValueOnce({ exists: () => true });

    const attachment = {
      url: 'https://cdn.example.com/pic.png',
      name: 'pic.png',
      size: 1024,
      mimeType: 'image/png',
      kind: 'image' as const,
      storagePath: 'chats/u1_u2/u1_123_pic.png',
    };

    await sendMessage({
      senderId: 'u1',
      recipientId: 'u2',
      text: '',
      attachment,
    });

    expect(mockTxUpdate).toHaveBeenCalledWith(
      { path: 'chats/u1_u2' },
      {
        lastMessage: '📷 Photo',
        lastMessageAt: 'SERVER_TS',
        lastMessageSenderId: 'u1',
        'unreadCounts.u2': { __increment: 1 },
      }
    );
    expect(mockAddDoc).toHaveBeenCalledWith(
      { path: 'chats/u1_u2/messages' },
      expect.objectContaining({
        senderId: 'u1',
        text: '',
        attachment,
      })
    );
  });

  it('editMessage validates text, updates message with editedAt, and updates chat lastMessage when latest', async () => {
    await expect(
      editMessage({ chatId: 'u1_u2', messageId: 'm1', newText: '   ' })
    ).rejects.toThrow(/empty/i);

    await editMessage({
      chatId: 'u1_u2',
      messageId: 'm1',
      newText: ' Edited text ',
      isLastMessage: true,
    });

    expect(mockUpdateDoc).toHaveBeenNthCalledWith(
      1,
      { path: 'chats/u1_u2/messages/m1' },
      { text: 'Edited text', editedAt: 'SERVER_TS' }
    );
    expect(mockUpdateDoc).toHaveBeenNthCalledWith(
      2,
      { path: 'chats/u1_u2' },
      { lastMessage: 'Edited text' }
    );
  });

  it('deleteMessage soft-deletes message, updates lastMessage when latest, and deletes storage file', async () => {
    await deleteMessage({
      chatId: 'u1_u2',
      messageId: 'm1',
      storagePath: 'chats/u1_u2/u1_123_pic.png',
      isLastMessage: true,
    });

    expect(mockUpdateDoc).toHaveBeenNthCalledWith(
      1,
      { path: 'chats/u1_u2/messages/m1' },
      { text: '', attachment: null, deletedAt: 'SERVER_TS' }
    );
    expect(mockUpdateDoc).toHaveBeenNthCalledWith(
      2,
      { path: 'chats/u1_u2' },
      { lastMessage: 'This message was deleted' }
    );
    expect(mockDeleteStorageObject).toHaveBeenCalledWith(
      'chats/u1_u2/u1_123_pic.png'
    );
  });

  it('attaches error handlers to Firestore onSnapshot subscriptions', () => {
    subscribeToUserChats('u1', vi.fn());
    subscribeToMessages('u1_u2', vi.fn());

    expect(mockOnSnapshot).toHaveBeenCalledTimes(2);
    expect(typeof mockOnSnapshot.mock.calls[0]?.[2]).toBe('function');
    expect(typeof mockOnSnapshot.mock.calls[1]?.[2]).toBe('function');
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
