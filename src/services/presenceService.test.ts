import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSet = vi.fn();
const mockRemove = vi.fn();
const mockRef = vi.fn((_db: unknown, path: string) => ({ path }));

vi.mock('../lib/firebase', () => ({
  rtdb: { __mock: true },
}));

vi.mock('firebase/database', () => ({
  ref: (db: unknown, path: string) => mockRef(db, path),
  set: (...args: unknown[]) => mockSet(...args),
  remove: (...args: unknown[]) => mockRemove(...args),
  onValue: vi.fn(),
  onDisconnect: vi.fn(() => ({
    set: vi.fn(),
    remove: vi.fn(),
  })),
  serverTimestamp: vi.fn(() => 'RTDB_TS'),
}));

import { setOfflinePresence, setTypingStatus } from './presenceService';

describe('presenceService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('setOfflinePresence writes offline state with server timestamp', async () => {
    await setOfflinePresence('u1');
    expect(mockSet).toHaveBeenCalledWith(
      { path: 'status/u1' },
      { state: 'offline', lastChanged: 'RTDB_TS' }
    );
  });

  it('setTypingStatus sets boolean true or removes node when false', async () => {
    await setTypingStatus('u1_u2', 'u1', true);
    expect(mockSet).toHaveBeenCalledWith({ path: 'typing/u1_u2/u1' }, true);

    await setTypingStatus('u1_u2', 'u1', false);
    expect(mockRemove).toHaveBeenCalledWith({ path: 'typing/u1_u2/u1' });
  });
});
