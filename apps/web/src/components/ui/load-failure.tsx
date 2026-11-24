import { useTranslations } from 'next-intl';
import { AuthenticationError, describeApiError } from '@/lib/errors';
import { SessionExpired } from '@/components/auth/session-expired';
import { ErrorAlert } from './error-alert';

export function LoadFailure({ error, className }: { error: unknown; className?: string }) {
  const t = useTranslations('errors');

  if (error instanceof AuthenticationError) {
    return <SessionExpired />;
  }

  return <ErrorAlert message={describeApiError(error, (key) => t(key))} className={className} />;
}
