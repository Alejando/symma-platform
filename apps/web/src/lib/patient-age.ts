import { type CalendarDay, todayInAppTimeZone } from './calendar-day';

const yearOf = (day: CalendarDay) => Number(day.slice(0, 4));
const monthAndDayOf = (day: CalendarDay) => day.slice(5, 10);

export function ageInYears(dateOfBirth: CalendarDay, today: CalendarDay = todayInAppTimeZone()): number {
  const hadBirthdayThisYear = monthAndDayOf(today) >= monthAndDayOf(dateOfBirth);
  return yearOf(today) - yearOf(dateOfBirth) - (hadBirthdayThisYear ? 0 : 1);
}
