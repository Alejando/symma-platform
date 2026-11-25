import {
  IsString,
  IsNotEmpty,
  IsDateString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsUUID,
  IsInt,
  Min,
  IsBoolean,
  IsNumber,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import type {
  CreateRoutineRequest,
  RoutineItemRequest,
} from '@symma/shared-types';
import {
  ENGAGE_THRESHOLD_RANGE,
  RELEASE_THRESHOLD_RANGE,
  ReleasesBelowEngage,
} from '../routine-item-thresholds';

export class CreateRoutineItemDto implements RoutineItemRequest {
  @IsString()
  @IsNotEmpty()
  exerciseId: string;

  @IsInt()
  @Min(1)
  sets: number;

  @IsInt()
  @Min(1)
  repsPerSet: number;

  @IsInt()
  @Min(0)
  targetHoldSeconds: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  restBetweenSets?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  difficultyLevel?: number;

  @IsOptional()
  @IsBoolean()
  strictMode?: boolean;

  @IsOptional()
  @IsBoolean()
  allowSkip?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(ENGAGE_THRESHOLD_RANGE.min)
  @Max(ENGAGE_THRESHOLD_RANGE.max)
  @ReleasesBelowEngage()
  engageThreshold?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(RELEASE_THRESHOLD_RANGE.min)
  @Max(RELEASE_THRESHOLD_RANGE.max)
  @ReleasesBelowEngage()
  releaseThreshold?: number | null;
}

export class CreateRoutineDto implements CreateRoutineRequest {
  @IsUUID()
  @IsNotEmpty()
  patientId: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsDateString({ strict: true })
  @IsNotEmpty()
  startDate: string;

  @IsOptional()
  @IsDateString({ strict: true })
  endDate?: string;

  @IsOptional()
  @IsString()
  therapistNotes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateRoutineItemDto)
  items: CreateRoutineItemDto[];
}
