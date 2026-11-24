import { PartialType } from '@nestjs/mapped-types';
import { IsIn, ValidateIf } from 'class-validator';
import { CreatePatientDto } from './create-patient.dto';
import type { PatientStatus } from '@symma/shared-types';

const PATIENT_STATUS_VALUES: PatientStatus[] = [
  'ACTIVE',
  'INACTIVE',
  'ARCHIVED',
];

export class UpdatePatientDto extends PartialType(CreatePatientDto, {
  skipNullProperties: false,
}) {
  @ValidateIf(
    (_patient: UpdatePatientDto, status: unknown) => status !== undefined,
  )
  @IsIn(PATIENT_STATUS_VALUES)
  status?: PatientStatus;
}
