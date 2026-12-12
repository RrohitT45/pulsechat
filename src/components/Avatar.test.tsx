import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Avatar } from './Avatar';

describe('Avatar', () => {
  it('renders initials when photoURL is absent', () => {
    render(<Avatar uid="user-1" name="Alice Johnson" />);
    expect(screen.getByText('AJ')).toBeInTheDocument();
  });

  it('renders image when photoURL is provided', () => {
    render(
      <Avatar
        uid="user-1"
        name="Alice Johnson"
        photoURL="https://example.com/alice.jpg"
      />
    );
    const img = screen.getByRole('img', { name: 'Alice Johnson' });
    expect(img).toHaveAttribute('src', 'https://example.com/alice.jpg');
  });

  it('renders online indicator dot only when isOnline is true', () => {
    const { rerender } = render(<Avatar uid="user-1" name="Alice" isOnline={false} />);
    expect(screen.queryByLabelText('Online')).not.toBeInTheDocument();

    rerender(<Avatar uid="user-1" name="Alice" isOnline={true} />);
    expect(screen.getByLabelText('Online')).toBeInTheDocument();
  });
});
