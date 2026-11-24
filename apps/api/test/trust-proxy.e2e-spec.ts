import request from 'supertest';
import { Fixtures, TherapistFixture } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

describe('Client address behind a reverse proxy (e2e)', () => {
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

  const failedLoginFrom = (app: TestApp, forwardedFor: string) =>
    request(app.app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', forwardedFor)
      .send({ email: specialist.therapist.email, password: 'wrong-password' });

  const withTrustProxy = async (
    trustProxy: string,
    run: (app: TestApp) => Promise<void>,
  ) => {
    process.env.TRUST_PROXY = trustProxy;
    let app: TestApp;
    try {
      app = await createTestApp();
    } finally {
      delete process.env.TRUST_PROXY;
    }
    try {
      await run(app);
    } finally {
      await app.app.close();
    }
  };

  it('ignores X-Forwarded-For unless a proxy is trusted', async () => {
    for (let attempt = 1; attempt <= 5; attempt++) {
      await failedLoginFrom(testApp, `203.0.113.${attempt}`).expect(401);
    }

    await failedLoginFrom(testApp, '198.51.100.99').expect(429);
  });

  it('limits each forwarded client separately when the proxy is trusted', async () => {
    await withTrustProxy('loopback', async (app) => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        await failedLoginFrom(app, '203.0.113.1').expect(401);
      }

      await failedLoginFrom(app, '203.0.113.1').expect(429);
      await failedLoginFrom(app, '198.51.100.2').expect(401);
    });
  });

  it('takes the address added by the trusted hop, not one the client made up', async () => {
    await withTrustProxy('1', async (app) => {
      for (let attempt = 1; attempt <= 5; attempt++) {
        await failedLoginFrom(app, `192.0.2.${attempt}, 203.0.113.1`).expect(
          401,
        );
      }

      await failedLoginFrom(app, '192.0.2.99, 203.0.113.1').expect(429);
    });
  });

  it('blocks an account tried from many forwarded clients', async () => {
    await withTrustProxy('loopback', async (app) => {
      for (let client = 1; client <= 4; client++) {
        for (let attempt = 1; attempt <= 5; attempt++) {
          await failedLoginFrom(app, `203.0.113.${client}`).expect(401);
        }
      }

      await failedLoginFrom(app, '198.51.100.7').expect(429);
    });
  });

  it('refuses to start with an invalid TRUST_PROXY', async () => {
    await expect(
      withTrustProxy('true', () => Promise.resolve()),
    ).rejects.toThrow('TRUST_PROXY');
  });
});
