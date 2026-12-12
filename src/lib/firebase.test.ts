import { describe, it, expect } from 'vitest';
import { validateFirebaseEnv } from './firebase';

describe('validateFirebaseEnv', () => {
  it('returns false when required keys are missing or empty', () => {
    expect(validateFirebaseEnv({})).toBe(false);
    expect(validateFirebaseEnv({ VITE_FIREBASE_API_KEY: 'abc' })).toBe(false);
    expect(
      validateFirebaseEnv({
        VITE_FIREBASE_API_KEY: 'your_api_key',
        VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
        VITE_FIREBASE_DATABASE_URL: 'https://app-default-rtdb.firebaseio.com',
        VITE_FIREBASE_PROJECT_ID: 'app',
        VITE_FIREBASE_STORAGE_BUCKET: 'app.appspot.com',
        VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
        VITE_FIREBASE_APP_ID: '1:123:web:abc',
      })
    ).toBe(false);
  });

  it('returns true when all required VITE_FIREBASE_* keys are populated', () => {
    expect(
      validateFirebaseEnv({
        VITE_FIREBASE_API_KEY: 'key',
        VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
        VITE_FIREBASE_DATABASE_URL: 'https://app-default-rtdb.firebaseio.com',
        VITE_FIREBASE_PROJECT_ID: 'app',
        VITE_FIREBASE_STORAGE_BUCKET: 'app.appspot.com',
        VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
        VITE_FIREBASE_APP_ID: '1:123:web:abc',
      })
    ).toBe(true);
  });
});
