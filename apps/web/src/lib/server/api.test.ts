// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockReadApiAccessToken = vi.fn();
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next-intl/server', () => ({
  getLocale: async () => 'es',
  getTranslations: async () => (key: string) => `translated:${key}`,
}));
vi.mock('./api-access-token', () => ({
  readApiAccessToken: (...args: unknown[]) => mockReadApiAccessToken(...args),
}));

import { ApiError, AuthenticationError } from '@/lib/errors';
import { getDashboardStatsForCurrentUser, getPatientRoutine, getPatientRoutineSession } from './api';

describe('getDashboardStatsForCurrentUser', () => {
  beforeEach(() => {
    mockReadApiAccessToken.mockResolvedValue('server-side-jwt');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('treats a session without a usable API token as expired', async () => {
    mockReadApiAccessToken.mockResolvedValue(null);

    await expect(getDashboardStatsForCurrentUser()).rejects.toBeInstanceOf(AuthenticationError);
  });

  it('treats an API token the API rejects as an expired session', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ statusCode: 401 }, { status: 401 })));

    await expect(getDashboardStatsForCurrentUser()).rejects.toBeInstanceOf(AuthenticationError);
  });

  it('reports an unreachable API as a server failure, not as the user being offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));

    const error = await getDashboardStatsForCurrentUser().catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
  });
});

describe('patient-scoped routine loaders', () => {
  const routineOfPatient = { id: 'routine-1', patientId: 'patient-1' };
  const sessionOfRoutine = { id: 'session-1', routineId: 'routine-1' };

  function stubBackend(responses: Record<string, unknown>) {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const path = new URL(url).pathname.replace(/^\/api\/v1/, '');
        return Response.json(responses[path]);
      }),
    );
  }

  beforeEach(() => {
    mockReadApiAccessToken.mockResolvedValue('server-side-jwt');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('returns a routine that belongs to the patient in the URL', async () => {
    stubBackend({ '/routines/routine-1': routineOfPatient });

    await expect(getPatientRoutine('patient-1', 'routine-1')).resolves.toEqual(routineOfPatient);
  });

  it('reports a routine of another patient as not found', async () => {
    stubBackend({ '/routines/routine-1': routineOfPatient });

    const error = await getPatientRoutine('patient-2', 'routine-1').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.message).toBe('translated:routines.notFound');
  });

  it('reports a session of another routine as not found', async () => {
    stubBackend({
      '/routines/routine-2': { id: 'routine-2', patientId: 'patient-1' },
      '/sessions/session-1': sessionOfRoutine,
    });

    const error = await getPatientRoutineSession('patient-1', 'routine-2', 'session-1').catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe('translated:sessions.notFound');
  });

  it('reports a session whose routine belongs to another patient as a missing routine', async () => {
    stubBackend({ '/routines/routine-1': routineOfPatient, '/sessions/session-1': sessionOfRoutine });

    const error = await getPatientRoutineSession('patient-2', 'routine-1', 'session-1').catch((caught) => caught);

    expect(error.message).toBe('translated:routines.notFound');
  });
});
