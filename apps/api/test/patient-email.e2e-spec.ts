import { randomUUID } from 'crypto';
import { bearer, Fixtures, TherapistFixture } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

interface ErrorBody {
  statusCode: number;
  message: string;
  code?: string;
}

interface PatientBody {
  id: string;
  email: string | null;
}

describe('Patient email (e2e)', () => {
  let testApp: TestApp;
  let fixtures: Fixtures;
  let owner: TherapistFixture;
  let otherTherapist: TherapistFixture;

  beforeAll(async () => {
    testApp = await createTestApp();
    fixtures = new Fixtures(testApp);
    owner = await fixtures.therapist();
    otherTherapist = await fixtures.therapist();
  });

  afterAll(async () => {
    await fixtures.cleanup();
    await testApp.app.close();
  });

  const uniqueEmail = () => `Patient.${randomUUID()}@E2E.test`;

  const createPatient = (token: string, email?: string | null) =>
    fixtures.http
      .post('/api/v1/patients')
      .set(...bearer(token))
      .send({
        firstName: 'Ana',
        lastName: 'Reyes',
        ...(email !== undefined && { email }),
        dateOfBirth: '1990-05-01',
      });

  const updatePatient = (token: string, id: string, body: object) =>
    fixtures.http
      .patch(`/api/v1/patients/${id}`)
      .set(...bearer(token))
      .send(body);

  it('stores the email trimmed and lowercased', async () => {
    const email = uniqueEmail();

    const response = await createPatient(owner.token, `  ${email} `).expect(
      201,
    );

    expect((response.body as PatientBody).email).toBe(email.toLowerCase());
  });

  it.each([
    ['omitted', undefined],
    ['blank', '  '],
    ['null', null],
  ])(
    'creates patients without email when it is %s, as many as needed',
    async (_case, email) => {
      const first = await createPatient(owner.token, email).expect(201);
      const second = await createPatient(owner.token, email).expect(201);

      expect((first.body as PatientBody).email).toBeNull();
      expect((second.body as PatientBody).email).toBeNull();
    },
  );

  it('rejects an email the same specialist already uses, ignoring case, with a specific message', async () => {
    const email = uniqueEmail();
    await createPatient(owner.token, email.toLowerCase()).expect(201);

    const response = await createPatient(
      owner.token,
      email.toUpperCase(),
    ).expect(409);

    expect(response.body as ErrorBody).toMatchObject({
      statusCode: 409,
      code: 'PATIENT_EMAIL_IN_USE',
      message: 'Ya tienes otro paciente con este correo electrónico',
    });
  });

  it('lets another specialist register a patient with the same email', async () => {
    const email = uniqueEmail();
    await createPatient(owner.token, email).expect(201);

    const response = await createPatient(
      otherTherapist.token,
      email.toUpperCase(),
    ).expect(201);

    expect((response.body as PatientBody).email).toBe(email.toLowerCase());
  });

  it('still counts archived patients of the same specialist', async () => {
    const email = uniqueEmail();
    const created = await createPatient(owner.token, email).expect(201);
    await fixtures.http
      .delete(`/api/v1/patients/${(created.body as PatientBody).id}`)
      .set(...bearer(owner.token))
      .expect(204);

    await createPatient(owner.token, email).expect(409);
  });

  it('translates the conflict message to English', async () => {
    const email = uniqueEmail();
    await createPatient(owner.token, email).expect(201);

    const response = await createPatient(owner.token, email)
      .set('Accept-Language', 'en')
      .expect(409);

    expect((response.body as ErrorBody).message).toBe(
      'You already have another patient with this email',
    );
  });

  it('rejects updating a patient to an email another patient of the same specialist uses', async () => {
    const takenEmail = uniqueEmail();
    await createPatient(owner.token, takenEmail).expect(201);
    const patient = await fixtures.patient(owner.therapist.id);

    const response = await updatePatient(owner.token, patient.id, {
      email: ` ${takenEmail.toUpperCase()}`,
    }).expect(409);

    expect((response.body as ErrorBody).code).toBe('PATIENT_EMAIL_IN_USE');
  });

  it('lets a patient keep their own email in a different case', async () => {
    const email = uniqueEmail();
    const created = await createPatient(owner.token, email).expect(201);
    const patientId = (created.body as PatientBody).id;

    const response = await updatePatient(owner.token, patientId, {
      email: email.toUpperCase(),
    }).expect(200);

    expect((response.body as PatientBody).email).toBe(email.toLowerCase());
  });

  it.each([null, ''])('clears the email when edited to %p', async (cleared) => {
    const created = await createPatient(owner.token, uniqueEmail()).expect(201);
    const patientId = (created.body as PatientBody).id;

    const response = await updatePatient(owner.token, patientId, {
      email: cleared,
    }).expect(200);

    expect((response.body as PatientBody).email).toBeNull();
  });

  it('keeps the email when an edit omits it', async () => {
    const email = uniqueEmail();
    const created = await createPatient(owner.token, email).expect(201);
    const patientId = (created.body as PatientBody).id;

    const response = await updatePatient(owner.token, patientId, {
      firstName: 'Lucía',
    }).expect(200);

    expect((response.body as PatientBody).email).toBe(email.toLowerCase());
  });
});
