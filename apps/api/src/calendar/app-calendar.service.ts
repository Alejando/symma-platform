import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CalendarDay, calendarDayIn, storedDateOf } from './calendar-days';

export const DEFAULT_APP_TIME_ZONE = 'America/Mexico_City';

@Injectable()
export class AppCalendar {
  readonly timeZone: string;

  constructor(configService: ConfigService) {
    this.timeZone =
      configService.get<string>('APP_TIME_ZONE') || DEFAULT_APP_TIME_ZONE;
  }

  today(): CalendarDay {
    return calendarDayIn(this.timeZone, new Date());
  }

  todayAsStoredDate(): Date {
    return storedDateOf(this.today());
  }
}
