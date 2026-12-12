import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Avatar } from './Avatar';

describe('Avatar', () => {
  it('renders initials when photoURL is absent', () => {
    render(<Avatar uid="user-1" name="Alice Johnson" />);
    expect(screen.getByText('AJ')).toBeInTheDocument();
  });

  it('renders image when photoURL is provided and resets error state when photoURL changes', () => {
    const { rerender } = render(
      <Avatar
        uid="user-1"
        name="Alice Johnson"
        photoURL="https://example.com/broken.jpg"
      />
    );
    const brokenImg = screen.getByRole('img', { name: 'Alice Johnson' });
    fireEvent.error(brokenImg);
    expect(screen.getByText('AJ')).toBeInTheDocument();

    rerender(
      <Avatar
        uid="user-2"
        name="Bob Smith"
        photoURL="https://example.com/bob.jpg"
      />
    );
    const bobImg = screen.getByRole('img', { name: 'Bob Smith' });
    expect(bobImg).toHaveAttribute('src', 'https://example.com/bob.jpg');
  });

  it('renders online indicator dot only when isOnline is true', () => {
    const { rerender } = render(<Avatar uid="user-1" name="Alice" isOnline={false} />);
    expect(screen.queryByLabelText('Online')).not.toBeInTheDocument();

    rerender(<Avatar uid="user-1" name="Alice" isOnline={true} />);
    expect(screen.getByLabelText('Online')).toBeInTheDocument();
  });
});
