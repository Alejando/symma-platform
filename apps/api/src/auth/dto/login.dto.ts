import { IsEmail, IsNotEmpty, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import type { LoginRequest } from '@symma/shared-types';
import { normalizeEmailInput } from '../../common/email';

export class LoginDto implements LoginRequest {
  @Transform(({ value }) => normalizeEmailInput(value))
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
