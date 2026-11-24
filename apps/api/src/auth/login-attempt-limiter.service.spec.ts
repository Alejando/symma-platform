import {
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type AttemptLimit,
  FAILED_LOGIN_WINDOW_MS,
  LoginAttemptLimiter,
} from './login-attempt-limiter.service';
import {
  MAX_FAILED_PATIENT_LOGINS_PER_CLIENT,
  MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT,
  MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT,
  MAX_FAILED_SPECIALIST_LOGINS_PER_CLIENT,
  patientLoginLimits,
  specialistLoginLimits,
} from './login-attempt-limits';

interface StoredAttempt {
  id: string;
  clientKey: string;
  failedAt: Date;
}

interface AttemptFilter {
  id?: { in: string[] };
  clientKey?: string;
  failedAt?: { gt?: Date; lte?: Date };
}

function inMemoryLoginAttempts() {
  let rows: StoredAttempt[] = [];
  let nextId = 0;
  const matches = (row: StoredAttempt, where: AttemptFilter = {}) =>
    (where.id === undefined || where.id.in.includes(row.id)) &&
    (where.clientKey === undefined || row.clientKey === where.clientKey) &&
    (where.failedAt?.gt === undefined || row.failedAt > where.failedAt.gt) &&
    (where.failedAt?.lte === undefined || row.failedAt <= where.failedAt.lte);

  const loginAttempt = {
    count: ({ where }: { where: AttemptFilter }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
    createManyAndReturn: ({ data }: { data: Omit<StoredAttempt, 'id'>[] }) => {
      const created = data.map((row) => ({
        id: `attempt-${nextId++}`,
        ...row,
      }));
      rows.push(...created);
      return Promise.resolve(created.map(({ id }) => ({ id })));
    },
    deleteMany: ({ where }: { where: AttemptFilter }) => {
      rows = rows.filter((row) => !matches(row, where));
      return Promise.resolve({ count: 0 });
    },
  };

  return {
    rows: () =>
      rows.map(({ clientKey, failedAt }) => ({ clientKey, failedAt })),
    keys: () => rows.map(({ clientKey }) => clientKey),
    prisma: {
      loginAttempt,
      $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
    } as unknown as PrismaService,
  };
}

const statusOf = async (attempt: () => Promise<unknown>) => {
  try {
    await attempt();
    return 'allowed';
  } catch (error) {
    return (error as HttpException).getStatus();
  }
};

describe('LoginAttemptLimiter', () => {
  const client = '203.0.113.7';
  const start = 1_000_000;
  const at = (offsetMs: number) => new Date(start + offsetMs);
  const limitsOf = (clientKey: string): AttemptLimit[] =>
    patientLoginLimits(clientKey);

  let store: ReturnType<typeof inMemoryLoginAttempts>;
  let limiter: LoginAttemptLimiter;

  beforeEach(() => {
    store = inMemoryLoginAttempts();
    limiter = new LoginAttemptLimiter(store.prisma);
  });

  const failTimes = async (times: number, clientKey = client) => {
    for (let attempt = 0; attempt < times; attempt++) {
      await limiter.recordAttempt(limitsOf(clientKey), at(attempt));
    }
  };

  const recordAt = (offsetMs: number, clientKey = client) =>
    statusOf(() => limiter.recordAttempt(limitsOf(clientKey), at(offsetMs)));

  it('allows 5 failed attempts within 15 minutes and blocks the next one', async () => {
    await failTimes(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT - 1);
    expect(await recordAt(10)).toBe('allowed');

    expect(await recordAt(20)).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('does not count blocked attempts, so the block ends 15 minutes after the last failure', async () => {
    await failTimes(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT);
    expect(await recordAt(20)).toBe(HttpStatus.TOO_MANY_REQUESTS);

    expect(store.rows()).toHaveLength(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT);
    expect(await recordAt(FAILED_LOGIN_WINDOW_MS + 10)).toBe('allowed');
  });

  it('never lets more than 5 concurrent attempts through', async () => {
    const outcomes = await Promise.all(
      Array.from({ length: 3 * MAX_FAILED_PATIENT_LOGINS_PER_CLIENT }, () =>
        recordAt(0),
      ),
    );

    expect(
      outcomes.filter((outcome) => outcome === 'allowed').length,
    ).toBeLessThanOrEqual(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT);
  });

  it('counts each client separately', async () => {
    await failTimes(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT);

    expect(await recordAt(0, '198.51.100.1')).toBe('allowed');
  });

  it('discards only the successful attempt, keeping earlier failures', async () => {
    await failTimes(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT - 1);

    const successful = await limiter.recordAttempt(limitsOf(client), at(100));
    await limiter.discardAttempt(successful);

    expect(store.rows()).toHaveLength(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT - 1);
    await limiter.recordAttempt(limitsOf(client), at(200));
    expect(await recordAt(300)).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('shares the state between limiter instances', async () => {
    await failTimes(MAX_FAILED_PATIENT_LOGINS_PER_CLIENT);

    const afterRestart = new LoginAttemptLimiter(store.prisma);

    expect(
      await statusOf(() =>
        afterRestart.recordAttempt(limitsOf(client), at(20)),
      ),
    ).toBe(HttpStatus.TOO_MANY_REQUESTS);
  });

  it('deletes expired attempts of every client when recording a new one', async () => {
    await limiter.recordAttempt(limitsOf('198.51.100.1'), at(0));
    await failTimes(2);

    await limiter.recordAttempt(limitsOf(client), at(FAILED_LOGIN_WINDOW_MS));

    expect(store.rows()).toEqual([
      { clientKey: client, failedAt: at(1) },
      { clientKey: client, failedAt: at(FAILED_LOGIN_WINDOW_MS) },
    ]);
  });

  describe('limitedLogin', () => {
    const login = (outcome: () => Promise<string>) =>
      limiter.limitedLogin(limitsOf(client), outcome);

    it('keeps the attempt of a login rejected as unauthorized', async () => {
      await expect(
        login(() => Promise.reject(new UnauthorizedException())),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(store.rows()).toHaveLength(1);
    });

    it('discards the attempt of a successful login', async () => {
      await expect(login(() => Promise.resolve('token'))).resolves.toBe(
        'token',
      );

      expect(store.rows()).toHaveLength(0);
    });

    it('discards the attempt when the login fails for another reason', async () => {
      await expect(
        login(() => Promise.reject(new Error('database down'))),
      ).rejects.toThrow('database down');

      expect(store.rows()).toHaveLength(0);
    });

    it('does not check the credentials once the client is blocked', async () => {
      for (
        let attempt = 0;
        attempt < MAX_FAILED_PATIENT_LOGINS_PER_CLIENT;
        attempt++
      ) {
        await limiter.recordAttempt(limitsOf(client));
      }
      const check = jest.fn(() => Promise.resolve('token'));

      expect(await statusOf(() => login(check))).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
      expect(check).not.toHaveBeenCalled();
    });
  });
});

describe('Specialist login limits', () => {
  const email = 'dra.garcia@symma.com';
  const client = '203.0.113.7';

  let store: ReturnType<typeof inMemoryLoginAttempts>;
  let limiter: LoginAttemptLimiter;

  beforeEach(() => {
    store = inMemoryLoginAttempts();
    limiter = new LoginAttemptLimiter(store.prisma);
  });

  const fail = (account: string, clientIp: string) =>
    statusOf(() =>
      limiter.recordAttempt(specialistLoginLimits(account, clientIp)),
    );

  const failTimes = async (
    times: number,
    account: (index: number) => string,
    clientIp: (index: number) => string,
  ) => {
    for (let index = 0; index < times; index++) {
      expect(await fail(account(index), clientIp(index))).toBe('allowed');
    }
  };

  it('blocks an account from one client after 5 failures', async () => {
    await failTimes(
      MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT,
      () => email,
      () => client,
    );

    expect(await fail(email, client)).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(await fail(email, '198.51.100.1')).toBe('allowed');
  });

  it('treats the email case-insensitively and ignoring surrounding spaces', async () => {
    await failTimes(
      MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT,
      (index) => (index % 2 ? email.toUpperCase() : ` ${email} `),
      () => client,
    );

    expect(await fail('Dra.Garcia@Symma.com', client)).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
  });

  it('blocks one client trying many accounts', async () => {
    await failTimes(
      MAX_FAILED_SPECIALIST_LOGINS_PER_CLIENT,
      (index) => `specialist${index}@symma.com`,
      () => client,
    );

    expect(await fail('another@symma.com', client)).toBe(
      HttpStatus.TOO_MANY_REQUESTS,
    );
    expect(await fail('another@symma.com', '198.51.100.1')).toBe('allowed');
  });

  it('blocks many clients trying one account', async () => {
    await failTimes(
      MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT,
      () => email,
      (index) => `198.51.100.${index}`,
    );

    expect(await fail(email, '192.0.2.1')).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect(await fail('other@symma.com', '192.0.2.1')).toBe('allowed');
  });

  it('does not count a blocked attempt under any of its keys', async () => {
    await failTimes(
      MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT,
      () => email,
      () => client,
    );
    const storedBefore = store.keys().length;

    await fail(email, client);

    expect(store.keys()).toHaveLength(storedBefore);
  });

  it('never shares keys with the patient limiter', () => {
    const patientKeys = patientLoginLimits(client).map(
      ({ clientKey }) => clientKey,
    );
    const specialistKeys = specialistLoginLimits(email, client).map(
      ({ clientKey }) => clientKey,
    );

    expect(specialistKeys.filter((key) => patientKeys.includes(key))).toEqual(
      [],
    );
  });

  it('never lets more than 5 concurrent guesses at one account through', async () => {
    const outcomes = await Promise.all(
      Array.from({ length: 15 }, () => fail(email, client)),
    );

    expect(
      outcomes.filter((outcome) => outcome === 'allowed').length,
    ).toBeLessThanOrEqual(MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT);
  });
});
