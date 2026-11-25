import { cache } from 'react';
import { headers } from 'next/headers';
import { getLocale, getTranslations } from 'next-intl/server';
import type {
  AccessCodeStatusResponse,
  DashboardStatsResponse,
  Exercise,
  PaginatedResponse,
  PaginationQuery,
  Patient,
  PatientStatsResponse,
  Routine,
  RoutineHistoryItem,
  RoutineHistoryResponse,
  RoutineStatsResponse,
  SessionDetailResponse,
} from '@symma/shared-types';

import { ApiError, AuthenticationError, throwIfNotOk } from '@/lib/errors';
import { readApiAccessToken } from './api-access-token';
import { backendRequestHeaders, backendUrl } from './backend';

const NOT_FOUND = 404;
const BAD_GATEWAY = 502;
const MAX_PAGE_SIZE = 100;

async function fetchBackendAsCurrentUser(path: string): Promise<Response> {
  const accessToken = await readApiAccessToken(await headers());
  if (!accessToken) {
    throw new AuthenticationError();
  }

  const response = await fetch(backendUrl(path), {
    headers: backendRequestHeaders(accessToken, await getLocale()),
    cache: 'no-store',
  }).catch(() => {
    throw new ApiError(BAD_GATEWAY, '');
  });
  await throwIfNotOk(response);
  return response;
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetchBackendAsCurrentUser(path);
  return response.json();
}

function withQuery(path: string, query: PaginationQuery): string {
  const params = new URLSearchParams();
  if (query.page) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));
  if (query.search) params.set('search', query.search);
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

async function collectAllPages<T>(
  fetchPage: (query: { page: number; limit: number }) => Promise<PaginatedResponse<T>>,
): Promise<T[]> {
  const collected: T[] = [];
  for (let page = 1; ; page++) {
    const result = await fetchPage({ page, limit: MAX_PAGE_SIZE });
    collected.push(...result.data);
    if (result.data.length === 0 || collected.length >= result.total) {
      return collected;
    }
  }
}

export function getDashboardStatsForCurrentUser(): Promise<DashboardStatsResponse> {
  return fetchJson('/dashboard/stats');
}

export function getPatients(query: PaginationQuery): Promise<PaginatedResponse<Patient>> {
  return fetchJson(withQuery('/patients', query));
}

/** Cached per request so the patient layout and its pages share a single call. */
export const getPatient = cache((id: string): Promise<Patient> => fetchJson(`/patients/${encodeURIComponent(id)}`));

export function getPatientStats(id: string): Promise<PatientStatsResponse> {
  return fetchJson(`/patients/${encodeURIComponent(id)}/stats`);
}

export function getPatientAccessCodeStatus(id: string): Promise<AccessCodeStatusResponse> {
  return fetchJson(`/patients/${encodeURIComponent(id)}/access-code/status`);
}

export function getPatientRoutines(patientId: string): Promise<Routine[]> {
  return fetchJson(`/patients/${encodeURIComponent(patientId)}/routines`);
}

export function getExercises(query: PaginationQuery): Promise<PaginatedResponse<Exercise>> {
  return fetchJson(withQuery('/exercises', query));
}

export function getAllExercises(): Promise<Exercise[]> {
  return collectAllPages(getExercises);
}

async function notFoundError(key: 'routines.notFound' | 'sessions.notFound'): Promise<ApiError> {
  const t = await getTranslations('errors');
  return new ApiError(NOT_FOUND, t(key));
}

/** Routine URLs are nested under a patient; a routine of another patient must not render under this patient's header. */
export async function getPatientRoutine(patientId: string, routineId: string): Promise<Routine> {
  const routine: Routine = await fetchJson(`/routines/${encodeURIComponent(routineId)}`);
  if (routine.patientId !== patientId) {
    throw await notFoundError('routines.notFound');
  }
  return routine;
}

export function getRoutineStats(routineId: string): Promise<RoutineStatsResponse> {
  return fetchJson(`/routines/${encodeURIComponent(routineId)}/stats`);
}

export function getRoutineHistory(routineId: string, query: PaginationQuery): Promise<RoutineHistoryResponse> {
  return fetchJson(withQuery(`/routines/${encodeURIComponent(routineId)}/history`, query));
}

export function getAllRoutineHistory(routineId: string): Promise<RoutineHistoryItem[]> {
  return collectAllPages((query) => getRoutineHistory(routineId, query));
}

export async function getPatientRoutineSession(
  patientId: string,
  routineId: string,
  sessionId: string,
): Promise<SessionDetailResponse> {
  const [session] = await Promise.all([
    fetchJson<SessionDetailResponse>(`/sessions/${encodeURIComponent(sessionId)}`),
    getPatientRoutine(patientId, routineId),
  ]);
  if (session.routineId !== routineId) {
    throw await notFoundError('sessions.notFound');
  }
  return session;
}
