import { useTranslations } from 'next-intl';
import type { Routine } from '@symma/shared-types';
import { useDateFormatter } from '@/hooks/use-date-formatter';

type RoutineDates = Pick<Routine, 'status' | 'startDate' | 'endDate'>;

/** Only an ACTIVE routine runs until the present: a draft has not started and an archived one has ended. */
export function RoutinePeriod({ routine }: { routine: RoutineDates }) {
  const t = useTranslations('common.routineDetail');
  const formatDate = useDateFormatter();
  const start = formatDate.calendarDate(routine.startDate);

  if (routine.endDate) {
    return <>{t('dateRange', { start, end: formatDate.calendarDate(routine.endDate) })}</>;
  }
  if (routine.status === 'ACTIVE') {
    return <>{t('dateRange', { start, end: t('present') })}</>;
  }
  return <>{start}</>;
}
