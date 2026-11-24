import { fireEvent, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithIntl } from '@/test/render-with-intl';
import { TOO_MANY_LOGIN_ATTEMPTS } from '@/lib/login-errors';
import { LoginForm } from './login-form';

const mockSignIn = vi.fn();
const mockPush = vi.fn();

vi.mock('next-auth/react', () => ({
  signIn: (...args: unknown[]) => mockSignIn(...args),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

function submit(email: string, password: string) {
  fireEvent.change(screen.getByPlaceholderText('nombre@clinica.com'), { target: { value: email } });
  fireEvent.change(screen.getByPlaceholderText('Ingresa tu contraseña'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('tells a wrong password apart from too many attempts', async () => {
    mockSignIn.mockResolvedValueOnce({ error: 'CredentialsSignin', code: 'credentials', ok: false });

    renderWithIntl(<LoginForm />);
    submit('dra.garcia@symma.com', 'wrong');

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña inválidos');
  });

  it('shows the translated block message when the API limits the attempts', async () => {
    mockSignIn.mockResolvedValueOnce({ error: 'CredentialsSignin', code: TOO_MANY_LOGIN_ATTEMPTS, ok: false });

    renderWithIntl(<LoginForm />);
    submit('dra.garcia@symma.com', 'wrong');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.',
    );
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('enters the dashboard after a successful sign-in', async () => {
    mockSignIn.mockResolvedValueOnce({ error: undefined, ok: true });

    renderWithIntl(<LoginForm />);
    submit('DRA.GARCIA@SYMMA.COM', 'Therapist123!');

    await vi.waitFor(() => expect(mockPush).toHaveBeenCalledWith('/dashboard'));
    expect(mockSignIn).toHaveBeenCalledWith('credentials', {
      email: 'DRA.GARCIA@SYMMA.COM',
      password: 'Therapist123!',
      redirect: false,
    });
  });

  it('labels the privacy notice link as a demo', () => {
    renderWithIntl(<LoginForm />);

    expect(screen.getByRole('link', { name: 'Aviso de privacidad (demo)' })).toHaveAttribute('href', '/privacy');
  });
});
