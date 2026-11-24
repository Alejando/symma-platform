import type { Patient } from '@prisma/client';
import type { PatientResponse } from '@symma/shared-types';
import type { ObjectStorage } from '../storage/object-storage.service';
import { utcCalendarDay } from '../calendar/calendar-days';

export type PublicPatient = Omit<Patient, 'accessCodeHash'>;

export async function toPatientResponse(
  patient: PublicPatient,
  storage: ObjectStorage,
): Promise<PatientResponse> {
  return {
    id: patient.id,
    therapistId: patient.therapistId,
    firstName: patient.firstName,
    lastName: patient.lastName,
    dateOfBirth: patient.dateOfBirth
      ? utcCalendarDay(patient.dateOfBirth)
      : null,
    gender: patient.gender,
    phoneNumber: patient.phoneNumber,
    email: patient.email,
    status: patient.status,
    diagnosis: patient.diagnosis,
    initialParalysisDegree: patient.initialParalysisDegree,
    clinicalNotes: patient.clinicalNotes,
    emergencyContactName: patient.emergencyContactName,
    emergencyContactPhone: patient.emergencyContactPhone,
    photoUrl: await storage.createReadUrl(patient.photoKey),
    createdAt: patient.createdAt.toISOString(),
    updatedAt: patient.updatedAt.toISOString(),
  };
}
