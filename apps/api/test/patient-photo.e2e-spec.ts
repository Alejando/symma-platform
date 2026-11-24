import { ConfigService } from '@nestjs/config';
import type { Exercise } from '@prisma/client';
import { ObjectStorage } from '../src/storage/object-storage.service';
import { bearer, Fixtures, TherapistFixture } from './support/fixtures';
import { createTestApp, TestApp } from './support/test-app';

const S3_SETTINGS: Record<string, string> = {
  S3_ENDPOINT: 'http://localhost:9000',
  S3_REGION: 'us-east-1',
  S3_BUCKET: 'symma-snapshots',
  S3_ACCESS_KEY_ID: 'e2e-access-key',
  S3_SECRET_ACCESS_KEY: 'e2e-secret-key',
  S3_FORCE_PATH_STYLE: 'true',
};

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

/** Signs real URLs but keeps objects in memory, so no bucket is needed. */
class InMemoryObjectStorage extends ObjectStorage {
  readonly objects = new Map<string, string>();

  constructor() {
    super({
      get: (name: string) => S3_SETTINGS[name],
    } as unknown as ConfigService);
  }

  putObject(key: string, _body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, contentType);
    return Promise.resolve();
  }

  deleteObject(key: string): Promise<void> {
    this.objects.delete(key);
    return Promise.resolve();
  }
}

interface PatientBody {
  photoUrl: string | null;
}

describe('Patient profile photo (e2e)', () => {
  describe('without storage configuration', () => {
    let testApp: TestApp;
    let fixtures: Fixtures;
    let owner: TherapistFixture;
    let patientId: string;

    beforeAll(async () => {
      testApp = await createTestApp();
      fixtures = new Fixtures(testApp);
      owner = await fixtures.therapist();
      patientId = (await fixtures.patient(owner.therapist.id)).id;
    });

    afterAll(async () => {
      await fixtures.cleanup();
      await testApp.app.close();
    });

    it('answers 503 on upload and returns photoUrl null', async () => {
      await fixtures.http
        .put(`/api/v1/patients/${patientId}/photo`)
        .set(...bearer(owner.token))
        .attach('file', JPEG, { filename: 'a.jpg', contentType: 'image/jpeg' })
        .expect(503);

      const patient = await fixtures.http
        .get(`/api/v1/patients/${patientId}`)
        .set(...bearer(owner.token))
        .expect(200);
      expect((patient.body as PatientBody).photoUrl).toBeNull();
    });

    it('answers 204 on delete without a photo', async () => {
      await fixtures.http
        .delete(`/api/v1/patients/${patientId}/photo`)
        .set(...bearer(owner.token))
        .expect(204);
    });
  });

  describe('with storage', () => {
    let testApp: TestApp;
    let fixtures: Fixtures;
    let storage: InMemoryObjectStorage;
    let owner: TherapistFixture;
    let stranger: TherapistFixture;
    let exercise: Exercise;
    let patientId: string;

    beforeAll(async () => {
      storage = new InMemoryObjectStorage();
      testApp = await createTestApp((builder) =>
        builder.overrideProvider(ObjectStorage).useValue(storage),
      );
      fixtures = new Fixtures(testApp);
      owner = await fixtures.therapist();
      stranger = await fixtures.therapist();
      exercise = await fixtures.exercise();
    });

    beforeEach(async () => {
      patientId = (await fixtures.patient(owner.therapist.id)).id;
    });

    afterAll(async () => {
      await fixtures.cleanup();
      await testApp.app.close();
    });

    const upload = (
      token: string,
      content: Buffer,
      contentType: string,
      filename = 'photo.jpg',
    ) =>
      fixtures.http
        .put(`/api/v1/patients/${patientId}/photo`)
        .set(...bearer(token))
        .attach('file', content, { filename, contentType });

    const storedPhotoKey = async () =>
      (
        await testApp.prisma.patient.findUniqueOrThrow({
          where: { id: patientId },
        })
      ).photoKey;

    it('stores the photo and answers a signed URL', async () => {
      const response = await upload(owner.token, JPEG, 'image/jpeg').expect(
        200,
      );

      const photoKey = await storedPhotoKey();
      const photoUrl = new URL(
        (response.body as { photoUrl: string }).photoUrl,
      );
      expect(photoKey).toMatch(new RegExp(`^patient-photos/${patientId}/`));
      expect(photoUrl.pathname).toBe(`/symma-snapshots/${photoKey}`);
      expect(photoUrl.searchParams.get('X-Amz-Signature')).toBeTruthy();
      expect([...storage.objects]).toEqual([[photoKey, 'image/jpeg']]);
      storage.objects.clear();
    });

    it('replaces the previous photo', async () => {
      await upload(owner.token, JPEG, 'image/jpeg').expect(200);
      const firstKey = await storedPhotoKey();

      await upload(owner.token, PNG, 'image/png', 'photo.png').expect(200);

      const secondKey = await storedPhotoKey();
      expect(secondKey).not.toBe(firstKey);
      expect(secondKey).toMatch(/\.png$/);
      expect([...storage.objects.keys()]).toEqual([secondKey]);
      storage.objects.clear();
    });

    it('exposes photoUrl, never the key, wherever the therapist sees the patient', async () => {
      await upload(owner.token, JPEG, 'image/jpeg').expect(200);
      const routine = await fixtures.routine(patientId, [exercise.id]);
      const get = (path: string) =>
        fixtures.http
          .get(path)
          .set(...bearer(owner.token))
          .expect(200);

      const detail = await get(`/api/v1/patients/${patientId}`);
      const list = await get('/api/v1/patients?limit=100');
      const routineDetail = await get(`/api/v1/routines/${routine.id}`);
      const routineList = await get('/api/v1/routines?limit=100');

      expect((detail.body as PatientBody).photoUrl).toContain(patientId);
      const listed = (
        list.body as { data: (PatientBody & { id: string })[] }
      ).data.find(({ id }) => id === patientId);
      expect(listed?.photoUrl).toContain(patientId);
      expect(
        (routineDetail.body as { patient: PatientBody }).patient.photoUrl,
      ).toContain(patientId);
      const listedRoutine = (
        routineList.body as { data: { id: string; patient: PatientBody }[] }
      ).data.find(({ id }) => id === routine.id);
      expect(listedRoutine?.patient.photoUrl).toContain(patientId);
      for (const response of [detail, list, routineDetail, routineList]) {
        expect(JSON.stringify(response.body)).not.toContain('photoKey');
      }
      storage.objects.clear();
    });

    it('removes the photo and answers 204 again when there is none', async () => {
      await upload(owner.token, JPEG, 'image/jpeg').expect(200);

      for (let attempt = 0; attempt < 2; attempt++) {
        await fixtures.http
          .delete(`/api/v1/patients/${patientId}/photo`)
          .set(...bearer(owner.token))
          .expect(204);
      }

      expect(await storedPhotoKey()).toBeNull();
      expect(storage.objects.size).toBe(0);
      const detail = await fixtures.http
        .get(`/api/v1/patients/${patientId}`)
        .set(...bearer(owner.token))
        .expect(200);
      expect((detail.body as PatientBody).photoUrl).toBeNull();
    });

    it("answers 404 for another therapist's patient", async () => {
      await upload(stranger.token, JPEG, 'image/jpeg').expect(404);
      await fixtures.http
        .delete(`/api/v1/patients/${patientId}/photo`)
        .set(...bearer(stranger.token))
        .expect(404);

      expect(storage.objects.size).toBe(0);
    });

    it('answers 401 without a token', async () => {
      await fixtures.http
        .put(`/api/v1/patients/${patientId}/photo`)
        .attach('file', JPEG, { filename: 'a.jpg', contentType: 'image/jpeg' })
        .expect(401);
    });

    it.each([
      ['a GIF', Buffer.from('GIF89a'), 'image/gif'],
      ['a PNG declared as JPEG', PNG, 'image/jpeg'],
      ['a text file', Buffer.from('hello'), 'text/plain'],
    ])('answers a translated 400 for %s', async (_case, content, type) => {
      const response = await upload(owner.token, content, type)
        .set('Accept-Language', 'en')
        .expect(400);

      expect((response.body as { message: string }).message).toBe(
        'The photo must be a JPEG, PNG or WebP image',
      );
      expect(storage.objects.size).toBe(0);
    });

    it('answers 400 without a file', async () => {
      const response = await fixtures.http
        .put(`/api/v1/patients/${patientId}/photo`)
        .set(...bearer(owner.token))
        .set('Accept-Language', 'en')
        .field('note', 'no file')
        .expect(400);

      expect((response.body as { message: string }).message).toBe(
        'Select an image for the photo',
      );
    });

    it('answers a translated 413 one byte above 2 MB', async () => {
      const oversized = Buffer.concat([
        JPEG,
        Buffer.alloc(PHOTO_MAX_BYTES + 1 - JPEG.length),
      ]);

      const response = await upload(owner.token, oversized, 'image/jpeg')
        .set('Accept-Language', 'en')
        .expect(413);

      expect((response.body as { message: string }).message).toBe(
        'The file is too large',
      );
      expect(storage.objects.size).toBe(0);
      expect(await storedPhotoKey()).toBeNull();
    });

    it('accepts a photo of exactly 2 MB', async () => {
      const largest = Buffer.concat([
        JPEG,
        Buffer.alloc(PHOTO_MAX_BYTES - JPEG.length),
      ]);

      await upload(owner.token, largest, 'image/jpeg').expect(200);

      expect(await storedPhotoKey()).not.toBeNull();
    });
  });
});
