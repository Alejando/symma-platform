import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;

export interface AttemptLimit {
  clientKey: string;
  maxFailures: number;
}

export interface RecordedAttempt {
  ids: string[];
}

/**
 * Failures live in the database so the limits survive restarts and hold across API instances.
 * Every attempt is stored as a failure under each of its keys before the credentials are checked,
 * so concurrent guesses count against each other, and only the attempt that succeeds is discarded:
 * logging in with known credentials never erases earlier failures.
 */
@Injectable()
export class LoginAttemptLimiter {
  constructor(private readonly prisma: PrismaService) {}

  async limitedLogin<T>(
    limits: AttemptLimit[],
    login: () => Promise<T>,
  ): Promise<T> {
    const attempt = await this.recordAttempt(limits);

    try {
      const response = await login();
      await this.discardAttempt(attempt);
      return response;
    } catch (error) {
      if (!(error instanceof UnauthorizedException)) {
        await this.discardAttempt(attempt);
      }
      throw error;
    }
  }

  async recordAttempt(
    limits: AttemptLimit[],
    now = new Date(),
  ): Promise<RecordedAttempt> {
    const [, created] = await this.prisma.$transaction([
      this.prisma.loginAttempt.deleteMany({
        where: { failedAt: { lte: windowStart(now) } },
      }),
      this.prisma.loginAttempt.createManyAndReturn({
        data: limits.map(({ clientKey }) => ({ clientKey, failedAt: now })),
        select: { id: true },
      }),
    ]);
    const attempt = { ids: created.map(({ id }) => id) };

    const failuresPerLimit = await Promise.all(
      limits.map(({ clientKey }) =>
        this.prisma.loginAttempt.count({
          where: { clientKey, failedAt: { gt: windowStart(now) } },
        }),
      ),
    );

    if (
      limits.some((limit, index) => failuresPerLimit[index] > limit.maxFailures)
    ) {
      await this.discardAttempt(attempt);
      throw new HttpException(
        'errors.auth.tooManyAttempts',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return attempt;
  }

  async discardAttempt(attempt: RecordedAttempt): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({
      where: { id: { in: attempt.ids } },
    });
  }
}

function windowStart(now: Date): Date {
  return new Date(now.getTime() - FAILED_LOGIN_WINDOW_MS);
}
