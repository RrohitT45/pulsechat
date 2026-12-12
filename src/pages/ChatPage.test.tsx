import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { ThemeProvider } from '../context/ThemeContext';
import { ChatPage } from './ChatPage';
import type { ChatMessage, ChatThread, PresenceStatus, UserProfile } from '../types/chat';

const mockSubscribeToUserChats = vi.fn();
const mockSubscribeToMessages = vi.fn();
const mockSendMessage = vi.fn();
const mockMarkMessagesAsRead = vi.fn();
const mockSubscribeToUserProfile = vi.fn();
const mockSearchUsersByName = vi.fn();
const mockSubscribeToPresence = vi.fn();
const mockSubscribeToTyping = vi.fn();
const mockSetTypingStatus = vi.fn();
const mockRegisterActiveTypingCleanup = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u1', displayName: 'Alice', photoURL: null },
    loading: false,
    logout: vi.fn(),
    registerActiveTypingCleanup: mockRegisterActiveTypingCleanup,
  }),
}));

vi.mock('../services/chatService', () => ({
  subscribeToUserChats: (...args: unknown[]) => mockSubscribeToUserChats(...args),
  subscribeToMessages: (...args: unknown[]) => mockSubscribeToMessages(...args),
  sendMessage: (...args: unknown[]) => mockSendMessage(...args),
  markMessagesAsRead: (...args: unknown[]) => mockMarkMessagesAsRead(...args),
}));

vi.mock('../services/userService', () => ({
  subscribeToUserProfile: (...args: unknown[]) =>
    mockSubscribeToUserProfile(...args),
  searchUsersByName: (...args: unknown[]) => mockSearchUsersByName(...args),
}));

vi.mock('../services/presenceService', () => ({
  subscribeToPresence: (...args: unknown[]) => mockSubscribeToPresence(...args),
  subscribeToTyping: (...args: unknown[]) => mockSubscribeToTyping(...args),
  setTypingStatus: (...args: unknown[]) => mockSetTypingStatus(...args),
}));

vi.mock('emoji-picker-react', () => ({
  default: ({ onEmojiClick }: { onEmojiClick: (data: { emoji: string }) => void }) => (
    <div data-testid="emoji-picker">
      <button type="button" onClick={() => onEmojiClick({ emoji: '😀' })}>
        Pick Smile
      </button>
    </div>
  ),
  Theme: { DARK: 'dark', LIGHT: 'light' },
}));

describe('ChatPage', () => {
  const now = Date.now();
  const sampleChat: ChatThread = {
    id: 'u1_u2',
    participants: ['u1', 'u2'],
    lastMessage: 'Hello Alice',
    lastMessageAt: now,
    lastMessageSenderId: 'u2',
    unreadCounts: { u1: 1, u2: 0 },
  };
  const sampleMessages: ChatMessage[] = [
    { id: 'm1', senderId: 'u1', text: 'Sent only', createdAt: now - 2000, readAt: null },
    { id: 'm2', senderId: 'u1', text: 'Read msg', createdAt: now - 1000, readAt: now - 500 },
    { id: 'm3', senderId: 'u2', text: 'Hello Alice', createdAt: now, readAt: null },
  ];

  let presenceCallback: ((status: PresenceStatus) => void) | null = null;
  let typingCallback: ((typing: boolean) => void) | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    mockSendMessage.mockResolvedValue(undefined);
    mockMarkMessagesAsRead.mockResolvedValue(undefined);
    mockSetTypingStatus.mockResolvedValue(undefined);

    mockSubscribeToUserChats.mockImplementation(
      (_uid: string, cb: (chats: ChatThread[]) => void) => {
        cb([sampleChat]);
        return () => {};
      }
    );
    mockSubscribeToMessages.mockImplementation(
      (_chatId: string, cb: (msgs: ChatMessage[]) => void) => {
        cb(sampleMessages);
        return () => {};
      }
    );
    mockSubscribeToUserProfile.mockImplementation(
      (uid: string, cb: (p: UserProfile | null) => void) => {
        cb({
          uid,
          displayName: 'Bob',
          displayNameLower: 'bob',
          photoURL: null,
        });
        return () => {};
      }
    );
    mockSubscribeToPresence.mockImplementation(
      (_uid: string, cb: (s: PresenceStatus) => void) => {
        presenceCallback = cb;
        cb({ state: 'online', lastChanged: now });
        return () => {};
      }
    );
    mockSubscribeToTyping.mockImplementation(
      (_chatId: string, _uid: string, cb: (t: boolean) => void) => {
        typingCallback = cb;
        cb(false);
        return () => {};
      }
    );
  });

  it('shows empty state initially, opens chat on click, renders ticks, presence/typing, and marks read', async () => {
    render(
      <ThemeProvider>
        <ChatPage />
      </ThemeProvider>
    );

    expect(
      screen.getByText(/select a conversation or search for a user/i)
    ).toBeInTheDocument();

    // Open chat with Bob
    fireEvent.click(screen.getByRole('button', { name: /bob/i }));

    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByLabelText('Back to chats')).toBeInTheDocument();

    // Ticks on my messages (Sent vs Read)
    expect(screen.getByLabelText('Sent')).toBeInTheDocument();
    expect(screen.getByLabelText('Read')).toBeInTheDocument();

    // Marks unread incoming messages as read
    await waitFor(() => {
      expect(mockMarkMessagesAsRead).toHaveBeenCalledWith({
        chatId: 'u1_u2',
        myUid: 'u1',
        messages: sampleMessages,
        unreadCount: 1,
      });
    });

    // Typing indicator overrides Online in header
    act(() => {
      typingCallback?.(true);
    });
    expect(await screen.findByText('typing...')).toBeInTheDocument();

    act(() => {
      typingCallback?.(false);
      presenceCallback?.({ state: 'offline', lastChanged: null });
    });
    expect(await screen.findByText('Offline')).toBeInTheDocument();
  });

  it('supports emoji picker insertion and sending messages', async () => {
    render(
      <ThemeProvider>
        <ChatPage />
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /bob/i }));

    const input = screen.getByPlaceholderText(/type a message/i);
    fireEvent.change(input, { target: { value: 'Hey Bob' } });

    fireEvent.click(screen.getByRole('button', { name: /open emoji picker/i }));
    fireEvent.click(screen.getByRole('button', { name: /pick smile/i }));

    expect(input).toHaveValue('Hey Bob😀');

    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    await waitFor(() => {
      expect(mockSendMessage).toHaveBeenCalledWith({
        senderId: 'u1',
        recipientId: 'u2',
        text: 'Hey Bob😀',
      });
    });
    expect(input).toHaveValue('');
  });
});
