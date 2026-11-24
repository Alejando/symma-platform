import { ConflictException } from '@nestjs/common';
import type { ApiErrorCode } from '@symma/shared-types';
import {
  isPrismaError,
  PRISMA_UNIQUE_VIOLATION,
} from '../common/prisma/prisma-errors';

export const PATIENT_EMAIL_IN_USE: ApiErrorCode = 'PATIENT_EMAIL_IN_USE';

/** Emails are unique regardless of case, so they are stored trimmed and lowercased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeEmailInput(value: unknown): unknown {
  return typeof value === 'string' ? normalizeEmail(value) : value;
}

export async function rejectingTakenEmail<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (isEmailUniqueViolation(error)) {
      throw new ConflictException({
        message: 'errors.patients.emailInUse',
        code: PATIENT_EMAIL_IN_USE,
      });
    }
    throw error;
  }
}

function isEmailUniqueViolation(error: unknown): boolean {
  if (!isPrismaError(error, PRISMA_UNIQUE_VIOLATION)) {
    return false;
  }
  const target: unknown = error.meta?.target;
  const fields = Array.isArray(target) ? target : [target];
  return fields.some((field) => String(field).includes('email'));
}
