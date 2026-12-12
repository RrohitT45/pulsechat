# PulseChat — Real-Time 1:1 Chat App

A clean, modern, WhatsApp Web–style real-time chat application built with **React (Vite)**, **Tailwind CSS**, and **Firebase** (Authentication, Cloud Firestore, and Realtime Database). No custom backend server or AI/chatbot features.

## Features

- **Authentication:** Email/password sign up & login, **Continue with Google**, forgot password reset email, persistent session across refreshes, and clean logout.
- **Protected Routes:** Only signed-in users can open the chat screen.
- **Real-Time 1:1 Messaging:** Instant message delivery via Firestore `onSnapshot` listeners, plus sender **edit** and **soft-delete** (*"This message was deleted"*).
- **Images & Files:** Send images (inline preview) and files (download card) up to 10 MB via Firebase Storage.
- **User Profile & About:** Edit your display name, **About** bio, and profile picture; view peers' About info in Contact Info.
- **Online Presence & Typing Indicators:** Live `Online`, `Last seen ...`, and `typing...` status powered by Firebase Realtime Database (`onDisconnect()`).
- **Sent & Read Ticks + Unread Badges:** Single check (`✓`) on send, blue double check (`✓✓`) when read by the recipient, and per-chat unread count badges in the sidebar.
- **User Search & Privacy:** Search other users by display name without ever exposing email addresses in public `/users` profiles or UI.
- **Emoji Picker, Responsive Layout & Theme:** Built-in emoji picker, mobile list-first -> full-screen chat navigation, desktop split view, and persisted dark/light mode.
- **Security Rules:** Included `firestore.rules`, `database.rules.json`, and `storage.rules` enforce participant-only chat/file access and prevent sender spoofing or email leaks.

---

## Firebase Setup Guide

### 1. Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Enter a project name (e.g., `pulsechat-dev`), optionally disable Google Analytics, and click **Create project**.

### 2. Register a Web App & Get Config Keys
1. On the project overview page, click the **Web (`</>`)** icon to register a web app.
2. Give it a nickname (e.g., `pulsechat-web`) and click **Register app**.
3. Copy the `firebaseConfig` values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`). You will add `databaseURL` in step 5.

### 3. Enable Authentication Providers
1. In the left sidebar, go to **Build -> Authentication -> Get started**.
2. Open the **Sign-in method** tab:
   - Enable **Email/Password** and click **Save**.
   - Enable **Google**, select a project support email, and click **Save**.
3. Under **Authentication -> Settings -> Authorized domains**, verify `localhost` is listed (it is included by default).

### 4. Create Cloud Firestore
1. Go to **Build -> Firestore Database -> Create database**.
2. Choose a region close to you and start in **Production mode** (we will apply `firestore.rules` right below).
3. No manual composite indexes are required — chat lists and user searches use single-field queries.

### 5. Create Realtime Database & Firebase Storage
1. Go to **Build -> Realtime Database -> Create Database**.
2. Choose a region and start in **Locked mode**.
3. Copy the database URL shown at the top of the Data tab (e.g., `https://your-project-default-rtdb.firebaseio.com`) — this is your `VITE_FIREBASE_DATABASE_URL`.
4. Go to **Build -> Storage -> Get started** to enable Firebase Storage (used for profile pictures up to 5 MB and chat images/files up to 10 MB).

### 6. Apply Security Rules
You can apply the rules either in the Firebase Console UI or via the Firebase CLI:

**Option A — Firebase Console (No CLI needed):**
1. Open **Firestore Database -> Rules**, paste the contents of [`firestore.rules`](./firestore.rules), and click **Publish**.
2. Open **Realtime Database -> Rules**, paste the contents of [`database.rules.json`](./database.rules.json), and click **Publish**.
3. Open **Storage -> Rules**, paste the contents of [`storage.rules`](./storage.rules), and click **Publish**.

**Option B — Firebase CLI:**
```bash
npm install -g firebase-tools
firebase login
firebase init firestore database storage   # point to firestore.rules, database.rules.json, storage.rules
firebase deploy --only firestore:rules,database,storage
```

### 7. Configure `.env`
Copy `.env.example` to `.env` and paste your Firebase project values:

```bash
cp .env.example .env
```

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_DATABASE_URL=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

> Never commit `.env` to version control (it is listed in `.gitignore`).

---

## Local Development & Testing

```bash
# Install dependencies
npm install

# Run unit & component tests
npm test

# Start dev server
npm run dev

# Build for production
npm run build
```

### Testing Two Accounts Locally
1. Start the app with `npm run dev` (e.g., `http://localhost:5173`).
2. Open `http://localhost:5173` in your **normal browser window** and sign up as **Account A** (e.g., Alice).
3. Open `http://localhost:5173` in an **incognito/private window** (or a second browser profile) and sign up as **Account B** (e.g., Bob).
4. In Account A, search for `Bob` in the sidebar (notice Bob's email is never shown) and click to open the chat.
5. Verify:
   - Account B's status shows **Online**.
   - Typing in Account A displays **typing...** in Account B's chat header.
   - Sending a message shows a single tick (`✓`) for Account A and increments the unread badge (`1`) for Account B.
   - Opening the chat in Account B clears the unread badge and flips Account A's message to blue double ticks (`✓✓`).
   - Refreshing either window keeps the user logged in; clicking **Logout** updates their status to **Last seen ...** / **Offline** and redirects to `/login`.
