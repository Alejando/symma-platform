import { normalizeEmail } from '../common/email';
import type { AttemptLimit } from './login-attempt-limiter.service';

export const MAX_FAILED_PATIENT_LOGINS_PER_CLIENT = 5;

export const MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT = 5;
export const MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT = 20;
export const MAX_FAILED_SPECIALIST_LOGINS_PER_CLIENT = 30;

export function patientLoginLimits(clientIp: string): AttemptLimit[] {
  return [
    { clientKey: clientIp, maxFailures: MAX_FAILED_PATIENT_LOGINS_PER_CLIENT },
  ];
}

/**
 * Per account and client is the limit a person mistyping a password meets. The per-client limit
 * stops one address from trying many accounts, and the per-account limit stops many addresses
 * from trying one account.
 */
export function specialistLoginLimits(
  email: string,
  clientIp: string,
): AttemptLimit[] {
  const account = normalizeEmail(email);
  return [
    {
      clientKey: `specialist-account-client:${account}|${clientIp}`,
      maxFailures: MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT_AND_CLIENT,
    },
    {
      clientKey: `specialist-account:${account}`,
      maxFailures: MAX_FAILED_SPECIALIST_LOGINS_PER_ACCOUNT,
    },
    {
      clientKey: `specialist-client:${clientIp}`,
      maxFailures: MAX_FAILED_SPECIALIST_LOGINS_PER_CLIENT,
    },
  ];
}
