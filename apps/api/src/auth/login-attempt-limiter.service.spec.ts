import { HttpException, HttpStatus } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FAILED_LOGIN_WINDOW_MS,
  LoginAttemptLimiter,
  MAX_FAILED_LOGIN_ATTEMPTS,
} from './login-attempt-limiter.service';

interface StoredAttempt {
  clientKey: string;
  failedAt: Date;
}

interface AttemptFilter {
  clientKey?: string;
  failedAt?: { gt?: Date; lte?: Date };
}

function inMemoryLoginAttempts() {
  let rows: StoredAttempt[] = [];
  const matches = (row: StoredAttempt, where: AttemptFilter = {}) =>
    (where.clientKey === undefined || row.clientKey === where.clientKey) &&
    (where.failedAt?.gt === undefined || row.failedAt > where.failedAt.gt) &&
    (where.failedAt?.lte === undefined || row.failedAt <= where.failedAt.lte);

  const loginAttempt = {
    count: ({ where }: { where: AttemptFilter }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
    create: ({ data }: { data: StoredAttempt }) => {
      rows.push(data);
      return Promise.resolve(data);
    },
    deleteMany: ({ where }: { where: AttemptFilter }) => {
      rows = rows.filter((row) => !matches(row, where));
      return Promise.resolve({ count: 0 });
    },
  };

  return {
    rows: () => rows,
    prisma: {
      loginAttempt,
      $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
    } as unknown as PrismaService,
  };
}

describe('LoginAttemptLimiter', () => {
  const client = '203.0.113.7';
  const start = 1_000_000;
  const at = (offsetMs: number) => new Date(start + offsetMs);

  let store: ReturnType<typeof inMemoryLoginAttempts>;
  let limiter: LoginAttemptLimiter;

  beforeEach(() => {
    store = inMemoryLoginAttempts();
    limiter = new LoginAttemptLimiter(store.prisma);
  });

  const failTimes = async (times: number) => {
    for (let attempt = 0; attempt < times; attempt++) {
      await limiter.recordFailure(client, at(attempt));
    }
  };

  const statusOf = async (call: () => Promise<void>) => {
    try {
      await call();
      return 'allowed';
    } catch (error) {
      return (error as HttpException).getStatus();
    }
  };

  it('blocks a client after 5 failures within 15 minutes', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS - 1);
    expect(await statusOf(() => limiter.assertAllowed(client, at(10)))).toBe(
      'allowed',
    );

    await limiter.recordFailure(client, at(10));

    expect(await statusOf(() => limiter.assertAllowed(client, at(20)))).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
  });

  it('forgets failures older than the window', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS);

    expect(
      await statusOf(() =>
        limiter.assertAllowed(client, at(FAILED_LOGIN_WINDOW_MS + 10)),
      ),
    ).toBe('allowed');
  });

  it('counts each client separately', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS);

    expect(
      await statusOf(() => limiter.assertAllowed('198.51.100.1', at(0))),
    ).toBe('allowed');
  });

  it('clears the count after a successful login', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS - 1);

    await limiter.reset(client);
    await limiter.recordFailure(client, at(100));

    expect(await statusOf(() => limiter.assertAllowed(client, at(200)))).toBe(
      'allowed',
    );
  });

  it('shares the state between limiter instances', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS);

    const afterRestart = new LoginAttemptLimiter(store.prisma);

    expect(
      await statusOf(() => afterRestart.assertAllowed(client, at(20))),
    ).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('deletes expired failures of every client when recording a new one', async () => {
    await limiter.recordFailure('198.51.100.1', at(0));
    await failTimes(2);

    await limiter.recordFailure(client, at(FAILED_LOGIN_WINDOW_MS));

    expect(store.rows()).toEqual([
      { clientKey: client, failedAt: at(1) },
      { clientKey: client, failedAt: at(FAILED_LOGIN_WINDOW_MS) },
    ]);
  });
});
