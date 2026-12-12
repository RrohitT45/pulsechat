import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { storage } from '../lib/firebase';
import type { MessageAttachment } from '../types/chat';

export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file for your profile picture.');
  }
  if (file.size > AVATAR_MAX_BYTES) {
    throw new Error('Profile picture must be 5 MB or smaller.');
  }

  const avatarRef = ref(storage, `avatars/${uid}/avatar`);
  await uploadBytes(avatarRef, file, { contentType: file.type });
  return getDownloadURL(avatarRef);
}

export async function uploadChatAttachment(
  chatId: string,
  senderId: string,
  file: File
): Promise<MessageAttachment> {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  if (file.size <= 0) {
    throw new Error('Cannot send an empty file.');
  }
  if (file.size > ATTACHMENT_MAX_BYTES) {
    throw new Error('Attachment must be 10 MB or smaller.');
  }

  const safeName = sanitizeFileName(file.name || 'file');
  const storagePath = `chats/${chatId}/${senderId}_${Date.now()}_${safeName}`;
  const fileRef = ref(storage, storagePath);

  await uploadBytes(fileRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const url = await getDownloadURL(fileRef);

  return {
    url,
    name: file.name || 'file',
    size: file.size,
    mimeType: file.type || 'application/octet-stream',
    kind: file.type.startsWith('image/') ? 'image' : 'file',
    storagePath,
  };
}

export async function deleteStorageObject(storagePath: string): Promise<void> {
  if (!storage || !storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Best-effort cleanup; ignore missing or already-removed files
  }
}
