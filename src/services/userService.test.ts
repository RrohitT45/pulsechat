import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockSetDoc = vi.fn();
const mockGetDocs = vi.fn();
const mockDoc = vi.fn((_db: unknown, col: string, id: string) => ({ col, id }));
const mockCollection = vi.fn((_db: unknown, col: string) => ({ col }));

vi.mock('../lib/firebase', () => ({
  db: { __mock: true },
}));

vi.mock('firebase/firestore', () => ({
  collection: (db: unknown, col: string) => mockCollection(db, col),
  doc: (db: unknown, col: string, id: string) => mockDoc(db, col, id),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  onSnapshot: vi.fn(),
  query: vi.fn((...args: unknown[]) => ({ queryArgs: args })),
  orderBy: vi.fn(),
  startAt: vi.fn(),
  endAt: vi.fn(),
  limit: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));

import { upsertPublicProfile, searchUsersByName } from './userService';

describe('userService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('upsertPublicProfile writes public fields and strictly strips email', async () => {
    await upsertPublicProfile({
      uid: 'u1',
      displayName: '  Alice Smith ',
      photoURL: null,
      // @ts-expect-error verifying runtime email stripping
      email: 'alice@secret.com',
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [, payload, options] = mockSetDoc.mock.calls[0];
    expect(payload).toEqual({
      uid: 'u1',
      displayName: 'Alice Smith',
      displayNameLower: 'alice smith',
      photoURL: null,
      createdAt: 'SERVER_TS',
    });
    expect('email' in payload).toBe(false);
    expect(options).toEqual({ merge: true });
  });

  it('searchUsersByName excludes current user and omits email', async () => {
    mockGetDocs.mockResolvedValueOnce({
      docs: [
        {
          data: () => ({
            uid: 'u1',
            displayName: 'Alice',
            displayNameLower: 'alice',
            photoURL: null,
          }),
        },
        {
          data: () => ({
            uid: 'u2',
            displayName: 'Alina',
            displayNameLower: 'alina',
            photoURL: 'https://example.com/a.png',
          }),
        },
      ],
    });

    const results = await searchUsersByName('al', 'u1');
    expect(results).toEqual([
      {
        uid: 'u2',
        displayName: 'Alina',
        displayNameLower: 'alina',
        photoURL: 'https://example.com/a.png',
        createdAt: null,
      },
    ]);
  });

  it('searchUsersByName returns empty array for blank query', async () => {
    const results = await searchUsersByName('   ', 'u1');
    expect(results).toEqual([]);
    expect(mockGetDocs).not.toHaveBeenCalled();
  });
});
