import { BadRequestException } from '@nestjs/common';
import { IsString } from 'class-validator';
import { InputValidationPipe } from './input-validation.pipe';

class LoginBody {
  @IsString()
  email: string;
}

describe('InputValidationPipe', () => {
  const pipe = new InputValidationPipe({ whitelist: true, transform: true });
  const metadata = { type: 'body' as const, metatype: LoginBody };

  it('answers 400 for a body nested too deeply to transform', async () => {
    const deeplyNested = {
      email: 'a@b.co',
      extra: JSON.parse('['.repeat(20000) + ']'.repeat(20000)) as unknown,
    };

    await expect(pipe.transform(deeplyNested, metadata)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('still validates ordinary bodies', async () => {
    await expect(
      pipe.transform({ email: 'a@b.co' }, metadata),
    ).resolves.toBeInstanceOf(LoginBody);
  });
});
