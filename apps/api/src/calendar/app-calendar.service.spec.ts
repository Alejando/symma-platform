import { ConfigService } from '@nestjs/config';
import { AppCalendar } from './app-calendar.service';

const EVENING_IN_MEXICO_CITY = new Date('2026-11-23T02:30:00Z');

function calendarWith(timeZone: string | undefined): AppCalendar {
  return new AppCalendar({
    get: () => timeZone,
  } as unknown as ConfigService);
}

describe('AppCalendar', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: EVENING_IN_MEXICO_CITY });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses Mexico City when no time zone is configured', () => {
    const calendar = calendarWith(undefined);

    expect(calendar.timeZone).toBe('America/Mexico_City');
    expect(calendar.today()).toBe('2026-11-22');
  });

  it('stores today as the Mexico City day at UTC midnight', () => {
    expect(calendarWith(undefined).todayAsStoredDate()).toEqual(
      new Date('2026-11-22T00:00:00.000Z'),
    );
  });

  it('follows the configured APP_TIME_ZONE', () => {
    expect(calendarWith('UTC').today()).toBe('2026-11-23');
  });
});
