import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockGetDocs = vi.fn();
const mockUpdateProfile = vi.fn();
const mockDoc = vi.fn((_db: unknown, col: string, id: string) => ({ col, id }));
const mockCollection = vi.fn((_db: unknown, col: string) => ({ col }));
const { mockAuth } = vi.hoisted(() => ({
  mockAuth: { currentUser: { uid: 'u1' } as { uid: string } | null },
}));

vi.mock('../lib/firebase', () => ({
  db: { __mock: true },
  auth: mockAuth,
}));

vi.mock('firebase/auth', () => ({
  updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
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

import {
  upsertPublicProfile,
  searchUsersByName,
  updateUserProfileDetails,
} from './userService';

describe('userService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateProfile.mockResolvedValue(undefined);
    mockSetDoc.mockResolvedValue(undefined);
  });

  it('upsertPublicProfile creates profile on first sign-in and strips email', async () => {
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

  it('upsertPublicProfile preserves customized existing profile on refresh', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => true });

    await upsertPublicProfile({
      uid: 'u1',
      displayName: 'Auth Fallback',
      photoURL: null,
    });

    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('updateUserProfileDetails saves data-URL avatar to Firestore without sending data URL to Auth updateProfile', async () => {
    await expect(
      updateUserProfileDetails({ uid: 'u1', displayName: 'A', about: 'hi' })
    ).rejects.toThrow(/2 characters/i);

    await expect(
      updateUserProfileDetails({
        uid: 'u1',
        displayName: 'Alice',
        about: 'x'.repeat(141),
      })
    ).rejects.toThrow(/140/);

    mockGetDoc.mockResolvedValueOnce({ exists: () => true });
    await updateUserProfileDetails({
      uid: 'u1',
      displayName: '  Alice Wonder ',
      about: ' Building cool things ',
      photoURL: 'data:image/jpeg;base64,/9j/abc',
    });

    expect(mockUpdateProfile).toHaveBeenCalledWith(
      { uid: 'u1' },
      { displayName: 'Alice Wonder' }
    );
    const [, payload] = mockSetDoc.mock.calls[0];
    expect(payload).toEqual({
      uid: 'u1',
      displayName: 'Alice Wonder',
      displayNameLower: 'alice wonder',
      about: 'Building cool things',
      photoURL: 'data:image/jpeg;base64,/9j/abc',
    });
  });

  it('updateUserProfileDetails passes empty string to Auth updateProfile when clearing photoURL', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: () => true });
    await updateUserProfileDetails({
      uid: 'u1',
      displayName: 'Alice',
      about: 'No photo',
      photoURL: null,
    });

    expect(mockUpdateProfile).toHaveBeenCalledWith(
      { uid: 'u1' },
      {
        displayName: 'Alice',
        photoURL: '',
      }
    );
    const [, payload] = mockSetDoc.mock.calls[0];
    expect(payload.photoURL).toBeNull();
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
            about: 'Designer',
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
        about: 'Designer',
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
