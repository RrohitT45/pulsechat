import type { MessageAttachment } from '../types/chat';

export const AVATAR_MAX_RAW_BYTES = 10 * 1024 * 1024;
export const AVATAR_MAX_DATA_URL_LENGTH = 280_000;
export const ATTACHMENT_MAX_BYTES = 700 * 1024;
export const IMAGE_RAW_MAX_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_MAX_DATA_URL_LENGTH = 940_000;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(
  file: File,
  maxDimension: number,
  quality: number
): Promise<string> {
  if (
    typeof document === 'undefined' ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif'
  ) {
    return fileToDataUrl(file);
  }

  const probeCanvas = document.createElement('canvas');
  const probeCtx = probeCanvas.getContext?.('2d');
  if (!probeCtx) {
    return fileToDataUrl(file);
  }

  const rawUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file.'));
      el.src = rawUrl;
    });

    const scale = Math.min(
      1,
      maxDimension / Math.max(img.width || 1, img.height || 1)
    );
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    probeCanvas.width = width;
    probeCanvas.height = height;
    probeCtx.drawImage(img, 0, 0, width, height);

    const compressed = probeCanvas.toDataURL('image/jpeg', quality);
    return compressed;
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

export async function uploadAvatar(_uid: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file for your profile picture.');
  }
  if (file.size <= 0) {
    throw new Error('Cannot use an empty image file.');
  }
  if (file.size > AVATAR_MAX_RAW_BYTES) {
    throw new Error('Profile picture must be 10 MB or smaller.');
  }

  const dataUrl = await compressImageToDataUrl(file, 256, 0.8);
  if (dataUrl.length > AVATAR_MAX_DATA_URL_LENGTH) {
    throw new Error('Compressed profile picture is too large. Try a smaller image.');
  }
  return dataUrl;
}

export async function uploadChatAttachment(
  _chatId: string,
  _senderId: string,
  file: File
): Promise<MessageAttachment> {
  if (file.size <= 0) {
    throw new Error('Cannot send an empty file.');
  }

  const isImage = file.type.startsWith('image/');

  if (!isImage && file.size > ATTACHMENT_MAX_BYTES) {
    throw new Error(
      'Files must be 700 KB or smaller on the free Spark plan.'
    );
  }
  if (isImage && file.size > IMAGE_RAW_MAX_BYTES) {
    throw new Error('Image must be 10 MB or smaller.');
  }

  let dataUrl = isImage
    ? await compressImageToDataUrl(file, 1200, 0.82)
    : await fileToDataUrl(file);

  if (isImage && dataUrl.length > ATTACHMENT_MAX_DATA_URL_LENGTH) {
    dataUrl = await compressImageToDataUrl(file, 800, 0.65);
  }

  if (dataUrl.length > ATTACHMENT_MAX_DATA_URL_LENGTH) {
    throw new Error(
      'Attachment is too large for Firestore (max ~700 KB after compression).'
    );
  }

  return {
    url: dataUrl,
    name: file.name || 'file',
    size: file.size,
    mimeType: file.type || 'application/octet-stream',
    kind: isImage ? 'image' : 'file',
    storagePath: '',
  };
}

export async function uploadVoiceNote(
  blob: Blob,
  durationSec: number
): Promise<MessageAttachment> {
  if (blob.size > ATTACHMENT_MAX_BYTES) {
    throw new Error(
      `Voice message is too large (max ${formatFileSize(ATTACHMENT_MAX_BYTES)}).`
    );
  }

  const dataUrl = await fileToDataUrl(blob as File);
  if (dataUrl.length > ATTACHMENT_MAX_DATA_URL_LENGTH) {
    throw new Error(
      'Voice message is too large for Firestore (try a shorter recording).'
    );
  }

  return {
    url: dataUrl,
    name: 'Voice message',
    size: blob.size,
    mimeType: blob.type || 'audio/webm',
    kind: 'audio',
    durationSec: Math.max(1, Math.round(durationSec)),
    storagePath: '',
  };
}

export async function deleteStorageObject(_storagePath: string): Promise<void> {
  // No external Storage bucket used on Spark free plan
}
