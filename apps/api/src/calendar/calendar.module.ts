import { Global, Module } from '@nestjs/common';
import { AppCalendar } from './app-calendar.service';

@Global()
@Module({
  providers: [AppCalendar],
  exports: [AppCalendar],
})
export class CalendarModule {}
