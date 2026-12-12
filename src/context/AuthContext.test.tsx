import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { AuthProvider, useAuth } from './AuthContext';

const mockUpsertPublicProfile = vi.fn();
const mockInitUserPresence = vi.fn((..._args: unknown[]) => () => {});
const { mockAuthObj } = vi.hoisted(() => ({
  mockAuthObj: { currentUser: null as unknown },
}));
let authStateCb: ((user: unknown) => void) | null = null;

vi.mock('../lib/firebase', () => ({
  auth: mockAuthObj,
  googleProvider: {},
}));

vi.mock('../services/userService', () => ({
  upsertPublicProfile: (...args: unknown[]) => mockUpsertPublicProfile(...args),
}));

vi.mock('../services/presenceService', () => ({
  initUserPresence: (...args: unknown[]) => mockInitUserPresence(...args),
  setOfflinePresence: vi.fn(),
}));

const mockCreateUser = vi.fn();
const mockUpdateProfile = vi.fn();

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (user: unknown) => void) => {
    authStateCb = cb;
    cb(null);
    return () => {};
  },
  createUserWithEmailAndPassword: (...args: unknown[]) => mockCreateUser(...args),
  updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signOut: vi.fn(),
}));

describe('AuthContext signup ordering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthObj.currentUser = null;
    mockUpsertPublicProfile.mockResolvedValue(undefined);
  });

  it('defers exposing signed-up user until updateProfile and upsertPublicProfile finish and preserves User methods', async () => {
    const events: string[] = [];
    const fakeUser = {
      uid: 'u-new',
      displayName: null as string | null,
      photoURL: null,
      getIdToken: vi.fn(),
      reload: vi.fn(async () => {
        fakeUser.displayName = 'Alice';
      }),
    };

    mockCreateUser.mockImplementation(async () => {
      mockAuthObj.currentUser = fakeUser;
      // Simulate Firebase firing onAuthStateChanged immediately before updateProfile
      authStateCb?.(fakeUser);
      return { user: fakeUser };
    });

    mockUpdateProfile.mockImplementation(async () => {
      events.push('updateProfile');
    });

    mockUpsertPublicProfile.mockImplementation(async (arg: { displayName: string }) => {
      events.push(`upsert:${arg.displayName}`);
    });

    function Harness() {
      const { user, signup } = useAuth();
      useEffect(() => {
        if (user) {
          events.push(`userExposed:${user.displayName}:${typeof user.getIdToken}`);
        }
      }, [user]);

      return (
        <button type="button" onClick={() => void signup('Alice', 'a@b.com', '123456')}>
          Run Signup
        </button>
      );
    }

    render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    screen.getByRole('button', { name: 'Run Signup' }).click();

    await waitFor(() => {
      expect(events).toContain('userExposed:Alice:function');
    });

    expect(events).toEqual([
      'updateProfile',
      'upsert:Alice',
      'userExposed:Alice:function',
    ]);
  });
});
