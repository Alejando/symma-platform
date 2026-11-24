import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;

/**
 * Failures live in the database so the limit survives restarts and holds across API instances.
 * Every attempt is stored as a failure before the PIN is checked, so concurrent guesses count
 * against each other, and only the attempt that succeeds is discarded: logging in with a known
 * PIN never erases earlier failures.
 */
@Injectable()
export class LoginAttemptLimiter {
  constructor(private readonly prisma: PrismaService) {}

  async recordAttempt(clientKey: string, now = new Date()): Promise<string> {
    const [, attempt] = await this.prisma.$transaction([
      this.prisma.loginAttempt.deleteMany({
        where: { failedAt: { lte: windowStart(now) } },
      }),
      this.prisma.loginAttempt.create({
        data: { clientKey, failedAt: now },
        select: { id: true },
      }),
    ]);

    const attemptsInWindow = await this.prisma.loginAttempt.count({
      where: { clientKey, failedAt: { gt: windowStart(now) } },
    });

    if (attemptsInWindow > MAX_FAILED_LOGIN_ATTEMPTS) {
      await this.discardAttempt(attempt.id);
      throw new HttpException(
        'errors.auth.tooManyAttempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return attempt.id;
  }

  async discardAttempt(attemptId: string): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({ where: { id: attemptId } });
  }
}

function windowStart(now: Date): Date {
  return new Date(now.getTime() - FAILED_LOGIN_WINDOW_MS);
}
