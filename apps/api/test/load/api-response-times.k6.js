import http from 'k6/http';
import { check, fail, sleep } from 'k6';

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:4001').replace(/\/$/, '');
const API = `${BASE_URL}/api/v1`;
const MAX_SESSIONS_IN_STATS_HISTORY = 100;

export const options = {
  scenarios: {
    normal_load: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS || 10),
      duration: __ENV.DURATION || '30s',
    },
  },
  thresholds: {
    'http_req_duration{endpoint:mobile_active_routine}': ['p(95)<2000'],
    'http_req_duration{endpoint:routine_stats}': ['p(95)<500'],
    'http_req_failed{phase:load}': ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

function requiredEnv(name) {
  const value = __ENV[name];
  if (!value) fail(`Set ${name}; see apps/api/README.md`);
  return value;
}

function login(path, body) {
  const response = http.post(`${API}${path}`, JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    tags: { phase: 'setup' },
  });
  if (response.status !== 200) fail(`POST ${path} answered ${response.status}`);
  return response.json('accessToken');
}

function authorized(token, endpoint) {
  return {
    headers: { Authorization: `Bearer ${token}` },
    tags: { endpoint, phase: 'load' },
  };
}

export function setup() {
  const patientToken = login('/auth/patient/login', {
    accessCode: requiredEnv('PATIENT_ACCESS_CODE'),
  });
  const therapistToken = login('/auth/login', {
    email: requiredEnv('THERAPIST_EMAIL'),
    password: requiredEnv('THERAPIST_PASSWORD'),
  });

  const activeRoutine = http.get(`${API}/mobile/routine/active`, {
    headers: { Authorization: `Bearer ${patientToken}` },
    tags: { phase: 'setup' },
  });
  if (activeRoutine.status !== 200 || !activeRoutine.body) {
    fail('The patient behind PATIENT_ACCESS_CODE has no ACTIVE routine');
  }
  const routineId = activeRoutine.json('id');

  const history = http.get(
    `${API}/routines/${routineId}/history?page=1&limit=1`,
    {
      headers: { Authorization: `Bearer ${therapistToken}` },
      tags: { phase: 'setup' },
    },
  );
  if (history.status !== 200) {
    fail(
      `THERAPIST_EMAIL cannot read routine ${routineId} (${history.status})`,
    );
  }
  const sessionCount = history.json('total');
  if (sessionCount > MAX_SESSIONS_IN_STATS_HISTORY) {
    console.warn(
      `Routine ${routineId} has ${sessionCount} sessions; RNF-004 measures up to ${MAX_SESSIONS_IN_STATS_HISTORY}`,
    );
  }

  return { patientToken, therapistToken, routineId, sessionCount };
}

export default function ({ patientToken, therapistToken, routineId }) {
  const activeRoutine = http.get(
    `${API}/mobile/routine/active`,
    authorized(patientToken, 'mobile_active_routine'),
  );
  check(activeRoutine, {
    'active routine answers 200': (response) => response.status === 200,
  });

  const stats = http.get(
    `${API}/routines/${routineId}/stats`,
    authorized(therapistToken, 'routine_stats'),
  );
  check(stats, {
    'routine stats answers 200': (response) => response.status === 200,
  });

  const history = http.get(
    `${API}/routines/${routineId}/history?page=1&limit=20`,
    authorized(therapistToken, 'routine_history'),
  );
  check(history, {
    'routine history answers 200': (response) => response.status === 200,
  });

  sleep(1);
}
