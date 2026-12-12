import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProfileModal } from './ProfileModal';
import { ContactInfoModal } from './ContactInfoModal';

const mockUploadAvatar = vi.fn();
const mockUpdateUserProfileDetails = vi.fn();

vi.mock('../services/storageService', () => ({
  uploadAvatar: (...args: unknown[]) => mockUploadAvatar(...args),
}));

vi.mock('../services/userService', () => ({
  MAX_ABOUT_LENGTH: 140,
  updateUserProfileDetails: (...args: unknown[]) =>
    mockUpdateUserProfileDetails(...args),
}));

describe('ProfileModal & ContactInfoModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUploadAvatar.mockResolvedValue('https://cdn.example.com/new-avatar.png');
    mockUpdateUserProfileDetails.mockResolvedValue(undefined);
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });

  it('ProfileModal edits name, about, and uploads profile photo on save', async () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();

    render(
      <ProfileModal
        isOpen={true}
        uid="u1"
        initialName="Alice"
        initialAbout="Hello"
        initialPhotoURL={null}
        onClose={onClose}
        onSaved={onSaved}
      />
    );

    const nameInput = screen.getByLabelText(/display name/i);
    const aboutInput = screen.getByLabelText(/about/i);

    fireEvent.change(nameInput, { target: { value: 'Alice Pro' } });
    fireEvent.change(aboutInput, { target: { value: 'Shipping code' } });

    const fileInput = screen.getByLabelText(/upload profile picture/i);
    const imgFile = new File(['abc'], 'me.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [imgFile] } });

    fireEvent.click(screen.getByRole('button', { name: /save profile/i }));

    await waitFor(() => {
      expect(mockUploadAvatar).toHaveBeenCalledWith('u1', imgFile);
      expect(mockUpdateUserProfileDetails).toHaveBeenCalledWith({
        uid: 'u1',
        displayName: 'Alice Pro',
        about: 'Shipping code',
        photoURL: 'https://cdn.example.com/new-avatar.png',
      });
    });

    expect(onSaved).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('ContactInfoModal displays peer name, status, and about without email', () => {
    render(
      <ContactInfoModal
        isOpen={true}
        peerUid="u2"
        peerName="Bob"
        peerPhotoURL={null}
        peerAbout="Coffee lover"
        presence={{ state: 'online', lastChanged: null }}
        onClose={vi.fn()}
      />
    );

    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('Coffee lover')).toBeInTheDocument();
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
  });
});
