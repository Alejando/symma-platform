import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { PatientsService } from './patients.service';
import { PrismaService } from '../prisma/prisma.service';
import { AccessCodeHasher } from '../auth/access-code-hasher.service';
import { hashAccessCode } from '../auth/access-code';
import { ObjectStorage } from '../storage/object-storage.service';

jest.mock('crypto', () => {
  const actual = jest.requireActual<typeof crypto>('crypto');
  return { ...actual, randomInt: jest.fn(actual.randomInt) };
});

describe('PatientsService', () => {
  let service: PatientsService;

  const pinSecret = 'unit-test-pin-secret';
  const prisma = {
    patient: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };

  const storage = {
    isAvailable: jest.fn(),
    putObject: jest.fn(),
    deleteObject: jest.fn(),
    createReadUrl: jest.fn((key: string | null) =>
      Promise.resolve(key ? `https://signed.example/${key}` : null),
    ),
  };

  const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
  ]);
  const webpBytes = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WEBPVP8 '),
  ]);

  const therapistId = 'therapist-123';
  const patientId = 'patient-456';

  const storedPatient = {
    id: patientId,
    therapistId,
    firstName: 'John',
    lastName: 'Doe',
    email: 'john@example.com',
    dateOfBirth: new Date('1990-01-15'),
    gender: null,
    phoneNumber: null,
    status: 'ACTIVE',
    diagnosis: null,
    initialParalysisDegree: null,
    clinicalNotes: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    accessCodeHash: 'must-never-leak',
    photoKey: 'patient-photos/patient-456/current.jpg',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PatientsService,
        AccessCodeHasher,
        { provide: PrismaService, useValue: prisma },
        { provide: ObjectStorage, useValue: storage },
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => pinSecret },
        },
      ],
    }).compile();

    service = module.get(PatientsService);
  });

  describe('responses never expose accessCodeHash', () => {
    it.each([
      [
        'create',
        () => {
          prisma.patient.create.mockResolvedValue(storedPatient);
          return service.create(therapistId, {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john@example.com',
            dateOfBirth: '1990-01-15',
          });
        },
      ],
      [
        'findOne',
        () => {
          prisma.patient.findFirst.mockResolvedValue(storedPatient);
          return service.findOne(therapistId, patientId);
        },
      ],
      [
        'update',
        () => {
          prisma.patient.findFirst.mockResolvedValue(storedPatient);
          prisma.patient.update.mockResolvedValue(storedPatient);
          return service.update(therapistId, patientId, { diagnosis: 'x' });
        },
      ],
      [
        'remove',
        () => {
          prisma.patient.findFirst.mockResolvedValue(storedPatient);
          prisma.patient.update.mockResolvedValue({
            ...storedPatient,
            status: 'ARCHIVED',
          });
          return service.remove(therapistId, patientId);
        },
      ],
    ])('%s', async (_name, call) => {
      const response = await call();
      expect(response).not.toHaveProperty('accessCodeHash');
      expect(JSON.stringify(response)).not.toContain('must-never-leak');
      expect(response).not.toHaveProperty('photoKey');
      expect(response.photoUrl).toBe(
        `https://signed.example/${storedPatient.photoKey}`,
      );
    });
  });

  describe('email uniqueness', () => {
    const emailTaken = () =>
      new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`therapist_id`,`email`)',
        {
          code: 'P2002',
          clientVersion: 'test',
          meta: { target: ['therapist_id', 'email'] },
        },
      );

    const conflictOf = async (call: Promise<unknown>) => {
      const error: unknown = await call.catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(ConflictException);
      return (error as ConflictException).getResponse();
    };

    it('stores the email trimmed and lowercased on create', async () => {
      prisma.patient.create.mockResolvedValue(storedPatient);

      await service.create(therapistId, {
        firstName: 'John',
        lastName: 'Doe',
        email: '  John.Doe@Example.COM ',
        dateOfBirth: '1990-01-15',
      });

      expect(prisma.patient.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: 'john.doe@example.com' }),
      });
    });

    it('stores the email trimmed and lowercased on update', async () => {
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
      prisma.patient.update.mockResolvedValue(storedPatient);

      await service.update(therapistId, patientId, {
        email: 'Jane@Example.com',
      });

      expect(prisma.patient.update).toHaveBeenCalledWith({
        where: { id: patientId },
        data: { email: 'jane@example.com' },
      });
    });

    it('stores a patient without email as null', async () => {
      prisma.patient.create.mockResolvedValue(storedPatient);

      await service.create(therapistId, {
        firstName: 'John',
        lastName: 'Doe',
        email: '   ',
        dateOfBirth: '1990-01-15',
      });

      expect(prisma.patient.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ email: null }),
      });
    });

    it.each([null, ''])(
      'clears the email when updating it to %p',
      async (clearedEmail) => {
        prisma.patient.findFirst.mockResolvedValue(storedPatient);
        prisma.patient.update.mockResolvedValue(storedPatient);

        await service.update(therapistId, patientId, { email: clearedEmail });

        expect(prisma.patient.update).toHaveBeenCalledWith({
          where: { id: patientId },
          data: { email: null },
        });
      },
    );

    it('keeps the email when an update omits it', async () => {
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
      prisma.patient.update.mockResolvedValue(storedPatient);

      await service.update(therapistId, patientId, { firstName: 'Jane' });

      expect(prisma.patient.update).toHaveBeenCalledWith({
        where: { id: patientId },
        data: { firstName: 'Jane' },
      });
    });

    it('answers a specific conflict when creating with a taken email', async () => {
      prisma.patient.create.mockRejectedValueOnce(emailTaken());

      const response = await conflictOf(
        service.create(therapistId, {
          firstName: 'John',
          lastName: 'Doe',
          email: 'taken@example.com',
          dateOfBirth: '1990-01-15',
        }),
      );

      expect(response).toEqual({
        message: 'errors.patients.emailInUse',
        code: 'PATIENT_EMAIL_IN_USE',
      });
    });

    it('answers a specific conflict when updating to a taken email', async () => {
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
      prisma.patient.update.mockRejectedValueOnce(emailTaken());

      const response = await conflictOf(
        service.update(therapistId, patientId, { email: 'taken@example.com' }),
      );

      expect(response).toMatchObject({ code: 'PATIENT_EMAIL_IN_USE' });
    });

    it('lets other database errors through untouched', async () => {
      const otherViolation = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: 'P2002',
          clientVersion: 'test',
          meta: { target: ['access_code_hash'] },
        },
      );
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
      prisma.patient.update.mockRejectedValueOnce(otherViolation);

      await expect(
        service.update(therapistId, patientId, { diagnosis: 'x' }),
      ).rejects.toBe(otherViolation);
    });
  });

  describe('replacePhoto', () => {
    beforeEach(() => {
      storage.isAvailable.mockReturnValue(true);
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
    });

    it.each([
      ['image/jpeg', jpegBytes, /\.jpg$/],
      ['image/png', pngBytes, /\.png$/],
      ['image/webp', webpBytes, /\.webp$/],
    ])(
      'stores a %s under a fresh key, then deletes the previous photo',
      async (mimetype, buffer, extension) => {
        const result = await service.replacePhoto(therapistId, patientId, {
          buffer,
          mimetype,
        });

        const [[photoKey, body, contentType]] = storage.putObject.mock
          .calls as [[string, Buffer, string]];
        expect(photoKey).toMatch(
          new RegExp(`^patient-photos/${patientId}/[0-9a-f-]{36}`),
        );
        expect(photoKey).toMatch(extension);
        expect(body).toBe(buffer);
        expect(contentType).toBe(mimetype);
        expect(prisma.patient.update).toHaveBeenCalledWith({
          where: { id: patientId },
          data: { photoKey },
        });
        expect(storage.deleteObject).toHaveBeenCalledWith(
          storedPatient.photoKey,
        );
        expect(result).toEqual({
          photoUrl: `https://signed.example/${photoKey}`,
        });
      },
    );

    it.each([
      ['a missing file', undefined],
      [
        'a type outside JPEG, PNG and WebP',
        { buffer: Buffer.from('GIF89a'), mimetype: 'image/gif' },
      ],
      [
        'content that does not match the declared type',
        { buffer: pngBytes, mimetype: 'image/jpeg' },
      ],
    ])('rejects %s with 400', async (_case, photo) => {
      await expect(
        service.replacePhoto(therapistId, patientId, photo),
      ).rejects.toThrow(BadRequestException);
      expect(storage.putObject).not.toHaveBeenCalled();
    });

    it('answers 503 when storage is not configured', async () => {
      storage.isAvailable.mockReturnValue(false);

      await expect(
        service.replacePhoto(therapistId, patientId, {
          buffer: jpegBytes,
          mimetype: 'image/jpeg',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    });

    it("answers 404 for another therapist's patient before reading the file", async () => {
      prisma.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.replacePhoto('other-therapist', patientId, undefined),
      ).rejects.toThrow(NotFoundException);
      expect(storage.putObject).not.toHaveBeenCalled();
    });

    it('keeps the new photo when the previous one cannot be deleted', async () => {
      storage.deleteObject.mockRejectedValueOnce(new Error('S3 down'));

      await expect(
        service.replacePhoto(therapistId, patientId, {
          buffer: jpegBytes,
          mimetype: 'image/jpeg',
        }),
      ).resolves.toHaveProperty('photoUrl');
    });
  });

  describe('removePhoto', () => {
    beforeEach(() => storage.isAvailable.mockReturnValue(true));

    it('clears the key and deletes the stored object', async () => {
      prisma.patient.findFirst.mockResolvedValue(storedPatient);

      await service.removePhoto(therapistId, patientId);

      expect(prisma.patient.update).toHaveBeenCalledWith({
        where: { id: patientId },
        data: { photoKey: null },
      });
      expect(storage.deleteObject).toHaveBeenCalledWith(storedPatient.photoKey);
    });

    it('does nothing when the patient has no photo', async () => {
      prisma.patient.findFirst.mockResolvedValue({
        ...storedPatient,
        photoKey: null,
      });

      await service.removePhoto(therapistId, patientId);

      expect(prisma.patient.update).not.toHaveBeenCalled();
      expect(storage.deleteObject).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('returns a page of the therapist patients', async () => {
      prisma.patient.findMany.mockResolvedValue([storedPatient]);
      prisma.patient.count.mockResolvedValue(1);

      const result = await service.findAll(therapistId);

      expect(result).toMatchObject({ total: 1, page: 1, limit: 20 });
      expect(result.data[0]).not.toHaveProperty('accessCodeHash');
    });
  });

  describe('findOne', () => {
    it('throws NotFoundException for a patient of another therapist', async () => {
      prisma.patient.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('other-therapist', patientId),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.patient.findFirst).toHaveBeenCalledWith({
        where: { id: patientId, therapistId: 'other-therapist' },
      });
    });
  });

  describe('remove', () => {
    it('archives instead of deleting', async () => {
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
      prisma.patient.update.mockResolvedValue({
        ...storedPatient,
        status: 'ARCHIVED',
      });

      const result = await service.remove(therapistId, patientId);

      expect(prisma.patient.update).toHaveBeenCalledWith({
        where: { id: patientId },
        data: { status: 'ARCHIVED' },
      });
      expect(result.status).toBe('ARCHIVED');
    });
  });

  describe('generateAccessCode', () => {
    beforeEach(() => {
      prisma.patient.findFirst.mockResolvedValue(storedPatient);
      prisma.patient.update.mockResolvedValue(storedPatient);
    });

    it('draws the PIN from crypto.randomInt and stores only its HMAC', async () => {
      prisma.patient.findUnique.mockResolvedValue(null);

      const result = await service.generateAccessCode(therapistId, patientId);

      expect(crypto.randomInt).toHaveBeenCalledWith(0, 1_000_000);
      expect(result).toEqual({
        accessCode: expect.stringMatching(/^\d{6}$/),
        patientId,
      });
      expect(prisma.patient.update).toHaveBeenCalledWith({
        where: { id: patientId },
        data: { accessCodeHash: hashAccessCode(result.accessCode, pinSecret) },
      });
    });

    it('keeps zero-padded PINs six digits long', async () => {
      prisma.patient.findUnique.mockResolvedValue(null);
      (crypto.randomInt as unknown as jest.Mock).mockReturnValueOnce(42);

      const result = await service.generateAccessCode(therapistId, patientId);

      expect(result.accessCode).toBe('000042');
    });

    it('draws again when the PIN collides with another patient', async () => {
      prisma.patient.findUnique
        .mockResolvedValueOnce({ id: 'someone-else' })
        .mockResolvedValueOnce(null);

      await service.generateAccessCode(therapistId, patientId);

      expect(prisma.patient.findUnique).toHaveBeenCalledTimes(2);
      expect(prisma.patient.update).toHaveBeenCalledTimes(1);
    });
  });
});
