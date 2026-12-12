# WhatsApp-Style Real-Time Chat App — Design Spec

## Intent & Scope
Build a responsive, frontend-only real-time 1:1 chat web application modeled after WhatsApp Web using React (Vite), Tailwind CSS, and Firebase (Auth, Firestore, Realtime Database). Real users sign up or log in and chat with each other in real time with no custom backend server and no AI/chatbot features.

### Goals
- Instant 1:1 messaging with Firestore real-time listeners (`onSnapshot`).
- Real-time online/last-seen presence and per-chat typing indicators using Firebase Realtime Database (`onDisconnect()`).
- Sent (`✓`) and read (`✓✓`) message ticks plus per-user unread counts.
- Persistent authentication across page refreshes, Google Sign-In, password reset, and clean logout.
- Strict Firebase security rules: only the two participants can read/write a chat, users can only send messages as themselves, and user email addresses are never stored in public profiles or shown to other users.
- Clean, modern responsive UI (mobile list-first -> full-screen chat; desktop split-pane) with persisted light/dark mode.

### Non-Goals & Anti-Goals
- No group chats, media/file uploads, voice/video calls, or message editing/deletion.
- No custom backend server, Cloud Functions, or AI/bot integrations.
- Never expose user email addresses in Firestore `/users` documents or search results.

### Constraints
- Frontend-only: React (Vite), Tailwind CSS, Firebase Web SDK (`firebase/app`, `firebase/auth`, `firebase/firestore`, `firebase/database`).
- All Firebase keys stored in `.env` (`VITE_FIREBASE_*`), never hardcoded in source; `.env.example` committed, `.env` gitignored.
- Must work cleanly on a fresh Firebase project without requiring manual Firestore composite index setup.

---

## Approaches Considered

1. **Deterministic 1:1 Chat IDs (`minUid_maxUid`) + Public `/users` Directory + RTDB Presence/Typing (Selected)**
   - **Data model:** Public `/users/{uid}` stores only `uid`, `displayName`, `displayNameLower`, `photoURL`, `createdAt` (no `email`). Chats use deterministic IDs `sortedUid0_sortedUid1` under `/chats/{chatId}` with `participants`, `lastMessage`, `lastMessageAt`, `lastMessageSenderId`, and `unreadCounts`. Presence lives in RTDB `/status/{uid}` and typing in `/typing/{chatId}/{uid}`.
   - **Pros:** Zero duplicate 1:1 chats without a backend; security rules verify membership and enforce sorted `minUid_maxUid` invariants directly; RTDB `beginsWith`/`endsWith` rules can verify chat membership from `$chatId` without extra lookups.
   - **Cons:** Deterministic IDs are specific to 1:1 chats; adding group chats later would use auto-generated IDs alongside this scheme.

2. **Random Auto-ID Chat Documents + Query by `participants`**
   - **Trade-off:** Easier to extend to group chats, but without a backend two users initiating a chat simultaneously can create duplicate 1:1 documents, and RTDB rules cannot verify chat membership from `$chatId` alone.

3. **Firestore-Only Presence & Typing**
   - **Rejected:** Violates the requirement to use Firebase Realtime Database for presence/typing and lacks RTDB's native `onDisconnect()` hook for closed tabs.

---

## Architecture & Screens

### 1. Project Structure
- `src/lib/firebase.ts`: Initializes Firebase app, Auth (`browserLocalPersistence`), Firestore, and RTDB from `import.meta.env.VITE_FIREBASE_*`. Exposes `isFirebaseConfigured` flag so missing `.env` renders a clear setup notice instead of crashing silently.
- `src/context/AuthContext.tsx`: Subscribes to `onAuthStateChanged`, holds `user`, `loading`, and auth helpers (`signup`, `login`, `loginWithGoogle`, `resetPassword`, `logout`). Ensures `/users/{uid}` public profile exists on signup/Google login. On logout, clears RTDB presence/typing before calling `signOut`.
- `src/context/ThemeContext.tsx`: Manages `light` / `dark` mode in `localStorage` (`theme`) and toggles `.dark` on `document.documentElement`.
- `src/lib/chatUtils.ts`: Pure helpers (`getChatId(uidA, uidB)`, `getSortedParticipants(uidA, uidB)`, timestamp formatting, initials/avatar color helpers, Firebase error message mapping).
- `src/services/userService.ts`: Upsert public profile (explicitly omitting `email`), prefix search on `displayNameLower`, batch/single user profile subscription.
- `src/services/chatService.ts`: Subscribe to user's chats (`where('participants', 'array-contains', uid)` sorted client-side by `lastMessageAt` desc to avoid composite index requirements), subscribe to chat messages (`orderBy('createdAt', 'asc')`), send message (ensures chat doc exists, adds message, updates `lastMessage*` + `unreadCounts`), and mark incoming unread messages as read (`writeBatch` updating `readAt` and resetting `unreadCounts[myUid] = 0`).
- `src/services/presenceService.ts`: RTDB `.info/connected` listener updating `/status/{uid}` with `onDisconnect()` offline fallback; RTDB typing indicator helpers (`/typing/{chatId}/{uid}`) with `onDisconnect().remove()`.
- `src/pages/SignUpPage.tsx`, `src/pages/LoginPage.tsx`, `src/pages/ChatPage.tsx`: Three primary screens behind `react-router-dom` routes (`/signup`, `/login`, `/`) with `ProtectedRoute` and `PublicOnlyRoute` wrappers.
- `src/components/`: `Sidebar.tsx`, `UserProfileBar.tsx`, `UserSearch.tsx`, `ChatList.tsx`, `ChatWindow.tsx`, `ChatHeader.tsx`, `MessageList.tsx`, `MessageBubble.tsx`, `MessageInput.tsx`, `ThemeToggle.tsx`, `Avatar.tsx`.
- `firestore.rules`, `database.rules.json`, `.env.example`, `README.md`.

### 2. Screen Specifications
- **Sign Up (`/signup`)**:
  - Inputs: Name, Email, Password, Confirm Password.
  - Validation: Name trimmed >= 2 chars, valid email, password >= 6 chars, passwords match.
  - Link to `/login`.
- **Log In (`/login`)**:
  - Inputs: Email, Password.
  - "Continue with Google" button.
  - "Forgot password?" toggle/modal accepting an email and calling `sendPasswordResetEmail`.
  - Link to `/signup`.
- **Chat Screen (`/`)**:
  - Protected route: redirects to `/login` when signed out; shows centered spinner while auth state initializes.
  - **Desktop (`>= 768px`)**: Left sidebar (`w-80 lg:w-96`, border-right) + right chat pane (`flex-1`). Empty state shown when no chat is selected.
  - **Mobile (`< 768px`)**: Shows chat list full-screen when `activeChatId === null`; shows active chat full-screen when selected, with a Back button in the header returning to the list.
  - **Left Sidebar**:
    - My profile bar: Avatar, display name, dark/light theme toggle, logout button.
    - User search: Debounced input (250ms) querying `/users` where `displayNameLower` starts with query, excluding self. Selecting a user opens `/chats/{getChatId(myUid, otherUid)}` (without creating an empty chat doc in Firestore until the first message is sent, or creating on first message so empty chats don't clutter lists).
    - Chat list: Shows all chats containing `myUid`, sorted newest `lastMessageAt` first. Each item shows peer avatar, peer name, live green dot when peer is online, last message preview ("You: ..." if mine), short timestamp, and unread badge when `unreadCounts[myUid] > 0`.
  - **Right Side (Active Chat)**:
    - Header: Back button (mobile), peer avatar, peer `displayName`, status subtitle (`typing...` in emerald if peer is typing, else `Online`, else `Last seen <time>`, else `Offline`).
    - Message bubbles: Mine on right, theirs on left, grouped with date dividers (`Today`, `Yesterday`, `MMM d, yyyy`). Bubble displays text, timestamp (`HH:mm`), and tick status on my messages (`✓` when `readAt === null`, `✓✓` highlighted blue/cyan when `readAt !== null`).
    - Read sync: When `activeChatId` is open and document is visible, any message from peer with `readAt === null` triggers a batched read update (`readAt: serverTimestamp()`) and resets `unreadCounts[myUid]` to `0`.
    - Message input: Emoji picker button (`emoji-picker-react`, theme-synced, closes on Escape/outside click), auto-resizing textarea (`Enter` sends, `Shift+Enter` newline), and Send button. Typing updates RTDB `/typing/{chatId}/{myUid}` with a 2.5s inactivity timeout.

---

## Security Rules Design

### `firestore.rules`
- `/users/{userId}`:
  - `read`: `request.auth != null`
  - `create`, `update`: `request.auth != null && request.auth.uid == userId && !('email' in request.resource.data) && request.resource.data.uid == userId && request.resource.data.displayName is string && request.resource.data.displayNameLower is string`
  - `delete`: `false`
- `/chats/{chatId}`:
  - `read`: `request.auth != null && request.auth.uid in resource.data.participants`
  - `create`: `request.auth != null && request.resource.data.participants is list && request.resource.data.participants.size() == 2 && request.resource.data.participants[0] < request.resource.data.participants[1] && chatId == request.resource.data.participants[0] + '_' + request.resource.data.participants[1] && request.auth.uid in request.resource.data.participants`
  - `update`: `request.auth != null && request.auth.uid in resource.data.participants && request.resource.data.participants == resource.data.participants`
  - `delete`: `false`
- `/chats/{chatId}/messages/{messageId}`:
  - Helper `isParticipant()`: `request.auth != null && request.auth.uid in get(/databases/$(database)/documents/chats/$(chatId)).data.participants`
  - `read`: `isParticipant()`
  - `create`: `isParticipant() && request.resource.data.senderId == request.auth.uid && request.resource.data.text is string && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 4000 && request.resource.data.readAt == null`
  - `update`: `isParticipant() && resource.data.senderId != request.auth.uid && resource.data.readAt == null && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['readAt']) && request.resource.data.readAt != null`
  - `delete`: `false`

### `database.rules.json` (Realtime Database)
- `/status/$uid`:
  - `.read`: `auth != null`
  - `.write`: `auth != null && auth.uid === $uid`
- `/typing/$chatId`:
  - `.read`: `auth != null && ($chatId.beginsWith(auth.uid + '_') || $chatId.endsWith('_' + auth.uid))`
  - `$uid`: `.write`: `auth != null && auth.uid === $uid && ($chatId.beginsWith(auth.uid + '_') || $chatId.endsWith('_' + auth.uid))`

---

## Verification & Testing Strategy
1. **Unit & Component Tests (Vitest + React Testing Library)**:
   - `chatUtils` (deterministic chat ID ordering, timestamp formatting, error mapping).
   - Auth forms validation (SignUp password mismatch, short password, Login, Forgot password).
   - Responsive chat layout & theme toggle behavior, unread badge & tick rendering (`✓` vs `✓✓`).
2. **Production Build Check**:
   - `npm run build` passes with zero TypeScript or Vite bundling errors.
3. **Live Two-Account E2E Verification**:
   - Once the user populates `.env` with a live Firebase project (Auth + Firestore + RTDB + security rules), verify in two isolated browser contexts (e.g., Playwright):
     - Account A signs up, Account B signs up (or logs in).
     - Neither user sees the other's email.
     - Account A searches for Account B, sees online/typing status, sends message (`✓` -> `✓✓` when Account B opens chat), unread badge appears and clears on read, refresh keeps both logged in, logout sets status offline.
