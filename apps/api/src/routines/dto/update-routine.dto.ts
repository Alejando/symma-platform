import { PartialType, OmitType } from '@nestjs/mapped-types';
import { IsArray, ValidateNested, IsUUID, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateRoutineDto, CreateRoutineItemDto } from './create-routine.dto';

export class UpdateRoutineItemDto extends CreateRoutineItemDto {
  @IsOptional()
  @IsUUID()
  id?: string;
}

export class UpdateRoutineDto extends PartialType(
  OmitType(CreateRoutineDto, ['items', 'patientId'] as const),
  { skipNullProperties: false },
) {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateRoutineItemDto)
  items?: UpdateRoutineItemDto[];
}
