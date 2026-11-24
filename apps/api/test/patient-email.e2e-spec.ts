import { randomUUID } from 'crypto';
import { bearer, Fixtures, TherapistFixture } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

interface ErrorBody {
  statusCode: number;
  message: string;
  code?: string;
}

describe('Patient email uniqueness (e2e)', () => {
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

  const createPatient = (token: string, email: string) =>
    fixtures.http
      .post('/api/v1/patients')
      .set(...bearer(token))
      .send({
        firstName: 'Ana',
        lastName: 'Reyes',
        email,
        dateOfBirth: '1990-05-01',
      });

  it('stores the email trimmed and lowercased', async () => {
    const email = uniqueEmail();

    const response = await createPatient(owner.token, `  ${email} `).expect(
      201,
    );

    expect((response.body as { email: string }).email).toBe(
      email.toLowerCase(),
    );
  });

  it('rejects an email already used by any patient, ignoring case, with a specific message', async () => {
    const email = uniqueEmail();
    await createPatient(owner.token, email.toLowerCase()).expect(201);

    const response = await createPatient(
      otherTherapist.token,
      email.toUpperCase(),
    ).expect(409);

    expect(response.body as ErrorBody).toMatchObject({
      statusCode: 409,
      code: 'PATIENT_EMAIL_IN_USE',
      message: 'Este correo electrónico ya está registrado para otro paciente',
    });
  });

  it('translates the conflict message to English', async () => {
    const email = uniqueEmail();
    await createPatient(owner.token, email).expect(201);

    const response = await createPatient(owner.token, email)
      .set('Accept-Language', 'en')
      .expect(409);

    expect((response.body as ErrorBody).message).toBe(
      'This email is already registered to another patient',
    );
  });

  it('rejects updating a patient to an email another patient uses', async () => {
    const takenEmail = uniqueEmail();
    await createPatient(owner.token, takenEmail).expect(201);
    const patient = await fixtures.patient(owner.therapist.id);

    const response = await fixtures.http
      .patch(`/api/v1/patients/${patient.id}`)
      .set(...bearer(owner.token))
      .send({ email: ` ${takenEmail.toUpperCase()}` })
      .expect(409);

    expect((response.body as ErrorBody).code).toBe('PATIENT_EMAIL_IN_USE');
  });

  it('lets a patient keep their own email in a different case', async () => {
    const email = uniqueEmail();
    const created = await createPatient(owner.token, email).expect(201);
    const patientId = (created.body as { id: string }).id;

    const response = await fixtures.http
      .patch(`/api/v1/patients/${patientId}`)
      .set(...bearer(owner.token))
      .send({ email: email.toUpperCase() })
      .expect(200);

    expect((response.body as { email: string }).email).toBe(
      email.toLowerCase(),
    );
  });
});
