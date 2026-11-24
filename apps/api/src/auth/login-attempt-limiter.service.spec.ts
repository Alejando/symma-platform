import { HttpException, HttpStatus } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FAILED_LOGIN_WINDOW_MS,
  LoginAttemptLimiter,
  MAX_FAILED_LOGIN_ATTEMPTS,
} from './login-attempt-limiter.service';

interface StoredAttempt {
  id: string;
  clientKey: string;
  failedAt: Date;
}

interface AttemptFilter {
  id?: string;
  clientKey?: string;
  failedAt?: { gt?: Date; lte?: Date };
}

function inMemoryLoginAttempts() {
  let rows: StoredAttempt[] = [];
  let nextId = 0;
  const matches = (row: StoredAttempt, where: AttemptFilter = {}) =>
    (where.id === undefined || row.id === where.id) &&
    (where.clientKey === undefined || row.clientKey === where.clientKey) &&
    (where.failedAt?.gt === undefined || row.failedAt > where.failedAt.gt) &&
    (where.failedAt?.lte === undefined || row.failedAt <= where.failedAt.lte);

  const loginAttempt = {
    count: ({ where }: { where: AttemptFilter }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
    create: ({ data }: { data: Omit<StoredAttempt, 'id'> }) => {
      const row = { id: `attempt-${nextId++}`, ...data };
      rows.push(row);
      return Promise.resolve({ id: row.id });
    },
    deleteMany: ({ where }: { where: AttemptFilter }) => {
      rows = rows.filter((row) => !matches(row, where));
      return Promise.resolve({ count: 0 });
    },
  };

  return {
    rows: () =>
      rows.map(({ clientKey, failedAt }) => ({ clientKey, failedAt })),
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

  const failTimes = async (times: number, clientKey = client) => {
    for (let attempt = 0; attempt < times; attempt++) {
      await limiter.recordAttempt(clientKey, at(attempt));
    }
  };

  const statusOf = async (attempt: () => Promise<unknown>) => {
    try {
      await attempt();
      return 'allowed';
    } catch (error) {
      return (error as HttpException).getStatus();
    }
  };

  it('allows 5 failed attempts within 15 minutes and blocks the next one', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS - 1);
    expect(await statusOf(() => limiter.recordAttempt(client, at(10)))).toBe(
      'allowed',
    );

    expect(await statusOf(() => limiter.recordAttempt(client, at(20)))).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
  });

  it('does not count blocked attempts, so the block ends 15 minutes after the last failure', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS);
    expect(await statusOf(() => limiter.recordAttempt(client, at(20)))).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );

    expect(store.rows()).toHaveLength(MAX_FAILED_LOGIN_ATTEMPTS);
    expect(
      await statusOf(() =>
        limiter.recordAttempt(client, at(FAILED_LOGIN_WINDOW_MS + 10)),
      ),
    ).toBe('allowed');
  });

  it('never lets more than 5 concurrent attempts through', async () => {
    const outcomes = await Promise.all(
      Array.from({ length: 3 * MAX_FAILED_LOGIN_ATTEMPTS }, () =>
        statusOf(() => limiter.recordAttempt(client, at(0))),
      ),
    );

    expect(
      outcomes.filter((outcome) => outcome === 'allowed').length,
    ).toBeLessThanOrEqual(MAX_FAILED_LOGIN_ATTEMPTS);
  });

  it('counts each client separately', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS);

    expect(
      await statusOf(() => limiter.recordAttempt('198.51.100.1', at(0))),
    ).toBe('allowed');
  });

  it('discards only the successful attempt, keeping earlier failures', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS - 1);

    const successful = await limiter.recordAttempt(client, at(100));
    await limiter.discardAttempt(successful);

    expect(store.rows()).toHaveLength(MAX_FAILED_LOGIN_ATTEMPTS - 1);
    await limiter.recordAttempt(client, at(200));
    expect(await statusOf(() => limiter.recordAttempt(client, at(300)))).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
  });

  it('shares the state between limiter instances', async () => {
    await failTimes(MAX_FAILED_LOGIN_ATTEMPTS);

    const afterRestart = new LoginAttemptLimiter(store.prisma);

    expect(
      await statusOf(() => afterRestart.recordAttempt(client, at(20))),
    ).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('deletes expired attempts of every client when recording a new one', async () => {
    await limiter.recordAttempt('198.51.100.1', at(0));
    await failTimes(2);

    await limiter.recordAttempt(client, at(FAILED_LOGIN_WINDOW_MS));

    expect(store.rows()).toEqual([
      { clientKey: client, failedAt: at(1) },
      { clientKey: client, failedAt: at(FAILED_LOGIN_WINDOW_MS) },
    ]);
  });
});
