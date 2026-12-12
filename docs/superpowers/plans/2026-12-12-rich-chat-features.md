# PulseChat Rich Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add message edit & soft-delete, user Profile/About + profile picture management, and image/file attachments (via Firebase Storage) to PulseChat.

**Architecture:** Extends the existing React + Vite + Tailwind v4 + Firebase architecture with `firebase/storage` (`storage.rules`) for avatars (<= 5 MB) and chat attachments (<= 10 MB), updates `firestore.rules` with backward-compatible sender edit/soft-delete and profile `about` rules, and adds `ProfileModal`, `ContactInfoModal`, bubble edit/delete controls, and attachment previews.

**Tech Stack:** React 19, TypeScript, Tailwind CSS v4, Firebase Auth/Firestore/RTDB/Storage, `lucide-react`, Vitest + React Testing Library.

**Spec:** [2026-12-12-rich-chat-features-design.md](file:///Users/rohitkumar/Downloads/Chat%20app%20interface/docs/superpowers/specs/2026-12-12-rich-chat-features-design.md)

## Global Constraints
- Zero custom backend server and zero chatbot/AI features.
- Keep existing `.env` `VITE_FIREBASE_*` keys unchanged; `getStorage(app)` uses `VITE_FIREBASE_STORAGE_BUCKET`.
- Never store or expose user `email` in `/users/{uid}` or Contact Info.
- Backward-compatible with existing `/users` docs lacking `about` and existing `/messages` docs lacking `editedAt`, `deletedAt`, or `attachment`.

## Review Focus
- Backward-compatible Firestore rules: existing message docs without `deletedAt` must pass `(!('deletedAt' in resource.data) || resource.data.deletedAt == null)` without throwing undefined-property rule errors.
- Attachment + caption error recovery: if `uploadChatAttachment` or `sendMessage` fails, preserve pending text and attachment in `MessageInput` and show inline alert without silent loss.
- Edit/delete on latest message: updating `chats/{chatId}.lastMessage` when editing or deleting the latest message must not break when an older message is edited/deleted.
- Profile updates reflecting immediately in UI: updating displayName/about/photoURL in `ProfileModal` must refresh `UserProfileBar` and Firestore `/users/{uid}` immediately without requiring a page reload.
- Mobile touch accessibility: Edit/Delete controls on own messages must be reachable on mobile viewports without hover-only invisibility.

---

### Task 1: Security Rules, Storage Init, Types & README

**Files:**
- Modify: `firestore.rules`, `README.md`, `src/lib/firebase.ts`, `src/types/chat.ts`, `src/lib/rulesValidation.test.ts`
- Create: `storage.rules`

**Interfaces:**
- Produces in `src/lib/firebase.ts`: `storage: FirebaseStorage | null`
- Produces in `src/types/chat.ts`: `MessageAttachment`, `UserProfile.about`, `ChatMessage.attachment`, `ChatMessage.editedAt`, `ChatMessage.deletedAt`

- [ ] **Step 1: Update `src/lib/rulesValidation.test.ts` with failing tests for new `firestore.rules` and `storage.rules` invariants**
- [ ] **Step 2: Run `npx vitest run src/lib/rulesValidation.test.ts` to verify RED**
- [ ] **Step 3: Update `firestore.rules`, create `storage.rules`, update `README.md`, `src/lib/firebase.ts`, and `src/types/chat.ts`**
- [ ] **Step 4: Run `npx vitest run src/lib/rulesValidation.test.ts` to verify GREEN**
- [ ] **Step 5: Commit**

---

### Task 2: Storage, User, and Chat Domain Services

**Files:**
- Create: `src/services/storageService.ts`, `src/services/storageService.test.ts`
- Modify: `src/services/userService.ts`, `src/services/userService.test.ts`, `src/services/chatService.ts`, `src/services/chatService.test.ts`

**Interfaces:**
- Produces in `src/services/storageService.ts`: `AVATAR_MAX_BYTES`, `ATTACHMENT_MAX_BYTES`, `formatFileSize(bytes)`, `uploadAvatar(uid, file)`, `uploadChatAttachment(chatId, senderId, file)`, `deleteStorageObject(storagePath)`
- Produces in `src/services/userService.ts`: `updateUserProfileDetails({ uid, displayName, about, photoURL })`
- Produces in `src/services/chatService.ts`: extended `sendMessage({ senderId, recipientId, text, attachment })`, `editMessage({ chatId, messageId, newText, isLastMessage })`, `deleteMessage({ chatId, messageId, storagePath, isLastMessage })`

- [ ] **Step 1: Write failing tests in `storageService.test.ts`, `userService.test.ts`, and `chatService.test.ts`**
- [ ] **Step 2: Run service tests to verify RED**
- [ ] **Step 3: Implement `storageService.ts`, and update `userService.ts` and `chatService.ts`**
- [ ] **Step 4: Run service tests to verify GREEN**
- [ ] **Step 5: Commit**

---

### Task 3: User Profile & Contact Info Modals

**Files:**
- Create: `src/components/ProfileModal.tsx`, `src/components/ContactInfoModal.tsx`, `src/components/ProfileAndContactModals.test.tsx`
- Modify: `src/context/AuthContext.tsx`, `src/components/UserProfileBar.tsx`, `src/components/Sidebar.tsx`, `src/components/ChatHeader.tsx`, `src/components/ChatWindow.tsx`, `src/pages/ChatPage.tsx`

- [ ] **Step 1: Write failing component tests in `src/components/ProfileAndContactModals.test.tsx`**
- [ ] **Step 2: Run tests to verify RED**
- [ ] **Step 3: Implement `ProfileModal.tsx`, `ContactInfoModal.tsx`, and wire triggers in `UserProfileBar`, `Sidebar`, `ChatHeader`, `ChatWindow`, `ChatPage`, `AuthContext`**
- [ ] **Step 4: Run tests to verify GREEN**
- [ ] **Step 5: Commit**

---

### Task 4: Message Edit/Delete & Image/File Attachment UI

**Files:**
- Modify: `src/components/MessageBubble.tsx`, `src/components/MessageList.tsx`, `src/components/MessageInput.tsx`, `src/components/ChatWindow.tsx`, `src/pages/ChatPage.test.tsx`

- [ ] **Step 1: Add failing tests to `src/pages/ChatPage.test.tsx` for message editing, soft-deleting, image preview, file download card, and sending an attachment**
- [ ] **Step 2: Run `npx vitest run src/pages/ChatPage.test.tsx` to verify RED**
- [ ] **Step 3: Implement edit/delete controls & attachment rendering in `MessageBubble.tsx`, thread through `MessageList.tsx` & `ChatWindow.tsx`, and add attachment picker/preview/upload in `MessageInput.tsx`**
- [ ] **Step 4: Run `npx vitest run src/pages/ChatPage.test.tsx` to verify GREEN**
- [ ] **Step 5: Commit**

---

### Task 5: Full Suite, Build, Review & Vercel Redeploy

- [ ] **Step 1: Run `npx vitest run && npm run build`**
- [ ] **Step 2: Dispatch fresh `research` code review (`pro`) on the new commits (`920e204..HEAD`), fix any Critical/Important issues via TDD**
- [ ] **Step 3: Deploy updated build to Vercel (`pulsechat-live`) and verify live deployment**
