import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import type {
  AccessCodeResponse,
  PaginatedResponse,
  PatientPhotoResponse,
  PatientResponse,
} from '@symma/shared-types';
import { AccessCodeHasher } from '../auth/access-code-hasher.service';
import { generateAccessCode } from '../auth/access-code';
import { type PublicPatient, toPatientResponse } from './patient-response';
import {
  patientPhotoKeyFor,
  type UploadedPhoto,
  verifiedPhotoContentType,
} from './patient-photo';
import { ObjectStorage } from '../storage/object-storage.service';
import { rejectingTakenEmail } from './patient-email';
import { normalizeOptionalEmail } from '../common/email';

const MAX_ACCESS_CODE_GENERATION_ATTEMPTS = 20;

@Injectable()
export class PatientsService {
  private readonly logger = new Logger(PatientsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly accessCodeHasher: AccessCodeHasher,
    private readonly storage: ObjectStorage,
  ) {}

  async create(
    therapistId: string,
    createPatientDto: CreatePatientDto,
  ): Promise<PatientResponse> {
    const patient = await rejectingTakenEmail(
      this.prisma.patient.create({
        data: {
          ...createPatientDto,
          email: normalizeOptionalEmail(createPatientDto.email),
          dateOfBirth: new Date(createPatientDto.dateOfBirth),
          therapistId,
        },
      }),
    );
    return toPatientResponse(patient, this.storage);
  }

  async findAll(
    therapistId: string,
    options: { search?: string; page?: number; limit?: number } = {},
  ): Promise<PaginatedResponse<PatientResponse>> {
    const { search, page = 1, limit = 20 } = options;
    const skip = (page - 1) * limit;

    const where = {
      therapistId,
      status: { not: 'ARCHIVED' as const },
      ...(search && {
        OR: [
          { firstName: { contains: search, mode: 'insensitive' as const } },
          { lastName: { contains: search, mode: 'insensitive' as const } },
          { email: { contains: search, mode: 'insensitive' as const } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.patient.count({ where }),
    ]);

    return {
      data: await Promise.all(
        data.map((patient) => toPatientResponse(patient, this.storage)),
      ),
      total,
      page,
      limit,
    };
  }

  async findOne(therapistId: string, id: string): Promise<PatientResponse> {
    return toPatientResponse(
      await this.findOwnedPatient(therapistId, id),
      this.storage,
    );
  }

  async update(
    therapistId: string,
    id: string,
    updatePatientDto: UpdatePatientDto,
  ): Promise<PatientResponse> {
    await this.findOwnedPatient(therapistId, id);

    const { dateOfBirth, email, ...fields } = updatePatientDto;
    const patient = await rejectingTakenEmail(
      this.prisma.patient.update({
        where: { id },
        data: {
          ...fields,
          ...(email !== undefined && { email: normalizeOptionalEmail(email) }),
          ...(dateOfBirth && { dateOfBirth: new Date(dateOfBirth) }),
        },
      }),
    );
    return toPatientResponse(patient, this.storage);
  }

  async remove(therapistId: string, id: string): Promise<PatientResponse> {
    await this.findOwnedPatient(therapistId, id);

    const patient = await this.prisma.patient.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
    return toPatientResponse(patient, this.storage);
  }

  async replacePhoto(
    therapistId: string,
    id: string,
    photo: UploadedPhoto | undefined,
  ): Promise<PatientPhotoResponse> {
    const { photoKey: previousKey } = await this.findOwnedPatient(
      therapistId,
      id,
    );

    if (!photo) {
      throw new BadRequestException('errors.patients.photoRequired');
    }
    const contentType = verifiedPhotoContentType(photo);
    if (!contentType) {
      throw new BadRequestException('errors.patients.photoInvalidType');
    }
    if (!this.storage.isAvailable()) {
      throw new ServiceUnavailableException('errors.storage.unavailable');
    }

    const photoKey = patientPhotoKeyFor(id, contentType);
    await this.storage.putObject(photoKey, photo.buffer, contentType);
    await this.prisma.patient.update({ where: { id }, data: { photoKey } });
    await this.deleteStoredPhoto(previousKey);

    return { photoUrl: (await this.storage.createReadUrl(photoKey))! };
  }

  async removePhoto(therapistId: string, id: string): Promise<void> {
    const { photoKey } = await this.findOwnedPatient(therapistId, id);
    if (!photoKey) {
      return;
    }

    await this.prisma.patient.update({
      where: { id },
      data: { photoKey: null },
    });
    await this.deleteStoredPhoto(photoKey);
  }

  /** The database no longer points at the object, so a failed delete only leaves an orphan behind. */
  private async deleteStoredPhoto(photoKey: string | null): Promise<void> {
    if (!photoKey || !this.storage.isAvailable()) {
      return;
    }
    try {
      await this.storage.deleteObject(photoKey);
    } catch (error) {
      this.logger.warn(`Could not delete patient photo ${photoKey}: ${error}`);
    }
  }

  /** The plain PIN is returned only here, once; only its HMAC is stored. */
  async generateAccessCode(
    therapistId: string,
    patientId: string,
  ): Promise<AccessCodeResponse> {
    await this.findOwnedPatient(therapistId, patientId);

    for (
      let attempt = 0;
      attempt < MAX_ACCESS_CODE_GENERATION_ATTEMPTS;
      attempt++
    ) {
      const accessCode = generateAccessCode();
      const accessCodeHash = this.accessCodeHasher.hash(accessCode);
      const collision = await this.prisma.patient.findUnique({
        where: { accessCodeHash },
        select: { id: true },
      });

      if (!collision) {
        await this.prisma.patient.update({
          where: { id: patientId },
          data: { accessCodeHash },
        });
        return { accessCode, patientId };
      }
    }

    throw new ServiceUnavailableException(
      'errors.patients.accessCodeExhausted',
    );
  }

  async revokeAccessCode(
    therapistId: string,
    patientId: string,
  ): Promise<void> {
    await this.findOwnedPatient(therapistId, patientId);

    await this.prisma.patient.update({
      where: { id: patientId },
      data: { accessCodeHash: null },
    });
  }

  async hasAccessCode(
    therapistId: string,
    patientId: string,
  ): Promise<boolean> {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, therapistId },
      select: { accessCodeHash: true },
    });

    if (!patient) {
      throw new NotFoundException('errors.patients.notFound');
    }

    return patient.accessCodeHash !== null;
  }

  private async findOwnedPatient(
    therapistId: string,
    id: string,
  ): Promise<PublicPatient> {
    const patient = await this.prisma.patient.findFirst({
      where: { id, therapistId },
    });

    if (!patient) {
      throw new NotFoundException('errors.patients.notFound');
    }

    return patient;
  }
}
