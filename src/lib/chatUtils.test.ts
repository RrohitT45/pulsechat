import { describe, it, expect } from 'vitest';
import {
  getSortedParticipants,
  getChatId,
  getOtherParticipant,
  formatChatTimestamp,
  formatMessageTime,
  formatDateDivider,
  formatLastSeen,
  getInitials,
  getAvatarColor,
  mapAuthError,
} from './chatUtils';

describe('chatUtils', () => {
  it('sorts participants and produces deterministic chat IDs', () => {
    expect(getSortedParticipants('userB', 'userA')).toEqual(['userA', 'userB']);
    expect(getChatId('userB', 'userA')).toBe('userA_userB');
    expect(getChatId('userA', 'userB')).toBe('userA_userB');
    expect(() => getChatId('same', 'same')).toThrow();
  });

  it('finds the other participant in a 1:1 chat', () => {
    expect(getOtherParticipant(['u1', 'u2'], 'u1')).toBe('u2');
    expect(getOtherParticipant(['u1', 'u2'], 'u2')).toBe('u1');
    expect(getOtherParticipant([], 'u1')).toBeNull();
  });

  it('formats chat timestamps for today, yesterday, and older dates', () => {
    const now = new Date(2026, 11, 12, 15, 30);
    const todayMsg = new Date(2026, 11, 12, 9, 5);
    const yesterdayMsg = new Date(2026, 11, 11, 22, 0);
    const olderMsg = new Date(2026, 10, 4, 10, 0);

    expect(formatChatTimestamp(todayMsg, now)).toBe('09:05');
    expect(formatChatTimestamp(yesterdayMsg, now)).toBe('Yesterday');
    expect(formatChatTimestamp(olderMsg, now)).toBe('Nov 4');
    expect(formatChatTimestamp(null, now)).toBe('');
  });

  it('formats message time and date dividers', () => {
    const now = new Date(2026, 11, 12, 15, 30);
    expect(formatMessageTime(new Date(2026, 11, 12, 14, 7))).toBe('14:07');
    expect(formatDateDivider(new Date(2026, 11, 12, 8, 0), now)).toBe('Today');
    expect(formatDateDivider(new Date(2026, 11, 11, 8, 0), now)).toBe('Yesterday');
    expect(formatDateDivider(new Date(2026, 10, 4, 8, 0), now)).toBe('Nov 4, 2026');
  });

  it('formats last seen status', () => {
    const now = new Date(2026, 11, 12, 15, 30);
    expect(formatLastSeen(null, now)).toBe('Offline');
    expect(formatLastSeen(new Date(2026, 11, 12, 13, 5).getTime(), now)).toBe(
      'Last seen today at 13:05'
    );
    expect(formatLastSeen(new Date(2026, 11, 11, 20, 15).getTime(), now)).toBe(
      'Last seen yesterday at 20:15'
    );
    expect(formatLastSeen(new Date(2026, 10, 4, 9, 0).getTime(), now)).toBe(
      'Last seen Nov 4 at 09:00'
    );
  });

  it('computes initials and deterministic avatar colors', () => {
    expect(getInitials('Alice Bob')).toBe('AB');
    expect(getInitials('Alice')).toBe('A');
    expect(getInitials('  jane   marie  doe ')).toBe('JD');
    expect(getInitials('')).toBe('?');
    expect(getAvatarColor('uid-1')).toBe(getAvatarColor('uid-1'));
    expect(getAvatarColor('uid-1')).toMatch(/^bg-/);
  });

  it('maps Firebase auth errors to clean user-facing messages', () => {
    expect(mapAuthError({ code: 'auth/invalid-credential' })).toBe(
      'Invalid email or password.'
    );
    expect(mapAuthError({ code: 'auth/email-already-in-use' })).toBe(
      'An account with this email already exists.'
    );
    expect(mapAuthError({ code: 'auth/unknown-foo' })).toBe(
      'Something went wrong. Please try again.'
    );
  });
});
