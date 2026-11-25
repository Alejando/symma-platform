import { APP_TIME_ZONE } from './app-time-zone';

/** A day without time or zone, as YYYY-MM-DD. */
export type CalendarDay = string;

const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isCalendarDay(value: string): boolean {
  return CALENDAR_DAY_PATTERN.test(value);
}

export function calendarDayIn(instant: Date, timeZone: string = APP_TIME_ZONE): CalendarDay {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

export function todayInAppTimeZone(now: Date = new Date()): CalendarDay {
  return calendarDayIn(now);
}

export function hourInAppTimeZone(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-US', { timeZone: APP_TIME_ZONE, hour: 'numeric', hourCycle: 'h23' }).format(now),
  );
}

/** Start, end and birth dates are stored as their calendar day at UTC midnight. */
export function storedCalendarDay(value: string): CalendarDay {
  return isCalendarDay(value) ? value : new Date(value).toISOString().slice(0, 10);
}

/** The calendar day of a stored date-only value, or of an instant as seen in the clinic. */
export function calendarDayOfInstantOrDay(value: string): CalendarDay {
  return isCalendarDay(value) ? value : calendarDayIn(new Date(value));
}
