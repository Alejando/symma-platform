import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Application } from 'express';
import { validationExceptionFactory } from './common/validation/validation-exception.factory';
import { InputValidationPipe } from './common/validation/input-validation.pipe';
import { parseTrustProxy } from './config/trust-proxy';

export const API_PREFIX = 'api/v1';

export function configureApp(app: INestApplication): void {
  const server = app.getHttpAdapter().getInstance() as Application;
  server.set(
    'trust proxy',
    parseTrustProxy(app.get(ConfigService).get<string>('TRUST_PROXY')),
  );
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
