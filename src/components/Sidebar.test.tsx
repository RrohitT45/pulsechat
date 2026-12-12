import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeProvider } from '../context/ThemeContext';
import { Sidebar } from './Sidebar';
import type { ChatThread, UserProfile } from '../types/chat';

const mockSearchUsersByName = vi.fn();
const mockSubscribeToUserProfile = vi.fn();
const mockSubscribeToPresence = vi.fn();

vi.mock('../services/userService', () => ({
  searchUsersByName: (...args: unknown[]) => mockSearchUsersByName(...args),
  subscribeToUserProfile: (...args: unknown[]) =>
    mockSubscribeToUserProfile(...args),
}));

vi.mock('../services/presenceService', () => ({
  subscribeToPresence: (...args: unknown[]) => mockSubscribeToPresence(...args),
}));

describe('Sidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSubscribeToUserProfile.mockImplementation(
      (uid: string, cb: (p: UserProfile | null) => void) => {
        cb({
          uid,
          displayName: uid === 'u2' ? 'Bob Builder' : 'Charlie',
          displayNameLower: uid === 'u2' ? 'bob builder' : 'charlie',
          photoURL: null,
        });
        return () => {};
      }
    );
    mockSubscribeToPresence.mockImplementation(
      (uid: string, cb: (s: { state: 'online' | 'offline'; lastChanged: number | null }) => void) => {
        cb({ state: uid === 'u2' ? 'online' : 'offline', lastChanged: null });
        return () => {};
      }
    );
  });

  it('displays profile name without email and renders chat items with unread badges', () => {
    const now = Date.now();
    const chats: ChatThread[] = [
      {
        id: 'u1_u2',
        participants: ['u1', 'u2'],
        lastMessage: 'See you soon',
        lastMessageAt: now,
        lastMessageSenderId: 'u1',
        unreadCounts: { u1: 0, u2: 1 },
      },
      {
        id: 'u1_u3',
        participants: ['u1', 'u3'],
        lastMessage: 'Hey there!',
        lastMessageAt: now - 60_000,
        lastMessageSenderId: 'u3',
        unreadCounts: { u1: 3, u3: 0 },
      },
    ];

    render(
      <ThemeProvider>
        <Sidebar
          myUid="u1"
          myName="Alice"
          myPhotoURL={null}
          chats={chats}
          activeChatId={null}
          onSelectUser={vi.fn()}
          onSelectChat={vi.fn()}
          onLogout={vi.fn()}
        />
      </ThemeProvider>
    );

    expect(screen.getByText('Alice')).toBeInTheDocument();
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
    expect(screen.getByText('Bob Builder')).toBeInTheDocument();
    expect(screen.getByText('You: See you soon')).toBeInTheDocument();
    expect(screen.getByText('Charlie')).toBeInTheDocument();
    expect(screen.getByText('Hey there!')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('searches users by name and invokes onSelectUser when clicked', async () => {
    const onSelectUser = vi.fn();
    mockSearchUsersByName.mockResolvedValueOnce([
      {
        uid: 'u4',
        displayName: 'Diana Prince',
        displayNameLower: 'diana prince',
        photoURL: null,
      },
    ]);

    render(
      <ThemeProvider>
        <Sidebar
          myUid="u1"
          myName="Alice"
          myPhotoURL={null}
          chats={[]}
          activeChatId={null}
          onSelectUser={onSelectUser}
          onSelectChat={vi.fn()}
          onLogout={vi.fn()}
        />
      </ThemeProvider>
    );

    const searchInput = screen.getByPlaceholderText(/search users/i);
    fireEvent.change(searchInput, { target: { value: 'di' } });

    await waitFor(() => {
      expect(mockSearchUsersByName).toHaveBeenCalledWith('di', 'u1');
    });

    const userBtn = await screen.findByRole('button', { name: /diana prince/i });
    fireEvent.click(userBtn);

    expect(onSelectUser).toHaveBeenCalledWith(
      expect.objectContaining({ uid: 'u4', displayName: 'Diana Prince' })
    );
  });
});
