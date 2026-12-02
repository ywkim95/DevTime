import { toDate, formatInTimeZone } from 'date-fns-tz';

/**
 * 주어진 날짜의 연도에서 몇 번째 주인지 계산합니다.
 * @param date 계산할 날짜
 * @returns 1-53 사이의 주차 번호
 */
export function getWeekNumber(date: Date): number {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
}

const DEFAULT_TIMEZONE = 'Asia/Seoul';

export function convertToTimezone(date: Date, timezone: string = DEFAULT_TIMEZONE): Date {
  return toDate(date, { timeZone: timezone });
}

export function convertToUTC(date: Date, timezone: string = DEFAULT_TIMEZONE): Date {
  const localDate = toDate(date, { timeZone: timezone });
  return new Date(localDate.getTime() - (localDate.getTimezoneOffset() * 60000));
}

export function getCurrentDateInTimezone(timezone: string = DEFAULT_TIMEZONE): Date {
  return toDate(new Date(), { timeZone: timezone });
}

export function formatDate(date: Date, timezone: string = DEFAULT_TIMEZONE): string {
  return formatInTimeZone(date, timezone, 'yyyy-MM-dd');
}

/**
 * 주어진 시간(시간)에 따라 색상 레벨을 반환합니다.
 * @param hours 학습 시간 (시간 단위)
 * @returns 0-5 사이의 색상 레벨
 */
export function getColorLevel(hours: number): number {
  if (hours <= 2) return 0;
  else if (hours <= 4) return 1;
  else if (hours <= 6) return 2;
  else if (hours <= 8) return 3;
  else if (hours <= 10) return 4;
  return 5;
}
