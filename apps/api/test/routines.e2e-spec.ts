import type { Exercise, Patient } from '@prisma/client';
import { calendarDayIn, storedDateOf } from '../src/calendar/calendar-days';
import { bearer, Fixtures, TherapistFixture } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

describe('Routine lifecycle (e2e)', () => {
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

  const activeRoutineId = async () => {
    const response = await fixtures.http
      .get('/api/v1/mobile/routine/active')
      .set(...bearer(patientToken))
      .expect(200);
    return (response.body as { id: string } | null)?.id;
  };

  const todayInMexicoCity = () =>
    storedDateOf(calendarDayIn('America/Mexico_City', new Date()));

  const storedRoutine = (id: string) =>
    testApp.prisma.routine.findUniqueOrThrow({ where: { id } });

  const activeRoutineCount = () =>
    testApp.prisma.routine.count({
      where: { patientId: patient.id, status: 'ACTIVE' },
    });

  it('keeps serving the original until the clone is activated', async () => {
    const original = await fixtures.routine(patient.id, [exercise.id]);

    const clone = await fixtures.http
      .post(`/api/v1/routines/${original.id}/clone`)
      .set(...bearer(owner.token))
      .expect(201);
    const cloneId = (clone.body as { id: string; status: string }).id;

    expect((clone.body as { status: string }).status).toBe('DRAFT');
    expect(await activeRoutineId()).toBe(original.id);

    const activated = await fixtures.http
      .post(`/api/v1/routines/${cloneId}/activate`)
      .set(...bearer(owner.token))
      .expect(200);

    expect((activated.body as { status: string }).status).toBe('ACTIVE');
    expect(await activeRoutineId()).toBe(cloneId);
    expect(await activeRoutineCount()).toBe(1);
    await expect(storedRoutine(original.id)).resolves.toMatchObject({
      status: 'ARCHIVED',
      endDate: todayInMexicoCity(),
    });
  });

  it('names the clone with a suffix in the language of the request and starts it today', async () => {
    const original = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
    });

    const spanish = await fixtures.http
      .post(`/api/v1/routines/${original.id}/clone`)
      .set(...bearer(owner.token))
      .expect(201);
    const english = await fixtures.http
      .post(`/api/v1/routines/${original.id}/clone`)
      .set(...bearer(owner.token))
      .set('Accept-Language', 'en-US,en;q=0.9')
      .expect(201);

    const spanishCopy = spanish.body as { name: string; startDate: string };
    expect(spanishCopy.name).toBe('E2E Routine (Copia)');
    expect(spanishCopy.startDate).toBe(todayInMexicoCity().toISOString());
    expect((english.body as { name: string }).name).toBe('E2E Routine (Copy)');
  });

  it('clears the end date when an archived routine is reactivated', async () => {
    const archived = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
    });
    await fixtures.http
      .post(`/api/v1/routines/${archived.id}/activate`)
      .set(...bearer(owner.token))
      .expect(200);
    const replacement = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
    });
    await fixtures.http
      .post(`/api/v1/routines/${replacement.id}/activate`)
      .set(...bearer(owner.token))
      .expect(200);
    await expect(storedRoutine(archived.id)).resolves.toMatchObject({
      status: 'ARCHIVED',
      endDate: todayInMexicoCity(),
    });

    const reactivated = await fixtures.http
      .post(`/api/v1/routines/${archived.id}/activate`)
      .set(...bearer(owner.token))
      .expect(200);

    expect(reactivated.body as { endDate: string | null }).toMatchObject({
      status: 'ACTIVE',
      endDate: null,
    });
    await expect(storedRoutine(replacement.id)).resolves.toMatchObject({
      status: 'ARCHIVED',
      endDate: todayInMexicoCity(),
    });
  });

  it('ends a routine replaced before its start date on that start date', async () => {
    const startDate = new Date(
      todayInMexicoCity().getTime() + 30 * 24 * 60 * 60 * 1000,
    );
    const upcoming = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
      startDate,
    });
    await fixtures.http
      .post(`/api/v1/routines/${upcoming.id}/activate`)
      .set(...bearer(owner.token))
      .expect(200);
    const replacement = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
    });

    await fixtures.http
      .post(`/api/v1/routines/${replacement.id}/activate`)
      .set(...bearer(owner.token))
      .expect(200);

    await expect(storedRoutine(upcoming.id)).resolves.toMatchObject({
      status: 'ARCHIVED',
      startDate,
      endDate: startDate,
    });
  });

  it('keeps a single ACTIVE routine when a new one is created', async () => {
    await fixtures.http
      .post('/api/v1/routines')
      .set(...bearer(owner.token))
      .send({
        patientId: patient.id,
        name: 'Brand new',
        startDate: '2026-04-01T00:00:00.000Z',
        items: [
          {
            exerciseId: exercise.id,
            sets: 1,
            repsPerSet: 5,
            targetHoldSeconds: 0,
          },
        ],
      })
      .expect(201);

    expect(await activeRoutineCount()).toBe(1);
    const archivedWithoutEnd = await testApp.prisma.routine.count({
      where: { patientId: patient.id, status: 'ARCHIVED', endDate: null },
    });
    expect(archivedWithoutEnd).toBe(0);
  });

  it('answers 404 when another therapist activates the routine', async () => {
    const other = await fixtures.therapist();
    const draft = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
    });

    await fixtures.http
      .post(`/api/v1/routines/${draft.id}/activate`)
      .set(...bearer(other.token))
      .expect(404);
  });

  it('answers 204 on delete', async () => {
    const draft = await fixtures.routine(patient.id, [exercise.id], {
      status: 'DRAFT',
    });

    await fixtures.http
      .delete(`/api/v1/routines/${draft.id}`)
      .set(...bearer(owner.token))
      .expect(204);
  });
});
