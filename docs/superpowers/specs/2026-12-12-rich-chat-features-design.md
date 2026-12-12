# PulseChat Rich Features — Design Spec (Edit/Delete, Profile/About, Images & Files)

## Intent & Scope
Extend the existing React (Vite) + Tailwind CSS + Firebase 1:1 chat app (`pulsechat-live`) with three user-requested capabilities while preserving zero custom backend servers, strict participant-only security, email privacy, dark/light mode, and responsive mobile/desktop layouts:
1. **Edit & delete sent messages** (sender-only, WhatsApp-style soft delete).
2. **User profile & About** (edit display name, About bio, and profile picture; view peer About info).
3. **Send images & files** (upload up to 10 MB via Firebase Storage with inline image previews and file download cards).

### Goals
- Senders can edit text of their own non-deleted messages (marked with `"edited"`) and soft-delete their own messages (shown as `"This message was deleted"`).
- Signed-in users can open their Profile drawer/modal to update `displayName`, `about` (max 140 chars), and profile photo (upload or remove), updating both Firebase Auth and `/users/{uid}`.
- Clicking a peer's header opens a Contact Info panel showing their avatar, `displayName`, `about`, and online/last-seen status (never email).
- Users can attach an image or file (up to 10 MB), preview/remove it before sending, add an optional caption, and view/download received images and files in chat bubbles.
- Strict `firestore.rules` and new `storage.rules` enforce sender ownership, participant-only chat/file access, and backward compatibility with existing Firestore message docs lacking `deletedAt`/`editedAt`/`attachment`.

### Non-Goals & Anti-Goals
- No message deletion/editing for other people's messages.
- No custom backend server, Cloud Functions, or AI features.
- Never expose user email addresses in `/users/{uid}` or Contact Info.

### Constraints
- Keep existing `.env` `VITE_FIREBASE_*` keys unchanged (no new required `.env` variables; `getStorage(app)` uses the existing `VITE_FIREBASE_STORAGE_BUCKET`).
- Backward compatibility: existing `/users` documents without `about` and existing `/messages` documents without `editedAt`, `deletedAt`, or `attachment` must work seamlessly in both UI and `firestore.rules`.
- Keep `npm test` (Vitest), `npm run build`, and `vercel.json` SPA routing green.

---

## Approach (Selected)

**Soft-Delete + Profile/Contact Info Drawers + Participant-Scoped Firebase Storage**
- **Message Edit & Soft-Delete:** Store `editedAt`, `deletedAt`, and `attachment` on `/chats/{chatId}/messages/{messageId}`. Soft-deleting sets `deletedAt: serverTimestamp()`, `text: ''`, `attachment: null`, and best-effort removes the Storage object if one existed. Why soft-delete over hard-delete: preserves thread history and keeps `chats/{chatId}.lastMessage` consistent without a backend function.
- **Profile & About:** `/users/{uid}` adds optional `about` (string, `<= 140` chars, UI fallback `"Hey there! I am using PulseChat."` when unset). Profile photos upload to Storage `avatars/{uid}/avatar` (max 5 MB, `image/*`), returning `getDownloadURL` saved to Firebase Auth `updateProfile` and `/users/{uid}`.
- **Images & Files:** Attachment picker in `MessageInput` accepts images and general files up to `10 MB` (`10 * 1024 * 1024` bytes), uploads to Storage `chats/{chatId}/{senderId}_{timestamp}_{safeName}`, and attaches `{ url, name, size, mimeType, kind: 'image' | 'file', storagePath }` to the message document.

---

## Architecture & Component Changes

### 1. Firebase Initialization & Types
- `src/lib/firebase.ts`: Initialize and export `storage: FirebaseStorage | null` via `getStorage(app)` when `isFirebaseConfigured` is true.
- `src/types/chat.ts`:
  - `UserProfile`: add optional `about?: string`.
  - `MessageAttachment`: `{ url: string; name: string; size: number; mimeType: string; kind: 'image' | 'file'; storagePath: string }`.
  - `ChatMessage`: add `attachment?: MessageAttachment | null`, `editedAt?: number | null`, `deletedAt?: number | null`.

### 2. Services
- `src/services/storageService.ts` (new):
  - `AVATAR_MAX_BYTES = 5 * 1024 * 1024` (5 MB, images only)
  - `ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024` (10 MB, any file)
  - `uploadAvatar(uid: string, file: File): Promise<string>` — validates image type & size, uploads to `avatars/${uid}/avatar`, returns download URL.
  - `uploadChatAttachment(chatId: string, senderId: string, file: File): Promise<MessageAttachment>` — validates size, classifies `kind` (`file.type.startsWith('image/') ? 'image' : 'file'`), uploads to `chats/${chatId}/${senderId}_${Date.now()}_${sanitizedName}`, returns metadata.
  - `deleteStorageObject(storagePath: string): Promise<void>` — best-effort cleanup on soft delete.
- `src/services/userService.ts`:
  - `upsertPublicProfile`: preserve `about` if not explicitly passed, or update `displayName`, `displayNameLower`, `photoURL`, and `about` (`<= 140` chars) when provided; still never store `email`.
  - `updateUserProfileDetails(params: { uid: string; displayName: string; about: string; photoURL?: string | null })`: validates trimmed name (`>= 2` chars) and `about` (`<= 140` chars), updates Firebase Auth (`updateProfile`) when `auth?.currentUser`, and writes `/users/{uid}`.
- `src/services/chatService.ts`:
  - `sendMessage(params: { senderId: string; recipientId: string; text: string; attachment?: MessageAttachment | null })`: requires non-empty `text` OR non-null `attachment`. Sets `lastMessage` preview (`trimmed || (attachment.kind === 'image' ? '📷 Photo' : '📎 ' + attachment.name)`). Writes `attachment: attachment ?? null, editedAt: null, deletedAt: null` on the message doc.
  - `editMessage(params: { chatId: string; messageId: string; newText: string; isLastMessage?: boolean })`: validates `1..4000` chars, updates message `text` and `editedAt: serverTimestamp()`, and if `isLastMessage` updates `chats/{chatId}.lastMessage`.
  - `deleteMessage(params: { chatId: string; messageId: string; storagePath?: string | null; isLastMessage?: boolean })`: updates message `{ text: '', attachment: null, deletedAt: serverTimestamp() }`, if `isLastMessage` updates `chats/{chatId}.lastMessage = 'This message was deleted'`, and best-effort calls `deleteStorageObject(storagePath)`.

### 3. UI Specifications
- **Profile Modal / Drawer (`src/components/ProfileModal.tsx`)**:
  - Opened by clicking your avatar/name in `UserProfileBar` (or an Edit Profile button).
  - Shows current avatar (with upload photo button + remove photo button), Display Name input, About textarea (140-char counter), Save button, loading/error states, and closes on Save/Cancel/Escape.
- **Contact Info Modal / Drawer (`src/components/ContactInfoModal.tsx`)**:
  - Opened by clicking the peer's avatar/name in `ChatHeader`.
  - Shows larger avatar, `displayName`, online/last-seen status, and `About` text (default `"Hey there! I am using PulseChat."` if empty). Never shows email.
- **Message Actions (`src/components/MessageBubble.tsx`, `src/components/MessageList.tsx`)**:
  - On non-deleted messages where `isMine === true`, display subtle action triggers (hover on desktop, always accessible via action button on touch/mobile) for **Edit** (shown when message has text) and **Delete** (with inline confirm `"Delete?"` / confirm button so accidental taps don't delete immediately).
  - **Edit mode:** Inline edit input inside/replacing bubble content with Save (`Enter`) and Cancel (`Escape`) buttons.
  - **Deleted state (`message.deletedAt != null`):** Muted italic bubble `"This message was deleted"` with timestamp (no edit/delete actions, no image/file).
  - **Image & File rendering:**
    - `attachment.kind === 'image'`: renders responsive rounded image (`max-h-64`, clickable to open full image preview modal or new tab), optional caption text below.
    - `attachment.kind === 'file'`: renders file card with file icon, filename, formatted size (KB/MB), and download link (`target="_blank" rel="noopener noreferrer"` / `download`).
- **Attachment Input (`src/components/MessageInput.tsx`)**:
  - Add Paperclip attachment button next to the emoji button opening `<input type="file" />`.
  - Shows pending attachment preview bar above the textarea (thumbnail for images, filename + size for files, and remove `×` button) plus upload progress/sending spinner.
  - Allows sending with attachment alone (empty text) or attachment + caption.

---

## Security Rules

### `firestore.rules`
- `/users/{userId}`:
  - `create, update`: allow optional `about` (`!('about' in request.resource.data) || (request.resource.data.about is string && request.resource.data.about.size() <= 140)`), optional `photoURL` (`!('photoURL' in request.resource.data) || request.resource.data.photoURL == null || request.resource.data.photoURL is string`), still forbidding `'email' in request.resource.data`.
- `/chats/{chatId}/messages/{messageId}`:
  - `create`: `isParticipant() && request.resource.data.senderId == request.auth.uid && request.resource.data.readAt == null && (!('deletedAt' in request.resource.data) || request.resource.data.deletedAt == null) && (!('editedAt' in request.resource.data) || request.resource.data.editedAt == null) && request.resource.data.text is string && request.resource.data.text.size() <= 4000 && (request.resource.data.text.size() > 0 || (request.resource.data.attachment is map && request.resource.data.attachment.url is string && request.resource.data.attachment.name is string && request.resource.data.attachment.size is int && request.resource.data.attachment.size > 0 && request.resource.data.attachment.size <= 10485760 && request.resource.data.attachment.kind in ['image', 'file']))`
  - `update`: allow ONE of:
    1. Recipient read receipt: `isParticipant() && resource.data.senderId != request.auth.uid && resource.data.readAt == null && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['readAt']) && request.resource.data.readAt != null`
    2. Sender edit: `isParticipant() && resource.data.senderId == request.auth.uid && (!('deletedAt' in resource.data) || resource.data.deletedAt == null) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['text', 'editedAt']) && request.resource.data.text is string && request.resource.data.text.size() > 0 && request.resource.data.text.size() <= 4000 && request.resource.data.editedAt != null`
    3. Sender soft-delete: `isParticipant() && resource.data.senderId == request.auth.uid && (!('deletedAt' in resource.data) || resource.data.deletedAt == null) && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['text', 'attachment', 'deletedAt']) && request.resource.data.text == '' && request.resource.data.attachment == null && request.resource.data.deletedAt != null`

### `storage.rules` (new)
- `/avatars/{userId}/{allPaths=**}`:
  - `allow read: if request.auth != null;`
  - `allow write: if request.auth != null && request.auth.uid == userId && request.resource.size <= 5 * 1024 * 1024 && request.resource.contentType.matches('image/.*');`
  - `allow delete: if request.auth != null && request.auth.uid == userId;`
- `/chats/{chatId}/{fileName}`:
  - Helper `isChatMember()`: `request.auth != null && (chatId.matches('^' + request.auth.uid + '_[^_]+$') || chatId.matches('^[^_]+_' + request.auth.uid + '$'))`
  - `allow read: if isChatMember();`
  - `allow write: if isChatMember() && fileName.matches('^' + request.auth.uid + '_.*') && request.resource.size <= 10 * 1024 * 1024;`
  - `allow delete: if isChatMember() && fileName.matches('^' + request.auth.uid + '_.*');`

---

## Verification & Testing Strategy
1. **Unit & Component Tests (Vitest + RTL):**
   - `storageService.test.ts`: avatar type/size validation, chat attachment size/kind classification, best-effort delete.
   - `chatService.test.ts` & `userService.test.ts`: editMessage, deleteMessage, attachment sendMessage, `updateUserProfileDetails` (About & photoURL, no email).
   - `rulesValidation.test.ts`: `firestore.rules` edit/soft-delete/attachment/null-safe `deletedAt` checks and `storage.rules` avatar + participant-scoped chat checks.
   - Component tests for `ProfileModal`, `ContactInfoModal`, `MessageBubble` (edit/delete/image/file/deleted state), and `MessageInput` (file selection + preview + send with attachment).
2. **Build & Live Verification:**
   - `npm test && npm run build` green.
   - Update `README.md` with Firebase Storage + `storage.rules` setup steps.
   - After user enables Firebase Storage and publishes updated `firestore.rules` + `storage.rules`, verify live two-account flow and re-deploy to Vercel (`https://pulsechat-live.vercel.app`).
