import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  Fixtures,
  THERAPIST_PASSWORD,
  TherapistFixture,
} from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

describe('Specialist login attempt limit (e2e)', () => {
  let testApp: TestApp;
  let fixtures: Fixtures;
  let specialist: TherapistFixture;

  beforeAll(async () => {
    testApp = await createTestApp();
    fixtures = new Fixtures(testApp);
    specialist = await fixtures.therapist();
  });

  beforeEach(() => fixtures.clearLoginAttempts());

  afterAll(async () => {
    await fixtures.clearLoginAttempts();
    await fixtures.cleanup();
    await testApp.app.close();
  });

  const loginOn = (app: TestApp, email: string, password: string) =>
    request(app.app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password });

  const email = () => specialist.therapist.email;
  const wrongPassword = (app = testApp, account = email()) =>
    loginOn(app, account, 'wrong-password');
  const rightPassword = (app = testApp) =>
    loginOn(app, email(), THERAPIST_PASSWORD);

  it('logs in with the email in any case and with surrounding spaces', async () => {
    await loginOn(
      testApp,
      ` ${email().toUpperCase()} `,
      THERAPIST_PASSWORD,
    ).expect(200);
  });

  it('answers a translated 429 after 5 failed attempts, even for the right password', async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      await wrongPassword().expect(401);
    }

    const blocked = await rightPassword().expect(429);
    expect(blocked.body).toMatchObject({
      statusCode: 429,
      message: 'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.',
    });
    const english = await rightPassword()
      .set('Accept-Language', 'en')
      .expect(429);
    expect((english.body as { message: string }).message).toBe(
      'Too many failed attempts. Try again in 15 minutes.',
    );
  });

  it('counts failures under every spelling of the email together', async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      await wrongPassword(
        testApp,
        attempt % 2 ? email().toUpperCase() : email(),
      ).expect(401);
    }

    await rightPassword().expect(429);
  });

  it('keeps blocking the account after the API restarts', async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      await wrongPassword().expect(401);
    }

    const restarted = await createTestApp();
    try {
      await rightPassword(restarted).expect(429);
    } finally {
      await restarted.app.close();
    }
  });

  it('does not let a known password erase earlier failures', async () => {
    for (let attempt = 1; attempt <= 4; attempt++) {
      await wrongPassword().expect(401);
    }
    await rightPassword().expect(200);
    await wrongPassword().expect(401);

    await rightPassword().expect(429);
  });

  it('evaluates at most 5 passwords of a concurrent burst', async () => {
    const statuses = await Promise.all(
      Array.from(
        { length: 15 },
        async (_, index) =>
          (await loginOn(testApp, email(), `wrong-${index}`)).status,
      ),
    );

    expect(statuses.every((status) => [401, 429].includes(status))).toBe(true);
    expect(
      statuses.filter((status) => status === 401).length,
    ).toBeLessThanOrEqual(5);
  });

  it('blocks a client that tries many accounts', async () => {
    const accounts = Array.from(
      { length: 6 },
      () => `unknown.${randomUUID()}@e2e.test`,
    );
    for (const account of accounts) {
      for (let attempt = 1; attempt <= 5; attempt++) {
        await wrongPassword(testApp, account).expect(401);
      }
    }

    await rightPassword().expect(429);
  });

  it('does not limit the patient login of the same client', async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      await wrongPassword().expect(401);
    }

    await request(testApp.app.getHttpServer())
      .post('/api/v1/auth/patient/login')
      .send({ accessCode: '000000' })
      .expect(401);
  });
});
