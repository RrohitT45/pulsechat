# WhatsApp-Style Real-Time Chat App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a responsive, frontend-only WhatsApp Web–style 1:1 real-time chat application using React (Vite), Tailwind CSS, and Firebase (Auth, Firestore, Realtime Database), with strict security rules, setup README, and live two-account verification.

**Architecture:** Deterministic 1:1 chat IDs (`minUid_maxUid`) under Firestore `/chats/{chatId}` prevent duplicate threads without a backend and allow Firestore and RTDB rules to verify membership from the chat ID and sorted `participants` array. Public profiles in `/users/{uid}` explicitly omit email addresses, while Firebase RTDB handles `/status/{uid}` presence (`onDisconnect()`) and `/typing/{chatId}/{uid}` typing indicators.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), `firebase` v11+ (Auth, Firestore, Realtime Database), `react-router-dom`, `lucide-react`, `emoji-picker-react`, Vitest + React Testing Library + jsdom, Playwright (for live two-account verification).

**Spec:** [2026-12-12-whatsapp-chat-design.md](file:///Users/rohitkumar/Downloads/Chat%20app%20interface/docs/superpowers/specs/2026-12-12-whatsapp-chat-design.md)

## Global Constraints
- Frontend-only: React (Vite), Tailwind CSS, and Firebase Web SDK only; no custom backend server and no chatbot/AI features.
- Firebase config must live in `.env` (`VITE_FIREBASE_*`); `.env` is gitignored and `.env.example` is committed.
- Users' email addresses must never be written to `/users/{uid}` or displayed to other users.
- Firestore queries must require zero manual composite indexes (`where('participants', 'array-contains', uid)` sorted client-side; `displayNameLower` prefix search).
- Responsive layout: mobile (`< 768px`) shows chat list first and opens selected chat full-screen; desktop (`>= 768px`) shows split pane.
- Dark and light mode persisted in `localStorage` and toggled via `.dark` on `document.documentElement`.

## Review Focus
- Auth hydration on refresh: `ProtectedRoute` and `PublicOnlyRoute` must wait for `onAuthStateChanged` (`loading === true` renders spinner) rather than redirecting prematurely on initial load.
- Missing `.env` Firebase config: render a friendly configuration notice instead of crashing on module import when `VITE_FIREBASE_*` values are absent.
- First-message race & rule compliance: `sendMessage` must create `/chats/{chatId}` with sorted `participants` (`uid0 < uid1`) on first message and update `lastMessage*` + `unreadCounts[recipientId]` without violating Firestore `create` vs `update` rules.
- Read receipts on background tabs: mark incoming messages (`senderId !== myUid && readAt === null`) as read only when `document.visibilityState === 'visible'` (and re-run on `visibilitychange` / `focus`), chunking `writeBatch` calls at <= 450 operations.
- Presence & typing cleanup on logout or chat switch: clear `/typing/{chatId}/{myUid}` and set `/status/{myUid}` offline *before* calling `signOut(auth)` so RTDB security rules allow the write.

---

## File Structure
- `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css` — Vite, React, TS, Tailwind v4, and Vitest setup.
- `.gitignore`, `.env.example` — Environment template and ignore rules.
- `firestore.rules`, `database.rules.json` — Production Firebase security rules.
- `README.md` — Firebase project setup, rules deployment, `.env` instructions, and two-account testing guide.
- `src/types/chat.ts` — Shared TypeScript interfaces (`UserProfile`, `ChatThread`, `ChatMessage`, `PresenceStatus`).
- `src/lib/firebase.ts` — Env validation (`isFirebaseConfigured`) and Firebase service initialization.
- `src/lib/chatUtils.ts` — Deterministic chat ID, timestamp/last-seen formatting, initials/avatar color, auth error mapping.
- `src/context/ThemeContext.tsx` — Light/dark state synced to `localStorage` and `<html>.classList`.
- `src/context/AuthContext.tsx` — Persistent Auth state, signup, login, Google login, password reset, and clean logout.
- `src/services/userService.ts` — Public profile upsert (no email), prefix user search, profile subscription.
- `src/services/chatService.ts` — Chat list subscription, message subscription, send message, batched read receipts.
- `src/services/presenceService.ts` — RTDB `.info/connected` presence with `onDisconnect()` and per-chat typing indicator.
- `src/components/Avatar.tsx`, `src/components/ThemeToggle.tsx`, `src/components/ProtectedRoute.tsx`, `src/components/PublicOnlyRoute.tsx` — Shared UI and route guards.
- `src/components/UserProfileBar.tsx`, `src/components/UserSearch.tsx`, `src/components/ChatList.tsx`, `src/components/Sidebar.tsx` — Left sidebar components.
- `src/components/ChatHeader.tsx`, `src/components/MessageBubble.tsx`, `src/components/MessageList.tsx`, `src/components/MessageInput.tsx`, `src/components/ChatWindow.tsx` — Active chat pane components.
- `src/pages/SignUpPage.tsx`, `src/pages/LoginPage.tsx`, `src/pages/ChatPage.tsx` — Screen pages.
- `src/App.tsx`, `src/main.tsx` — Router and provider root.

---

### Task 1: Project Scaffolding, Tailwind v4 Dark Mode, Test Runner & Firebase Config Guard

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css`, `.gitignore`, `.env.example`
- Create: `src/lib/firebase.ts`
- Test: `src/lib/firebase.test.ts`

**Interfaces:**
- Produces in `src/lib/firebase.ts`:
  - `validateFirebaseEnv(env: Record<string, string | undefined>): boolean`
  - `isFirebaseConfigured: boolean`
  - `auth: Auth | null`, `db: Firestore | null`, `rtdb: Database | null`, `googleProvider: GoogleAuthProvider | null`

- [ ] **Step 1: Initialize git repo and scaffold Vite + React + TS project dependencies**

Create `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css`, `.gitignore`, `.env.example` and install runtime + dev dependencies (`react`, `react-dom`, `react-router-dom`, `firebase`, `lucide-react`, `emoji-picker-react`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `typescript`, `@vitejs/plugin-react`).
In `src/index.css`, include `@import "tailwindcss";` and `@custom-variant dark (&:where(.dark, .dark *));`.

- [ ] **Step 2: Write failing test for Firebase env validation**

Create `src/lib/firebase.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { validateFirebaseEnv } from './firebase';

describe('validateFirebaseEnv', () => {
  it('returns false when required keys are missing or empty', () => {
    expect(validateFirebaseEnv({})).toBe(false);
    expect(validateFirebaseEnv({ VITE_FIREBASE_API_KEY: 'abc' })).toBe(false);
  });

  it('returns true when all required VITE_FIREBASE_* keys are populated', () => {
    expect(validateFirebaseEnv({
      VITE_FIREBASE_API_KEY: 'key',
      VITE_FIREBASE_AUTH_DOMAIN: 'app.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'https://app-default-rtdb.firebaseio.com',
      VITE_FIREBASE_PROJECT_ID: 'app',
      VITE_FIREBASE_STORAGE_BUCKET: 'app.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
      VITE_FIREBASE_APP_ID: '1:123:web:abc',
    })).toBe(true);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/lib/firebase.test.ts`
Expected: FAIL (`Cannot find module './firebase'`).

- [ ] **Step 4: Implement `src/lib/firebase.ts`**

Export `validateFirebaseEnv(env)` checking all 7 `VITE_FIREBASE_*` keys are non-empty strings (and not placeholder `"your_..."` defaults). When `isFirebaseConfigured` is true, initialize `initializeApp`, `getAuth`, `getFirestore`, `getDatabase`, and `GoogleAuthProvider`; otherwise export `null` safely so tests and unconfigured UI render cleanly without crashing.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/firebase.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold Vite React Tailwind project and Firebase env guard"
```

---

### Task 2: Pure Chat & Auth Utilities

**Files:**
- Create: `src/lib/chatUtils.ts`
- Test: `src/lib/chatUtils.test.ts`

**Interfaces:**
- Produces in `src/lib/chatUtils.ts`:
  - `getSortedParticipants(uidA: string, uidB: string): [string, string]`
  - `getChatId(uidA: string, uidB: string): string`
  - `getOtherParticipant(participants: string[], myUid: string): string | null`
  - `formatChatTimestamp(ts: Date | number | null, now?: Date): string`
  - `formatMessageTime(ts: Date | number | null): string`
  - `formatDateDivider(ts: Date | number, now?: Date): string`
  - `formatLastSeen(ts: number | null, now?: Date): string`
  - `getInitials(name: string): string`
  - `getAvatarColor(uid: string): string`
  - `mapAuthError(err: unknown): string`

- [ ] **Step 1: Write failing tests in `src/lib/chatUtils.test.ts`**

Test:
- `getChatId('userB', 'userA') === 'userA_userB'` and `getChatId('userA', 'userB') === 'userA_userB'`
- `getChatId('same', 'same')` throws an error
- `getOtherParticipant(['u1', 'u2'], 'u1') === 'u2'`
- `formatChatTimestamp` returns `HH:mm` for today, `'Yesterday'` for yesterday, and `MMM d` for older dates
- `formatDateDivider` returns `'Today'`, `'Yesterday'`, and `'MMM d, yyyy'`
- `formatLastSeen` handles null (`'Offline'`), today (`'Last seen today at ...'`), yesterday, and older dates
- `getInitials('Alice Bob') === 'AB'` and single-word `'Alice' === 'A'`
- `mapAuthError({ code: 'auth/invalid-credential' })` returns a user-friendly string (no raw Firebase jargon)

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/chatUtils.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/chatUtils.ts`**

Implement all exported helpers cleanly with zero external date library dependencies (using `Intl.DateTimeFormat`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/chatUtils.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/chatUtils.ts src/lib/chatUtils.test.ts && git commit -m "feat: add deterministic chat ID and formatting utilities"
```

---

### Task 3: Firebase Security Rules & Setup README

**Files:**
- Create: `firestore.rules`, `database.rules.json`, `README.md`
- Test: `src/lib/rulesValidation.test.ts`

**Interfaces:**
- Produces deployable `firestore.rules` and `database.rules.json` matching the spec's security invariants, plus `README.md` documenting Firebase Console setup and two-account testing.

- [ ] **Step 1: Write failing validation test `src/lib/rulesValidation.test.ts`**

Assert that:
- `database.rules.json` parses as valid JSON, contains `/status/$uid` and `/typing/$chatId/$uid` rules restricting writes to `auth.uid === $uid` and typing reads/writes to `$chatId` participants.
- `firestore.rules` contains `/users/{userId}` blocking `'email' in request.resource.data`, `/chats/{chatId}` enforcing sorted `participants[0] < participants[1]` and `chatId == participants[0] + '_' + participants[1]`, and `/messages/{messageId}` enforcing `senderId == request.auth.uid` on create and `affectedKeys().hasOnly(['readAt'])` on update.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/rulesValidation.test.ts`
Expected: FAIL (`ENOENT`).

- [ ] **Step 3: Create `firestore.rules`, `database.rules.json`, and `README.md`**

Write the exact security rules from the spec and a thorough, clear `README.md` covering:
1. Creating a Firebase project
2. Enabling Email/Password & Google Sign-In
3. Creating Firestore Database and Realtime Database
4. Applying `firestore.rules` and `database.rules.json` (both via Firebase Console paste and Firebase CLI)
5. Copying `.env.example` to `.env` and filling `VITE_FIREBASE_*`
6. Running `npm install && npm run dev` and testing two accounts in normal + incognito windows.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/rulesValidation.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add firestore.rules database.rules.json README.md src/lib/rulesValidation.test.ts && git commit -m "docs: add Firebase security rules and setup README"
```

---

### Task 4: Theme Context & Shared UI Primitives (`ThemeToggle`, `Avatar`)

**Files:**
- Create: `src/context/ThemeContext.tsx`, `src/components/ThemeToggle.tsx`, `src/components/Avatar.tsx`
- Test: `src/context/ThemeContext.test.tsx`, `src/components/Avatar.test.tsx`

**Interfaces:**
- Produces:
  - `ThemeProvider`, `useTheme(): { theme: 'light' | 'dark'; toggleTheme: () => void }`
  - `ThemeToggle()`
  - `Avatar({ uid: string; name: string; photoURL?: string | null; isOnline?: boolean; size?: 'sm' | 'md' | 'lg' })`

- [ ] **Step 1: Write failing tests for `ThemeContext` and `Avatar`**

In `src/context/ThemeContext.test.tsx`, test reading initial theme from `localStorage`, toggling `light` <-> `dark`, persisting to `localStorage`, and adding/removing `.dark` class on `document.documentElement`.
In `src/components/Avatar.test.tsx`, test rendering initials when `photoURL` is null, rendering `<img>` when `photoURL` is provided, and rendering the online indicator dot when `isOnline` is true.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/context/ThemeContext.test.tsx src/components/Avatar.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ThemeContext.tsx`, `ThemeToggle.tsx`, and `Avatar.tsx`**

Use `getInitials` and `getAvatarColor` from `src/lib/chatUtils.ts` in `Avatar.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/context/ThemeContext.test.tsx src/components/Avatar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/context/ThemeContext.tsx src/components/ThemeToggle.tsx src/components/Avatar.tsx src/context/ThemeContext.test.tsx src/components/Avatar.test.tsx && git commit -m "feat: add dark/light theme context and Avatar component"
```

---

### Task 5: Firebase Domain Services (`userService`, `chatService`, `presenceService`)

**Files:**
- Create: `src/types/chat.ts`, `src/services/userService.ts`, `src/services/chatService.ts`, `src/services/presenceService.ts`
- Test: `src/services/userService.test.ts`, `src/services/chatService.test.ts`

**Interfaces:**
- Consumes: `src/lib/firebase.ts`, `src/lib/chatUtils.ts`
- Produces:
  - `src/types/chat.ts`: `UserProfile`, `ChatThread`, `ChatMessage`, `PresenceStatus`
  - `src/services/userService.ts`:
    - `upsertPublicProfile(user: { uid: string; displayName: string; photoURL?: string | null }): Promise<void>`
    - `searchUsersByName(searchTerm: string, excludeUid: string): Promise<UserProfile[]>`
    - `subscribeToUserProfile(uid: string, onChange: (profile: UserProfile | null) => void): Unsubscribe`
  - `src/services/chatService.ts`:
    - `subscribeToUserChats(myUid: string, onChange: (chats: ChatThread[]) => void): Unsubscribe`
    - `subscribeToMessages(chatId: string, onChange: (messages: ChatMessage[]) => void): Unsubscribe`
    - `sendMessage(params: { senderId: string; recipientId: string; text: string }): Promise<void>`
    - `markMessagesAsRead(params: { chatId: string; myUid: string; messages: ChatMessage[] }): Promise<void>`
  - `src/services/presenceService.ts`:
    - `initUserPresence(uid: string): () => void`
    - `setOfflinePresence(uid: string): Promise<void>`
    - `subscribeToPresence(uid: string, onChange: (status: PresenceStatus) => void): () => void`
    - `setTypingStatus(chatId: string, uid: string, isTyping: boolean): Promise<void>`
    - `subscribeToTyping(chatId: string, otherUid: string, onChange: (isTyping: boolean) => void): () => void`

- [ ] **Step 1: Write failing unit tests for `userService` and `chatService`**

Mock `firebase/firestore` in `src/services/userService.test.ts` and `src/services/chatService.test.ts`:
- Verify `upsertPublicProfile` calls `setDoc` with `uid`, `displayName`, `displayNameLower`, `photoURL` and NEVER includes an `email` property even if passed on the input object.
- Verify `searchUsersByName` excludes `excludeUid` and returns matching profiles without `email`.
- Verify `sendMessage` rejects blank text, creates/updates `/chats/{minUid_maxUid}` with sorted `participants`, writes message with `senderId` and `readAt: null`, and increments `unreadCounts.{recipientId}`.
- Verify `markMessagesAsRead` only updates messages where `senderId !== myUid && readAt === null` and resets `unreadCounts.{myUid}` to `0` (and skips batch commit when nothing is unread and unread count is 0, or resets unread count cleanly).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/services/userService.test.ts src/services/chatService.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `src/types/chat.ts`, `userService.ts`, `chatService.ts`, and `presenceService.ts`**

Key details:
- In `sendMessage`: check `getDoc(chatRef)` or use `setDoc(chatRef, ..., { merge: true })` carefully so Firestore `create` rule (`participants: [p0, p1]`, `p0 < p1`, `unreadCounts: { [p0]: 0, [p1]: 0 }`) passes on first message and `update` rule (`participants == resource.data.participants`, `increment(1)` on recipient) passes on subsequent messages. Specifically: if `!chatSnap.exists()`, `setDoc(chatRef, { participants, lastMessage: trimmed, lastMessageAt: serverTimestamp(), lastMessageSenderId: senderId, unreadCounts: { [senderId]: 0, [recipientId]: 1 } })`, else `updateDoc(chatRef, { lastMessage: trimmed, lastMessageAt: serverTimestamp(), lastMessageSenderId: senderId, [`unreadCounts.${recipientId}`]: increment(1) })` — then `addDoc` to `messages`! (Or batch `setDoc`/`updateDoc` + new `doc(messagesCol)` in a single `writeBatch`? Wait: in Firestore rules, `get(/databases/.../chats/$(chatId))` in `messages` `allow create` uses `getAfter` vs `get`! **CRITICAL CATCH:** In Firestore Security Rules, `get()` on a parent document inside the SAME `writeBatch` reads the state *before* the batch, which fails if the chat doc didn't exist yet! Doing `await setDoc(chatRef, ...)` / `updateDoc(chatRef, ...)` *first*, and then `await addDoc(messagesCol, ...)` guarantees `chats/$(chatId)` exists when `messages` rule calls `get(...)`! Document this in a brief comment!)
- In `markMessagesAsRead`: chunk batches in slices of 450 updates if needed.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/services/userService.test.ts src/services/chatService.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/types/chat.ts src/services/ src/services/*.test.ts && git commit -m "feat: add Firestore user/chat services and RTDB presence service"
```

---

### Task 6: Auth Context, Route Guards, Sign Up & Log In Screens

**Files:**
- Create: `src/context/AuthContext.tsx`, `src/components/ProtectedRoute.tsx`, `src/components/PublicOnlyRoute.tsx`, `src/pages/SignUpPage.tsx`, `src/pages/LoginPage.tsx`, `src/App.tsx`, `src/main.tsx`
- Test: `src/pages/AuthPages.test.tsx`, `src/components/ProtectedRoute.test.tsx`

**Interfaces:**
- Consumes: `src/lib/firebase.ts`, `src/services/userService.ts`, `src/services/presenceService.ts`, `src/context/ThemeContext.tsx`
- Produces:
  - `AuthProvider`, `useAuth()` exposing `{ user, loading, signup, login, loginWithGoogle, resetPassword, logout, registerActiveTypingCleanup }`

- [ ] **Step 1: Write failing tests for Route Guards and Auth Pages**

- `src/components/ProtectedRoute.test.tsx`:
  - Renders loading spinner when `loading === true`.
  - Redirects to `/login` when `loading === false && user === null`.
  - Renders children when `user !== null`.
- `src/pages/AuthPages.test.tsx`:
  - `SignUpPage`: validates mismatched passwords, short password (< 6), empty name, and calls `signup(name, email, password)` on valid submission.
  - `LoginPage`: renders Email, Password, "Continue with Google", and "Forgot password?" trigger; clicking "Forgot password?" reveals email reset form and calls `resetPassword(email)`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/ProtectedRoute.test.tsx src/pages/AuthPages.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `AuthContext.tsx`, `ProtectedRoute.tsx`, `PublicOnlyRoute.tsx`, `SignUpPage.tsx`, `LoginPage.tsx`, `App.tsx`, `main.tsx`**

Ensure `logout()` invokes any registered active typing cleanup + `setOfflinePresence(user.uid)` *before* `signOut(auth)`, and `App.tsx` displays a helpful `.env` setup screen when `isFirebaseConfigured` is false.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/ProtectedRoute.test.tsx src/pages/AuthPages.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/context/AuthContext.tsx src/components/ProtectedRoute.tsx src/components/PublicOnlyRoute.tsx src/pages/SignUpPage.tsx src/pages/LoginPage.tsx src/App.tsx src/main.tsx src/pages/AuthPages.test.tsx src/components/ProtectedRoute.test.tsx && git commit -m "feat: add AuthContext, protected routes, SignUp and Login pages"
```

---

### Task 7: Chat Screen — Left Sidebar (`UserProfileBar`, `UserSearch`, `ChatList`, `Sidebar`)

**Files:**
- Create: `src/components/UserProfileBar.tsx`, `src/components/UserSearch.tsx`, `src/components/ChatList.tsx`, `src/components/Sidebar.tsx`
- Test: `src/components/Sidebar.test.tsx`

**Interfaces:**
- Consumes: `src/components/Avatar.tsx`, `src/components/ThemeToggle.tsx`, `src/services/userService.ts`, `src/services/presenceService.ts`, `src/lib/chatUtils.ts`
- Produces:
  - `Sidebar({ myUid, myName, myPhotoURL, chats, activeChatId, onSelectUser, onSelectChat, onLogout })`

- [ ] **Step 1: Write failing tests in `src/components/Sidebar.test.tsx`**

Test:
- Displays current user's displayName without ever rendering an email address.
- Renders chat items with peer name, `"You: "` prefix when `lastMessageSenderId === myUid`, formatted timestamp, and unread count badge when `unreadCounts[myUid] > 0` (hidden when `0`).
- Typing into search triggers `searchUsersByName`, renders matching users (no email), and clicking a user invokes `onSelectUser(profile)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/Sidebar.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `UserProfileBar.tsx`, `UserSearch.tsx`, `ChatList.tsx`, and `Sidebar.tsx`**

Include live RTDB online status dots on each chat row by subscribing to peer presence.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/Sidebar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/UserProfileBar.tsx src/components/UserSearch.tsx src/components/ChatList.tsx src/components/Sidebar.tsx src/components/Sidebar.test.tsx && git commit -m "feat: add chat sidebar with profile bar, user search, and chat list"
```

---

### Task 8: Chat Screen — Right Chat Pane & Responsive `ChatPage`

**Files:**
- Create: `src/components/ChatHeader.tsx`, `src/components/MessageBubble.tsx`, `src/components/MessageList.tsx`, `src/components/MessageInput.tsx`, `src/components/ChatWindow.tsx`, `src/pages/ChatPage.tsx`
- Modify: `src/App.tsx` (replace placeholder `/` route with `ChatPage`)
- Test: `src/pages/ChatPage.test.tsx`

**Interfaces:**
- Consumes: `src/components/Sidebar.tsx`, `src/services/chatService.ts`, `src/services/presenceService.ts`, `src/services/userService.ts`, `src/context/AuthContext.tsx`, `src/context/ThemeContext.tsx`
- Produces:
  - Complete `/`-route `ChatPage` with mobile list-first / full-screen active chat behavior and desktop split pane.

- [ ] **Step 1: Write failing tests in `src/pages/ChatPage.test.tsx`**

Test:
- Renders empty-state prompt when no chat is selected (and hides right pane on mobile via responsive classes when no chat selected; shows back button inside header when chat is selected).
- Renders peer header with `"Online"`, `"typing..."`, or `"Last seen ..."` based on RTDB status/typing.
- Renders own messages on the right with single check (`aria-label="Sent"`) when `readAt === null` and double check (`aria-label="Read"`) when `readAt !== null`, and peer messages on the left without ticks.
- Calls `markMessagesAsRead` when chat is open with unread incoming messages and document is visible.
- Toggles emoji picker button and sends trimmed message on Enter / Send button click.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/pages/ChatPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ChatHeader.tsx`, `MessageBubble.tsx`, `MessageList.tsx`, `MessageInput.tsx`, `ChatWindow.tsx`, `ChatPage.tsx`, and wire `ChatPage` in `src/App.tsx`**

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/pages/ChatPage.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/ChatHeader.tsx src/components/MessageBubble.tsx src/components/MessageList.tsx src/components/MessageInput.tsx src/components/ChatWindow.tsx src/pages/ChatPage.tsx src/App.tsx src/pages/ChatPage.test.tsx && git commit -m "feat: add active chat pane, message ticks, emoji input, and responsive ChatPage"
```

---

### Task 9: Full Verification & Live Two-Account E2E Test

**Files:**
- Create (optional E2E test script if Playwright used): `e2e/two-account-chat.spec.ts` (or run via Playwright script against `npm run dev`)

- [ ] **Step 1: Run full Vitest suite and TypeScript / Vite production build**

Run: `npx vitest run && npm run build`
Expected: All unit & component tests PASS; `npm run build` exits 0 with `dist/` output.

- [ ] **Step 2: Live Firebase `.env` & Security Rules Readiness**

Check `.env` exists and has all `VITE_FIREBASE_*` keys populated, and confirm `firestore.rules` + `database.rules.json` are deployed in the user's Firebase project.

- [ ] **Step 3: Live Two-Account End-to-End Verification**

Launch `npm run dev`, open two separate browser contexts (Account A and Account B), and verify end-to-end:
- Sign up / log in two distinct accounts, confirm session persists on page reload.
- Account A searches for Account B (no email visible anywhere), opens chat, sees Account B's `Online` status.
- Account A types -> Account B sees `typing...`; Account A sends message -> Account A sees `✓` (sent) and Account B sees unread badge `1`.
- Account B opens chat -> unread badge clears to `0`, Account A's message updates to `✓✓` (read).
- Toggle dark/light mode, check mobile viewport (`375x812`) list-first -> full-screen chat + back button, and test logout (status switches to offline / last seen and route returns to `/login`).

- [ ] **Step 4: Final Commit**

```bash
git add -A && git commit -m "test: verify full test suite, build, and two-account live chat"
```
