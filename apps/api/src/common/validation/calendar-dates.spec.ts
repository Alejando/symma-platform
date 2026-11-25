import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePatientDto } from '../../patients/dto/create-patient.dto';
import { CreateRoutineDto } from '../../routines/dto/create-routine.dto';
import { CreateSessionDto } from '../../sessions/dto/create-session.dto';

type DtoClass = new () => object;

const invalidProperties = async (dto: DtoClass, body: object) =>
  (
    await validate(plainToInstance(dto, body), { skipMissingProperties: true })
  ).map((error) => error.property);

describe('Date fields', () => {
  it.each<[string, DtoClass, string]>([
    ['patient dateOfBirth', CreatePatientDto, 'dateOfBirth'],
    ['routine startDate', CreateRoutineDto, 'startDate'],
    ['routine endDate', CreateRoutineDto, 'endDate'],
    ['session startTime', CreateSessionDto, 'startTime'],
  ])(
    'reject an impossible calendar day in %s',
    async (_field, dto, property) => {
      expect(
        await invalidProperties(dto, { [property]: '2026-02-31' }),
      ).toContain(property);
    },
  );

  it.each<[string, DtoClass, string, string]>([
    ['patient dateOfBirth', CreatePatientDto, 'dateOfBirth', '2024-02-29'],
    [
      'routine startDate',
      CreateRoutineDto,
      'startDate',
      '2026-11-24T00:00:00.000Z',
    ],
    [
      'session startTime',
      CreateSessionDto,
      'startTime',
      '2026-11-24T05:30:00.123Z',
    ],
  ])('accept a real day in %s', async (_field, dto, property, value) => {
    expect(await invalidProperties(dto, { [property]: value })).not.toContain(
      property,
    );
  });
});
