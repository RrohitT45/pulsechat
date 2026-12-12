import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { upsertPublicProfile } from '../services/userService';
import {
  initUserPresence,
  setOfflinePresence,
} from '../services/presenceService';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signup: (name: string, email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  registerActiveTypingCleanup: (fn: (() => Promise<void>) | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const typingCleanupRef = useRef<(() => Promise<void>) | null>(null);
  const signingUpRef = useRef(false);

  const registerActiveTypingCleanup = useCallback(
    (fn: (() => Promise<void>) | null) => {
      typingCleanupRef.current = fn;
    },
    []
  );

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      // Defer exposing user state during email/password signup until displayName and
      // public profile have finished writing so /signup doesn't redirect prematurely.
      if (signingUpRef.current) return;

      setUser(nextUser);
      setLoading(false);

      if (nextUser) {
        const fallbackName = nextUser.displayName?.trim() || 'User';
        void upsertPublicProfile({
          uid: nextUser.uid,
          displayName: fallbackName,
          photoURL: nextUser.photoURL,
        }).catch(() => {});
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user?.uid) return;
    return initUserPresence(user.uid);
  }, [user?.uid]);

  const signup = async (name: string, email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured.');
    const trimmedName = name.trim();
    signingUpRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      await updateProfile(cred.user, { displayName: trimmedName });
      await cred.user.reload().catch(() => {});
      await upsertPublicProfile({
        uid: cred.user.uid,
        displayName: trimmedName,
        photoURL: cred.user.photoURL,
      });
      setUser(auth.currentUser ?? cred.user);
      setLoading(false);
    } finally {
      signingUpRef.current = false;
    }
  };

  const login = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured.');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const loginWithGoogle = async () => {
    if (!auth || !googleProvider) throw new Error('Firebase is not configured.');
    const cred = await signInWithPopup(auth, googleProvider);
    await upsertPublicProfile({
      uid: cred.user.uid,
      displayName: cred.user.displayName?.trim() || 'User',
      photoURL: cred.user.photoURL,
    });
  };

  const resetPassword = async (email: string) => {
    if (!auth) throw new Error('Firebase is not configured.');
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    if (!auth) return;
    if (typingCleanupRef.current) {
      await typingCleanupRef.current().catch(() => {});
      typingCleanupRef.current = null;
    }
    if (auth.currentUser) {
      await setOfflinePresence(auth.currentUser.uid).catch(() => {});
    }
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signup,
        login,
        loginWithGoogle,
        resetPassword,
        logout,
        registerActiveTypingCleanup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
