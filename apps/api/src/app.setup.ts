import { INestApplication } from '@nestjs/common';
import { validationExceptionFactory } from './common/validation/validation-exception.factory';
import { InputValidationPipe } from './common/validation/input-validation.pipe';

export const API_PREFIX = 'api/v1';

export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(
    new InputValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );
}
