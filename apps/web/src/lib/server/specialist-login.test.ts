// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOO_MANY_LOGIN_ATTEMPTS } from '@/lib/login-errors';
import { authorizeSpecialist, TooManyLoginAttempts } from './specialist-login';

vi.mock('next-auth', () => ({
  CredentialsSignin: class CredentialsSignin extends Error {
    code = 'credentials';
  },
}));

const credentials = { email: 'dra.garcia@symma.com', password: 'Therapist123!' };
const profile = {
  id: 'therapist-1',
  email: 'dra.garcia@symma.com',
  firstName: 'Ana',
  lastName: 'García',
  role: 'THERAPIST',
  clinicId: 'clinic-1',
};

function portalRequest(headers: Record<string, string> = {}) {
  return new Request('http://portal.test/api/auth/callback/credentials', { method: 'POST', headers });
}

function apiAnswers(...responses: Response[]) {
  const fetchMock = vi.fn();
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('authorizeSpecialist', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the specialist with the API token when the API accepts the credentials', async () => {
    apiAnswers(Response.json({ accessToken: 'api-jwt' }), Response.json(profile));

    await expect(authorizeSpecialist(credentials, portalRequest())).resolves.toEqual({
      id: 'therapist-1',
      email: 'dra.garcia@symma.com',
      name: 'Ana García',
      accessToken: 'api-jwt',
      role: 'THERAPIST',
    });
  });

  it('forwards the end user address to the API login', async () => {
    const fetchMock = apiAnswers(Response.json({ accessToken: 'api-jwt' }), Response.json(profile));

    await authorizeSpecialist(credentials, portalRequest({ 'X-Forwarded-For': '203.0.113.7, 10.0.0.2' }));

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:4001/api/v1/auth/login');
    expect(init.headers.get('X-Forwarded-For')).toBe('203.0.113.7, 10.0.0.2');
    expect(JSON.parse(init.body)).toEqual(credentials);
  });

  it('does not invent an address when the request has none', async () => {
    const fetchMock = apiAnswers(Response.json({ accessToken: 'api-jwt' }), Response.json(profile));

    await authorizeSpecialist(credentials, portalRequest());

    expect(fetchMock.mock.calls[0][1].headers.get('X-Forwarded-For')).toBeNull();
  });

  it('rejects wrong credentials as an ordinary failed sign-in', async () => {
    apiAnswers(Response.json({ statusCode: 401 }, { status: 401 }));

    await expect(authorizeSpecialist(credentials, portalRequest())).resolves.toBeNull();
  });

  it('reports too many attempts with its own code', async () => {
    apiAnswers(Response.json({ statusCode: 429 }, { status: 429 }));

    const failure = authorizeSpecialist(credentials, portalRequest());

    await expect(failure).rejects.toBeInstanceOf(TooManyLoginAttempts);
    await expect(failure).rejects.toMatchObject({ code: TOO_MANY_LOGIN_ATTEMPTS });
  });

  it('fails the sign-in when the API is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    await expect(authorizeSpecialist(credentials, portalRequest())).resolves.toBeNull();
  });

  it('does not call the API without both credentials', async () => {
    const fetchMock = apiAnswers();

    await expect(authorizeSpecialist({ email: credentials.email }, portalRequest())).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
