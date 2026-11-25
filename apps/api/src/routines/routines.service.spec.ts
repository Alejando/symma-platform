import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { RoutinesService } from './routines.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoutineDto } from './dto/create-routine.dto';
import { ObjectStorage } from '../storage/object-storage.service';
import { AppCalendar } from '../calendar/app-calendar.service';
import { ConfigService } from '@nestjs/config';
import { AppI18nModule } from '../i18n/i18n.module';

const EVENING_IN_MEXICO_CITY = new Date('2026-11-23T02:30:00Z');
const MEXICO_CITY_TODAY = new Date('2026-11-22T00:00:00.000Z');

describe('RoutinesService', () => {
  let service: RoutinesService;

  const prisma = {
    $transaction: jest.fn(),
    routine: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findMany: jest.fn(),
      delete: jest.fn(),
    },
    routineItem: { deleteMany: jest.fn(), createMany: jest.fn() },
    patient: { findFirst: jest.fn() },
  };

  const therapistId = 'therapist-1';
  const patientId = 'patient-1';

  const storedPatient = {
    id: patientId,
    therapistId,
    firstName: 'Ana',
    lastName: 'Reyes',
    dateOfBirth: new Date('1990-05-01T00:00:00Z'),
    gender: null,
    phoneNumber: null,
    email: 'ana@example.com',
    status: 'ACTIVE',
    diagnosis: null,
    initialParalysisDegree: null,
    clinicalNotes: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    photoKey: 'patient-photos/patient-1/photo.jpg',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  const storedRoutine = (overrides: Record<string, unknown> = {}) => ({
    id: 'routine-1',
    patientId,
    name: 'Phase 2',
    status: 'ACTIVE',
    startDate: new Date('2026-01-01T00:00:00Z'),
    endDate: null,
    therapistNotes: null,
    items: [
      {
        exerciseId: 'exercise-1',
        sets: 3,
        repsPerSet: 10,
        targetHoldSeconds: 5,
        difficultyLevel: 1,
        restBetweenSets: 30,
        strictMode: false,
        allowSkip: true,
        engageThreshold: 0.9,
        releaseThreshold: 0.6,
      },
    ],
    patient: storedPatient,
    _count: { sessions: 0 },
    ...overrides,
  });

  const NEXT_MONTH = new Date('2026-12-22T00:00:00.000Z');

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.routine.findMany.mockResolvedValue([
      { id: 'previous-routine', startDate: new Date('2026-01-01T00:00:00Z') },
    ]);
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => Promise<unknown>) => work(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      imports: [AppI18nModule],
      providers: [
        RoutinesService,
        AppCalendar,
        { provide: ConfigService, useValue: { get: () => undefined } },
        { provide: PrismaService, useValue: prisma },
        {
          provide: ObjectStorage,
          useValue: {
            createReadUrl: (key: string | null) =>
              Promise.resolve(key ? `https://signed.example/${key}` : null),
          },
        },
      ],
    }).compile();

    service = module.get(RoutinesService);
    jest.useFakeTimers({
      now: EVENING_IN_MEXICO_CITY,
      doNotFake: ['nextTick', 'setImmediate'],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('findOne', () => {
    it('returns the patient with the same date-only birth date as the patients endpoints', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());

      const routine = await service.findOne(therapistId, 'routine-1');

      expect(routine.patient.dateOfBirth).toBe('1990-05-01');
      expect(routine.sessionsCount).toBe(0);
    });

    it('signs the patient photo and never exposes its storage key', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());

      const routine = await service.findOne(therapistId, 'routine-1');

      expect(routine.patient.photoUrl).toBe(
        'https://signed.example/patient-photos/patient-1/photo.jpg',
      );
      expect(JSON.stringify(routine)).not.toContain('"photoKey"');
    });
  });

  describe('create', () => {
    const dto: CreateRoutineDto = {
      patientId,
      name: 'Phase 3',
      startDate: '2026-03-01T00:00:00Z',
      items: [
        {
          exerciseId: 'exercise-1',
          sets: 3,
          repsPerSet: 10,
          targetHoldSeconds: 5,
        },
      ],
    };

    it('archives the previous ACTIVE routine and creates the new one ACTIVE', async () => {
      prisma.patient.findFirst.mockResolvedValue({ id: patientId });
      prisma.routine.create.mockResolvedValue(
        storedRoutine({ id: 'routine-2' }),
      );

      await service.create(therapistId, dto);

      expect(prisma.routine.update).toHaveBeenCalledWith({
        where: { id: 'previous-routine' },
        data: { status: 'ARCHIVED', endDate: MEXICO_CITY_TODAY },
      });
      expect(prisma.routine.updateMany).toHaveBeenCalledWith({
        where: { patientId, status: 'ACTIVE' },
        data: { status: 'ARCHIVED' },
      });
      expect(prisma.routine.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'ACTIVE',
            items: {
              create: [
                expect.objectContaining({
                  exerciseId: 'exercise-1',
                  orderIndex: 0,
                  sets: 3,
                  restBetweenSets: 60,
                  engageThreshold: null,
                  releaseThreshold: null,
                }),
              ],
            },
          }),
        }),
      );
    });

    it("rejects another therapist's patient", async () => {
      prisma.patient.findFirst.mockResolvedValue(null);

      await expect(service.create(therapistId, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.routine.create).not.toHaveBeenCalled();
    });
  });

  describe('clone', () => {
    it('creates a DRAFT copy and leaves the original untouched', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());
      prisma.routine.create.mockResolvedValue(
        storedRoutine({ id: 'routine-copy', status: 'DRAFT' }),
      );

      await service.clone(therapistId, 'routine-1', 'es');

      expect(prisma.routine.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'DRAFT',
            name: 'Phase 2 (Copia)',
            items: {
              create: [
                expect.objectContaining({
                  engageThreshold: 0.9,
                  releaseThreshold: 0.6,
                }),
              ],
            },
          }),
        }),
      );
      expect(prisma.routine.update).not.toHaveBeenCalled();
      expect(prisma.routine.updateMany).not.toHaveBeenCalled();
    });

    it('suffixes the copy in the language of the request', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());
      prisma.routine.create.mockResolvedValue(
        storedRoutine({ id: 'routine-copy', status: 'DRAFT' }),
      );

      await service.clone(therapistId, 'routine-1', 'en');

      expect(prisma.routine.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ name: 'Phase 2 (Copy)' }),
        }),
      );
    });

    it('starts the copy on the current day in Mexico City, not in UTC', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());
      prisma.routine.create.mockResolvedValue(
        storedRoutine({ id: 'routine-copy', status: 'DRAFT' }),
      );

      await service.clone(therapistId, 'routine-1', 'es');

      expect(prisma.routine.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ startDate: MEXICO_CITY_TODAY }),
        }),
      );
    });
  });

  describe('activate', () => {
    it('archives the other ACTIVE routine and activates this one in one transaction', async () => {
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({ status: 'DRAFT' }),
      );
      prisma.routine.update.mockResolvedValue(storedRoutine());

      await service.activate(therapistId, 'routine-1');

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.routine.update).toHaveBeenCalledWith({
        where: { id: 'previous-routine' },
        data: { status: 'ARCHIVED', endDate: MEXICO_CITY_TODAY },
      });
      expect(prisma.routine.updateMany).toHaveBeenCalledWith({
        where: { patientId, status: 'ACTIVE' },
        data: { status: 'ARCHIVED' },
      });
      expect(prisma.routine.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'routine-1' },
          data: { status: 'ACTIVE' },
        }),
      );
    });

    it('ends a replaced routine that had not started yet on its start date', async () => {
      prisma.routine.findMany.mockResolvedValue([
        { id: 'previous-routine', startDate: NEXT_MONTH },
      ]);
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({ status: 'DRAFT' }),
      );
      prisma.routine.update.mockResolvedValue(storedRoutine());

      await service.activate(therapistId, 'routine-1');

      expect(prisma.routine.update).toHaveBeenCalledWith({
        where: { id: 'previous-routine' },
        data: { status: 'ARCHIVED', endDate: NEXT_MONTH },
      });
    });

    it('clears the end date when an archived routine is reactivated', async () => {
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({
          status: 'ARCHIVED',
          endDate: new Date('2026-02-01T00:00:00Z'),
        }),
      );
      prisma.routine.update.mockResolvedValue(storedRoutine());

      await service.activate(therapistId, 'routine-1');

      expect(prisma.routine.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'ACTIVE', endDate: null },
        }),
      );
    });

    it('is a no-op for an already ACTIVE routine', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());

      const result = await service.activate(therapistId, 'routine-1');

      expect(result.status).toBe('ACTIVE');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("answers NotFound for another therapist's routine", async () => {
      prisma.routine.findFirst.mockResolvedValue(null);

      await expect(service.activate(therapistId, 'routine-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('refuses to replace exercises once sessions exist', async () => {
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({ _count: { sessions: 2 } }),
      );

      await expect(
        service.update(therapistId, 'routine-1', {
          items: [
            {
              exerciseId: 'exercise-2',
              sets: 1,
              repsPerSet: 1,
              targetHoldSeconds: 0,
            },
          ],
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('accepts a routine that starts and ends on the same day', async () => {
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({
          status: 'ARCHIVED',
          endDate: new Date('2026-01-01T00:00:00Z'),
        }),
      );
      prisma.routine.update.mockResolvedValue(storedRoutine());

      await service.update(therapistId, 'routine-1', {
        name: 'Renamed',
        startDate: '2026-01-01',
      });

      expect(prisma.routine.update).toHaveBeenCalled();
    });

    it('rejects an end date before the start date', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());

      await expect(
        service.update(therapistId, 'routine-1', {
          startDate: '2026-02-01',
          endDate: '2026-01-31',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('archives a routine with sessions', async () => {
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({ _count: { sessions: 1 } }),
      );

      await service.remove(therapistId, 'routine-1');

      expect(prisma.routine.update).toHaveBeenCalledWith({
        where: { id: 'routine-1' },
        data: { status: 'ARCHIVED', endDate: MEXICO_CITY_TODAY },
      });
      expect(prisma.routine.delete).not.toHaveBeenCalled();
    });

    it('ends a routine archived before its start date on that start date', async () => {
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({ _count: { sessions: 1 }, startDate: NEXT_MONTH }),
      );

      await service.remove(therapistId, 'routine-1');

      expect(prisma.routine.update).toHaveBeenCalledWith({
        where: { id: 'routine-1' },
        data: { status: 'ARCHIVED', endDate: NEXT_MONTH },
      });
    });

    it('keeps a planned end date when archiving', async () => {
      const plannedEnd = new Date('2026-12-31T00:00:00Z');
      prisma.routine.findFirst.mockResolvedValue(
        storedRoutine({ _count: { sessions: 1 }, endDate: plannedEnd }),
      );

      await service.remove(therapistId, 'routine-1');

      expect(prisma.routine.update).toHaveBeenCalledWith({
        where: { id: 'routine-1' },
        data: { status: 'ARCHIVED', endDate: plannedEnd },
      });
    });

    it('deletes a routine without sessions', async () => {
      prisma.routine.findFirst.mockResolvedValue(storedRoutine());

      await service.remove(therapistId, 'routine-1');

      expect(prisma.routine.delete).toHaveBeenCalledWith({
        where: { id: 'routine-1' },
      });
    });
  });
});
