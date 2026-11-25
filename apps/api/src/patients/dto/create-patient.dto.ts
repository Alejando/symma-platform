import {
  IsString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsIn,
  IsInt,
  Min,
  Max,
  IsDateString,
} from 'class-validator';
import { Transform } from 'class-transformer';
import type { CreatePatientRequest, Gender } from '@symma/shared-types';
import { normalizeOptionalEmailInput } from '../../common/email';

const GENDER_VALUES: Gender[] = ['MALE', 'FEMALE', 'OTHER'];

export class CreatePatientDto implements CreatePatientRequest {
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @IsString()
  @IsNotEmpty()
  lastName: string;

  @Transform(({ value }) => normalizeOptionalEmailInput(value))
  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsDateString({ strict: true })
  @IsNotEmpty()
  dateOfBirth: string;

  @IsOptional()
  @IsIn(GENDER_VALUES)
  gender?: Gender;

  @IsOptional()
  @IsString()
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  diagnosis?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  initialParalysisDegree?: number;

  @IsOptional()
  @IsString()
  clinicalNotes?: string;

  @IsOptional()
  @IsString()
  emergencyContactName?: string;

  @IsOptional()
  @IsString()
  emergencyContactPhone?: string;
}
