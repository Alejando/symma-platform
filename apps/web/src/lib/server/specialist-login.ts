import { CredentialsSignin, type User } from 'next-auth';
import type { LoginResponse, TherapistProfileResponse } from '@symma/shared-types';
import { TOO_MANY_LOGIN_ATTEMPTS } from '@/lib/login-errors';
import { backendRequestHeaders, backendUrl, forwardClientAddress } from './backend';

export class TooManyLoginAttempts extends CredentialsSignin {
  code = TOO_MANY_LOGIN_ATTEMPTS;
}

type SubmittedCredentials = Partial<Record<'email' | 'password', unknown>>;

export async function authorizeSpecialist(
  credentials: SubmittedCredentials,
  request: Request,
): Promise<User | null> {
  const { email, password } = credentials;
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return null;
  }

  const login = await requestLogin(email, password, request.headers);
  if (login?.status === 429) {
    throw new TooManyLoginAttempts();
  }
  if (!login?.ok) {
    return null;
  }

  try {
    const { accessToken } = (await login.json()) as LoginResponse;
    const profile = await fetchProfile(accessToken);
    return profile && {
      id: profile.id,
      email: profile.email,
      name: `${profile.firstName} ${profile.lastName}`,
      accessToken,
      role: profile.role,
    };
  } catch {
    return null;
  }
}

async function requestLogin(email: string, password: string, incoming: Headers): Promise<Response | null> {
  try {
    return await fetch(backendUrl('/auth/login'), {
      method: 'POST',
      headers: forwardClientAddress(incoming, new Headers({ 'Content-Type': 'application/json' })),
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });
  } catch {
    return null;
  }
}

async function fetchProfile(accessToken: string): Promise<TherapistProfileResponse | null> {
  const response = await fetch(backendUrl('/auth/profile'), {
    headers: backendRequestHeaders(accessToken, null),
    cache: 'no-store',
  });
  return response.ok ? ((await response.json()) as TherapistProfileResponse) : null;
}
