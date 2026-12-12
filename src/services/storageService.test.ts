import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRef = vi.fn((_storage: unknown, path: string) => ({ fullPath: path }));
const mockUploadBytes = vi.fn();
const mockGetDownloadURL = vi.fn();
const mockDeleteObject = vi.fn();

vi.mock('../lib/firebase', () => ({
  storage: { __mock: true },
}));

vi.mock('firebase/storage', () => ({
  ref: (s: unknown, p: string) => mockRef(s, p),
  uploadBytes: (...args: unknown[]) => mockUploadBytes(...args),
  getDownloadURL: (...args: unknown[]) => mockGetDownloadURL(...args),
  deleteObject: (...args: unknown[]) => mockDeleteObject(...args),
}));

import {
  AVATAR_MAX_BYTES,
  ATTACHMENT_MAX_BYTES,
  formatFileSize,
  uploadAvatar,
  uploadChatAttachment,
  deleteStorageObject,
} from './storageService';

describe('storageService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUploadBytes.mockResolvedValue({ ref: { fullPath: 'uploaded' } });
    mockGetDownloadURL.mockResolvedValue('https://cdn.example.com/file');
    mockDeleteObject.mockResolvedValue(undefined);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });

  it('uploadAvatar validates image mime type and 5 MB size limit', async () => {
    const pdf = new File(['abc'], 'doc.pdf', { type: 'application/pdf' });
    await expect(uploadAvatar('u1', pdf)).rejects.toThrow(/image/i);

    const bigImg = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(bigImg, 'size', { value: AVATAR_MAX_BYTES + 1 });
    await expect(uploadAvatar('u1', bigImg)).rejects.toThrow(/5 MB/i);

    const okImg = new File(['img'], 'pic.png', { type: 'image/png' });
    const url = await uploadAvatar('u1', okImg);
    expect(url).toBe('https://cdn.example.com/file');
    expect(mockRef).toHaveBeenCalledWith(
      { __mock: true },
      'avatars/u1/avatar'
    );
  });

  it('uploadChatAttachment validates 10 MB limit and classifies image vs file', async () => {
    const huge = new File(['x'], 'movie.mp4', { type: 'video/mp4' });
    Object.defineProperty(huge, 'size', { value: ATTACHMENT_MAX_BYTES + 1 });
    await expect(
      uploadChatAttachment('u1_u2', 'u1', huge)
    ).rejects.toThrow(/10 MB/i);

    const photo = new File(['imgdata'], 'my photo?.png', { type: 'image/png' });
    const imgAttachment = await uploadChatAttachment('u1_u2', 'u1', photo);
    expect(imgAttachment.kind).toBe('image');
    expect(imgAttachment.name).toBe('my photo?.png');
    expect(imgAttachment.storagePath).toMatch(
      /^chats\/u1_u2\/u1_\d+_my_photo_\.png$/
    );

    const docFile = new File(['pdf'], 'notes.pdf', { type: 'application/pdf' });
    const fileAttachment = await uploadChatAttachment('u1_u2', 'u1', docFile);
    expect(fileAttachment.kind).toBe('file');
  });

  it('deleteStorageObject ignores storage errors best-effort', async () => {
    mockDeleteObject.mockRejectedValueOnce(new Error('not found'));
    await expect(deleteStorageObject('chats/u1_u2/file')).resolves.toBeUndefined();
    expect(mockDeleteObject).toHaveBeenCalledTimes(1);
  });
});
