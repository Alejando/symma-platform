import type { Exercise, Patient } from '@prisma/client';
import { bearer, Fixtures, TherapistFixture } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

interface ItemThresholds {
  engageThreshold?: number | null;
  releaseThreshold?: number | null;
}

interface RoutineBody {
  id: string;
  items: Required<ItemThresholds>[];
}

describe('Routine item thresholds (e2e)', () => {
  let testApp: TestApp;
  let fixtures: Fixtures;
  let owner: TherapistFixture;
  let exercise: Exercise;
  let patient: Omit<Patient, 'accessCodeHash'>;
  let patientToken: string;

  beforeAll(async () => {
    testApp = await createTestApp();
    fixtures = new Fixtures(testApp);
    owner = await fixtures.therapist();
    exercise = await fixtures.exercise();
    patient = await fixtures.patient(owner.therapist.id);
    patientToken = (await fixtures.patientCredentials(owner.token, patient.id))
      .token;
  });

  afterAll(async () => {
    await fixtures.cleanup();
    await testApp.app.close();
  });

  const item = (thresholds: ItemThresholds = {}) => ({
    exerciseId: exercise.id,
    sets: 2,
    repsPerSet: 5,
    targetHoldSeconds: 0,
    ...thresholds,
  });

  const createRoutine = (items: ReturnType<typeof item>[]) =>
    fixtures.http
      .post('/api/v1/routines')
      .set(...bearer(owner.token))
      .send({
        patientId: patient.id,
        name: 'Thresholds',
        startDate: '2026-05-01T00:00:00.000Z',
        items,
      });

  it('stores explicit thresholds and keeps omitted ones null', async () => {
    const response = await createRoutine([
      item({ engageThreshold: 0.95, releaseThreshold: 0.8 }),
      item(),
    ]).expect(201);

    expect((response.body as RoutineBody).items).toEqual([
      expect.objectContaining({ engageThreshold: 0.95, releaseThreshold: 0.8 }),
      expect.objectContaining({
        engageThreshold: null,
        releaseThreshold: null,
      }),
    ]);
  });

  it('serves the thresholds to the mobile app and copies them on clone', async () => {
    const created = await createRoutine([
      item({ engageThreshold: 0.9, releaseThreshold: 0.6 }),
    ]).expect(201);
    const routineId = (created.body as RoutineBody).id;

    const active = await fixtures.http
      .get('/api/v1/mobile/routine/active')
      .set(...bearer(patientToken))
      .expect(200);
    expect((active.body as RoutineBody).items[0]).toMatchObject({
      engageThreshold: 0.9,
      releaseThreshold: 0.6,
    });

    const clone = await fixtures.http
      .post(`/api/v1/routines/${routineId}/clone`)
      .set(...bearer(owner.token))
      .expect(201);
    expect((clone.body as RoutineBody).items[0]).toMatchObject({
      engageThreshold: 0.9,
      releaseThreshold: 0.6,
    });
  });

  it('replaces the thresholds on update', async () => {
    const created = await createRoutine([
      item({ engageThreshold: 0.9, releaseThreshold: 0.7 }),
    ]).expect(201);

    const updated = await fixtures.http
      .put(`/api/v1/routines/${(created.body as RoutineBody).id}`)
      .set(...bearer(owner.token))
      .send({ items: [item({ releaseThreshold: 0.5 })] })
      .expect(200);

    expect((updated.body as RoutineBody).items[0]).toMatchObject({
      engageThreshold: null,
      releaseThreshold: 0.5,
    });
  });

  it.each([
    ['equal to', { engageThreshold: 0.8, releaseThreshold: 0.8 }],
    ['above', { engageThreshold: 0.6, releaseThreshold: 0.9 }],
  ])(
    'answers a translated 400 when release is %s engage',
    async (_case, thresholds) => {
      const response = await createRoutine([item(thresholds)])
        .set('Accept-Language', 'en')
        .expect(400);

      expect((response.body as { message: string[] }).message).toEqual([
        'items.0.releaseThreshold: the release threshold must be lower than the engage threshold',
      ]);
    },
  );

  it('answers 400 on update too, in Spanish by default', async () => {
    const created = await createRoutine([item()]).expect(201);

    const response = await fixtures.http
      .put(`/api/v1/routines/${(created.body as RoutineBody).id}`)
      .set(...bearer(owner.token))
      .send({ items: [item({ engageThreshold: 0.55 })] })
      .expect(400);

    expect((response.body as { message: string[] }).message).toEqual([
      'items.0.engageThreshold: el umbral de liberación debe ser menor que el umbral de activación',
    ]);
  });

  it.each([
    [{ engageThreshold: 0.4 }],
    [{ engageThreshold: 1.05 }],
    [{ releaseThreshold: 0.05 }],
    [{ engageThreshold: 1.0, releaseThreshold: 0.96 }],
  ])('answers 400 for out-of-range thresholds %j', async (thresholds) => {
    await createRoutine([item(thresholds)]).expect(400);
  });
});
