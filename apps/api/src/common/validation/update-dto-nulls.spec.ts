import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdatePatientDto } from '../../patients/dto/update-patient.dto';
import { UpdateRoutineDto } from '../../routines/dto/update-routine.dto';
import { UpdateExerciseDto } from '../../exercises/dto/update-exercise.dto';

type DtoClass = new () => object;

const invalidProperties = async (dto: DtoClass, body: object) =>
  (await validate(plainToInstance(dto, body))).map((error) => error.property);

describe('Update DTOs', () => {
  it.each<[string, DtoClass, Record<string, null>]>([
    [
      'patient',
      UpdatePatientDto,
      {
        firstName: null,
        lastName: null,
        email: null,
        dateOfBirth: null,
        status: null,
      },
    ],
    ['routine', UpdateRoutineDto, { name: null, startDate: null }],
    [
      'exercise',
      UpdateExerciseDto,
      { keyName: null, name: null, type: null, category: null },
    ],
  ])(
    'reject null for the %s fields required on create',
    async (_entity, dto, nulls) => {
      expect((await invalidProperties(dto, nulls)).sort()).toEqual(
        Object.keys(nulls).sort(),
      );
    },
  );

  it.each<[string, DtoClass, Record<string, null>]>([
    [
      'patient',
      UpdatePatientDto,
      { phoneNumber: null, diagnosis: null, gender: null },
    ],
    ['routine', UpdateRoutineDto, { therapistNotes: null, endDate: null }],
    [
      'exercise',
      UpdateExerciseDto,
      { description: null, mobileModule: null, assetAnimationUrl: null },
    ],
  ])('accept null to clear optional %s fields', async (_entity, dto, nulls) => {
    expect(await invalidProperties(dto, nulls)).toEqual([]);
  });

  it.each<[string, DtoClass]>([
    ['patient', UpdatePatientDto],
    ['routine', UpdateRoutineDto],
    ['exercise', UpdateExerciseDto],
  ])('accept an empty %s update', async (_entity, dto) => {
    expect(await invalidProperties(dto, {})).toEqual([]);
  });
});
