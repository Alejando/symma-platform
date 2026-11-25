import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  calendarDayOfInstantOrDay,
  hourInAppTimeZone,
  storedCalendarDay,
  todayInAppTimeZone,
} from './calendar-day';

const EVENING_IN_MEXICO_CITY = new Date('2026-11-23T02:30:00Z');

describe('calendar days in the application time zone', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is still the 22nd at 20:30 in Mexico City although UTC is already on the 23rd', () => {
    vi.useFakeTimers({ now: EVENING_IN_MEXICO_CITY });

    expect(todayInAppTimeZone()).toBe('2026-11-22');
    expect(hourInAppTimeZone()).toBe(20);
  });

  it('reads a stored date-only value as the day it was saved for', () => {
    expect(storedCalendarDay('2026-11-22T00:00:00.000Z')).toBe('2026-11-22');
    expect(storedCalendarDay('1990-05-01')).toBe('1990-05-01');
  });

  it('places an instant on its Mexico City day and leaves plain days untouched', () => {
    expect(calendarDayOfInstantOrDay(EVENING_IN_MEXICO_CITY.toISOString())).toBe('2026-11-22');
    expect(calendarDayOfInstantOrDay('2026-11-23')).toBe('2026-11-23');
  });
});
