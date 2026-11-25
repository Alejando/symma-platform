import { Prisma } from '@prisma/client';

export const PRISMA_UNIQUE_VIOLATION = 'P2002';
export const PRISMA_FOREIGN_KEY_VIOLATION = 'P2003';
export const PRISMA_RECORD_NOT_FOUND = 'P2025';

export function isPrismaError(
  error: unknown,
  code: string,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === code
  );
}

/** PostgreSQL cannot store a NUL character in text (22021) nor in jsonb (22P05). */
const POSTGRES_UNSTORABLE_TEXT_CODES = ['22021', '22P05'];

export function isUnstorableTextError(error: unknown): boolean {
  return (
    (error instanceof Prisma.PrismaClientUnknownRequestError ||
      error instanceof Prisma.PrismaClientKnownRequestError) &&
    POSTGRES_UNSTORABLE_TEXT_CODES.some((code) =>
      error.message.includes(`code: "${code}"`),
    )
  );
}
