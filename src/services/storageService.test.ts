import { describe, it, expect } from 'vitest';
import {
  AVATAR_MAX_RAW_BYTES,
  ATTACHMENT_MAX_BYTES,
  formatFileSize,
  uploadAvatar,
  uploadChatAttachment,
} from './storageService';

describe('storageService (Spark free Firestore data-URL mode)', () => {
  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });

  it('uploadAvatar validates image type/size and returns a data URL without Firebase Storage', async () => {
    const pdf = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    await expect(uploadAvatar('u1', pdf)).rejects.toThrow(/image/i);

    const emptyImg = new File([], 'empty.png', { type: 'image/png' });
    await expect(uploadAvatar('u1', emptyImg)).rejects.toThrow(/empty/i);

    const hugeImg = new File(['x'], 'huge.png', { type: 'image/png' });
    Object.defineProperty(hugeImg, 'size', { value: AVATAR_MAX_RAW_BYTES + 1 });
    await expect(uploadAvatar('u1', hugeImg)).rejects.toThrow(/10 MB/i);

    const okImg = new File(['hello-img'], 'pic.png', { type: 'image/png' });
    const dataUrl = await uploadAvatar('u1', okImg);
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('uploadChatAttachment validates 700 KB limit for files and encodes image/file as data URL', async () => {
    const emptyFile = new File([], 'empty.txt', { type: 'text/plain' });
    await expect(
      uploadChatAttachment('u1_u2', 'u1', emptyFile)
    ).rejects.toThrow(/empty/i);

    const bigFile = new File(['x'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(bigFile, 'size', { value: ATTACHMENT_MAX_BYTES + 1 });
    await expect(
      uploadChatAttachment('u1_u2', 'u1', bigFile)
    ).rejects.toThrow(/700 KB/i);

    const photo = new File(['imgdata'], 'photo.png', { type: 'image/png' });
    const imgAttachment = await uploadChatAttachment('u1_u2', 'u1', photo);
    expect(imgAttachment.kind).toBe('image');
    expect(imgAttachment.name).toBe('photo.png');
    expect(imgAttachment.url.startsWith('data:image/png;base64,')).toBe(true);
    expect(imgAttachment.storagePath).toBe('');

    const docFile = new File(['pdf-bytes'], 'notes.pdf', {
      type: 'application/pdf',
    });
    const fileAttachment = await uploadChatAttachment('u1_u2', 'u1', docFile);
    expect(fileAttachment.kind).toBe('file');
    expect(fileAttachment.url.startsWith('data:application/pdf;base64,')).toBe(
      true
    );
  });
});
