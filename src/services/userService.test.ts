import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetDoc = vi.fn();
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
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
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

  it('upsertPublicProfile writes createdAt only on new profile and strips email', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => false });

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

  it('upsertPublicProfile does not overwrite createdAt for existing profile', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => true });

    await upsertPublicProfile({
      uid: 'u1',
      displayName: 'Alice Updated',
      photoURL: 'https://example.com/a.png',
    });

    const [, payload] = mockSetDoc.mock.calls[0];
    expect(payload).toEqual({
      uid: 'u1',
      displayName: 'Alice Updated',
      displayNameLower: 'alice updated',
      photoURL: 'https://example.com/a.png',
    });
    expect('createdAt' in payload).toBe(false);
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
