import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePatientDto } from './create-patient.dto';

const requiredFields = {
  firstName: 'Ana',
  lastName: 'Reyes',
  dateOfBirth: '1990-05-01',
};

async function parsed(body: object) {
  const dto = plainToInstance(CreatePatientDto, body);
  const errors = await validate(dto);
  return { dto, invalid: errors.map((error) => error.property) };
}

describe('CreatePatientDto email', () => {
  it('is optional', async () => {
    expect((await parsed(requiredFields)).invalid).toEqual([]);
  });

  it.each(['', '   ', null])('turns %p into no email', async (email) => {
    const { dto, invalid } = await parsed({ ...requiredFields, email });

    expect(invalid).toEqual([]);
    expect(dto.email).toBeNull();
  });

  it('normalizes a present email', async () => {
    const { dto, invalid } = await parsed({
      ...requiredFields,
      email: ' Ana.Reyes@Example.COM ',
    });

    expect(invalid).toEqual([]);
    expect(dto.email).toBe('ana.reyes@example.com');
  });

  it('still rejects a malformed email', async () => {
    expect(
      (await parsed({ ...requiredFields, email: 'ana@' })).invalid,
    ).toEqual(['email']);
  });
});
