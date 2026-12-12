import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { uploadAvatar } from '../services/storageService';
import {
  MAX_ABOUT_LENGTH,
  updateUserProfileDetails,
} from '../services/userService';
import { Avatar } from './Avatar';

interface ProfileModalProps {
  isOpen: boolean;
  uid: string;
  initialName: string;
  initialAbout: string;
  initialPhotoURL: string | null;
  onClose: () => void;
  onSaved?: (updated: {
    displayName: string;
    about: string;
    photoURL: string | null;
  }) => void;
}

export function ProfileModal({
  isOpen,
  uid,
  initialName,
  initialAbout,
  initialPhotoURL,
  onClose,
  onSaved,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(initialName);
  const [about, setAbout] = useState(initialAbout);
  const [photoURL, setPhotoURL] = useState<string | null>(initialPhotoURL);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(initialName);
    setAbout(initialAbout);
    setPhotoURL(initialPhotoURL);
    setPendingFile(null);
    setPreviewUrl(null);
    setError('');
  }, [isOpen, initialName, initialAbout, initialPhotoURL]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const displayedPhoto = previewUrl ?? photoURL;

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPendingFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedName = displayName.trim();
    const trimmedAbout = about.trim();

    if (trimmedName.length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    if (trimmedAbout.length > MAX_ABOUT_LENGTH) {
      setError(`About cannot exceed ${MAX_ABOUT_LENGTH} characters.`);
      return;
    }

    setSaving(true);
    try {
      let nextPhotoURL = photoURL;
      if (pendingFile) {
        nextPhotoURL = await uploadAvatar(uid, pendingFile);
      }

      await updateUserProfileDetails({
        uid,
        displayName: trimmedName,
        about: trimmedAbout,
        photoURL: nextPhotoURL,
      });

      onSaved?.({
        displayName: trimmedName,
        about: trimmedAbout,
        photoURL: nextPhotoURL,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to update profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit profile"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            My Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close profile dialog"
            className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="flex flex-col items-center gap-3">
            <Avatar
              uid={uid}
              name={displayName || 'User'}
              photoURL={displayedPhoto}
              size="lg"
            />
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                id="profile-photo-upload"
                aria-label="Upload profile picture"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFileChange(e.target.files?.[0] ?? null)
                }
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Camera className="h-3.5 w-3.5" />
                Change photo
              </button>
              {displayedPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setPreviewUrl(null);
                    setPendingFile(null);
                    setPhotoURL(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="profile-display-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Display name
            </label>
            <input
              id="profile-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="profile-about"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                About
              </label>
              <span className="text-xs text-slate-400">
                {about.length}/{MAX_ABOUT_LENGTH}
              </span>
            </div>
            <textarea
              id="profile-about"
              rows={3}
              maxLength={MAX_ABOUT_LENGTH}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Hey there! I am using PulseChat."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
