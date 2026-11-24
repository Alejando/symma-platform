import request from 'supertest';
import { Fixtures } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

describe('Patient login attempt limit (e2e)', () => {
  let testApp: TestApp;
  let fixtures: Fixtures;
  let validAccessCode: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    fixtures = new Fixtures(testApp);
    await fixtures.clearLoginAttempts();
    const { therapist, token } = await fixtures.therapist();
    const patient = await fixtures.patient(therapist.id);
    validAccessCode = (await fixtures.patientCredentials(token, patient.id))
      .accessCode;
  });

  afterAll(async () => {
    await fixtures.clearLoginAttempts();
    await fixtures.cleanup();
    await testApp.app.close();
  });

  const loginOn = (app: TestApp, accessCode: string) =>
    request(app.app.getHttpServer())
      .post('/api/v1/auth/patient/login')
      .send({ accessCode });

  it('answers 429 after 5 failed attempts, even for the right PIN', async () => {
    const wrongAccessCode = validAccessCode === '000000' ? '000001' : '000000';

    for (let attempt = 1; attempt <= 5; attempt++) {
      await loginOn(testApp, wrongAccessCode).expect(401);
    }

    const blocked = await loginOn(testApp, validAccessCode).expect(429);
    expect(blocked.body).toMatchObject({ statusCode: 429 });
    expect(typeof blocked.body.message).toBe('string');
  });

  it('keeps blocking the client after the API restarts', async () => {
    const restarted = await createTestApp();

    try {
      await loginOn(restarted, validAccessCode).expect(429);
    } finally {
      await restarted.app.close();
    }
  });

  it('does not let a known PIN erase earlier failures', async () => {
    await fixtures.clearLoginAttempts();
    const wrongAccessCode = validAccessCode === '000000' ? '000001' : '000000';

    for (let attempt = 1; attempt <= 4; attempt++) {
      await loginOn(testApp, wrongAccessCode).expect(401);
    }
    await loginOn(testApp, validAccessCode).expect(200);
    await loginOn(testApp, wrongAccessCode).expect(401);

    await loginOn(testApp, validAccessCode).expect(429);
  });

  it('evaluates at most 5 PINs of a concurrent burst', async () => {
    await fixtures.clearLoginAttempts();
    const wrongAccessCodes = Array.from({ length: 15 }, (_, index) =>
      String(900000 + index),
    ).filter((accessCode) => accessCode !== validAccessCode);

    const statuses = await Promise.all(
      wrongAccessCodes.map(
        async (accessCode) => (await loginOn(testApp, accessCode)).status,
      ),
    );

    expect(statuses.every((status) => [401, 429].includes(status))).toBe(true);
    expect(
      statuses.filter((status) => status === 401).length,
    ).toBeLessThanOrEqual(5);
  });
});
