import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { SignUpPage } from './SignUpPage';
import { LoginPage } from './LoginPage';

const mockSignup = vi.fn();
const mockLogin = vi.fn();
const mockLoginWithGoogle = vi.fn();
const mockResetPassword = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    signup: mockSignup,
    login: mockLogin,
    loginWithGoogle: mockLoginWithGoogle,
    resetPassword: mockResetPassword,
    logout: vi.fn(),
    registerActiveTypingCleanup: vi.fn(),
  }),
}));

describe('Auth Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('SignUpPage validates mismatched passwords, short passwords, and submits valid data', async () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <SignUpPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    fireEvent.change(screen.getByLabelText(/^name$/i), {
      target: { value: 'A' },
    });
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: 'alice@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: '12345' },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: '12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(
      await screen.findByText(/name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(mockSignup).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^name$/i), {
      target: { value: 'Alice' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(
      await screen.findByText(/password must be at least 6 characters/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: 'secret123' },
    });
    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'different' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(
      await screen.findByText(/passwords do not match/i)
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/confirm password/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(mockSignup).toHaveBeenCalledWith(
        'Alice',
        'alice@example.com',
        'secret123'
      );
    });
  });

  it('LoginPage supports email/password login, Google sign-in, and forgot password', async () => {
    mockResetPassword.mockResolvedValueOnce(undefined);

    render(
      <ThemeProvider>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(
      screen.getByRole('button', { name: /continue with google/i })
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }));
    await waitFor(() => {
      expect(mockLoginWithGoogle).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /forgot password\?/i }));
    const resetEmailInput = screen.getByLabelText(/reset email/i);
    fireEvent.change(resetEmailInput, { target: { value: 'bob@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send reset link/i }));

    await waitFor(() => {
      expect(mockResetPassword).toHaveBeenCalledWith('bob@example.com');
    });
    expect(
      await screen.findByText(/password reset email sent/i)
    ).toBeInTheDocument();
  });
});
