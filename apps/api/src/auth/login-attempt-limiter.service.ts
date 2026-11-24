import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;

/** Failures live in the database so the limit survives restarts and holds across API instances. */
@Injectable()
export class LoginAttemptLimiter {
  constructor(private readonly prisma: PrismaService) {}

  async assertAllowed(clientKey: string, now = new Date()): Promise<void> {
    const recentFailures = await this.prisma.loginAttempt.count({
      where: { clientKey, failedAt: { gt: windowStart(now) } },
    });

    if (recentFailures >= MAX_FAILED_LOGIN_ATTEMPTS) {
      throw new HttpException(
        'errors.auth.tooManyAttempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordFailure(clientKey: string, now = new Date()): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.loginAttempt.deleteMany({
        where: { failedAt: { lte: windowStart(now) } },
      }),
      this.prisma.loginAttempt.create({ data: { clientKey, failedAt: now } }),
    ]);
  }

  async reset(clientKey: string): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({ where: { clientKey } });
  }
}

function windowStart(now: Date): Date {
  return new Date(now.getTime() - FAILED_LOGIN_WINDOW_MS);
}
