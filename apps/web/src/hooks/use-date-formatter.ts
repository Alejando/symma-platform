import { useMemo } from 'react';
import { useFormatter } from 'next-intl';
import { isCalendarDay, storedCalendarDay } from '@/lib/calendar-day';

type DateFormat = Pick<Intl.DateTimeFormatOptions, 'dateStyle' | 'timeStyle' | 'day' | 'month'>;

/**
 * A calendar day has no time zone: it is formatted from its UTC midnight in UTC so that no zone
 * moves it to a neighbouring day. Instants use the application time zone set in next-intl.
 */
function formattableDate(value: string): { date: Date; timeZone?: string } {
  return isCalendarDay(value) ? { date: new Date(`${value}T00:00:00Z`), timeZone: 'UTC' } : { date: new Date(value) };
}

export function useDateFormatter() {
  const format = useFormatter();

  return useMemo(() => {
    const formatted = (value: string, dateFormat: DateFormat) => {
      const { date, timeZone } = formattableDate(value);
      return format.dateTime(date, { ...dateFormat, ...(timeZone && { timeZone }) });
    };

    return {
      calendarDate: (value: string) => formatted(storedCalendarDay(value), { dateStyle: 'medium' }),
      mediumDate: (value: string) => formatted(value, { dateStyle: 'medium' }),
      longDate: (value: string) => formatted(value, { dateStyle: 'long' }),
      dateAndTime: (value: string) => formatted(value, { dateStyle: 'long', timeStyle: 'short' }),
      dayAndMonth: (value: string) => formatted(value, { day: '2-digit', month: '2-digit' }),
    };
  }, [format]);
}
