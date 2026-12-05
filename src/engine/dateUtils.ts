export interface SimpleDate {
  year: number;
  month: number;
  day: number;
}

const DATE_REGEX = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/;

export function parseDateString(raw: string): SimpleDate | null {
  const trimmed = raw.trim();
  const match = DATE_REGEX.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

export function formatSimpleDate(d: SimpleDate): string {
  const mm = String(d.month).padStart(2, '0');
  const dd = String(d.day).padStart(2, '0');
  return `${d.year}-${mm}-${dd}`;
}

export function compareSimpleDate(a: SimpleDate, b: SimpleDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function maxSimpleDate(a: SimpleDate, b: SimpleDate): SimpleDate {
  return compareSimpleDate(a, b) >= 0 ? a : b;
}

export function minSimpleDate(a: SimpleDate, b: SimpleDate): SimpleDate {
  return compareSimpleDate(a, b) <= 0 ? a : b;
}

export function addYears(d: SimpleDate, years: number): SimpleDate {
  const targetYear = d.year + years;
  // Handle Feb 29 -> Feb 28 on non-leap target year
  const maxDay = new Date(Date.UTC(targetYear, d.month, 0)).getUTCDate();
  return {
    year: targetYear,
    month: d.month,
    day: Math.min(d.day, maxDay),
  };
}

/**
 * 캘린더 기준 정확한 경과 개월 수 계산 (end < start면 0 반환)
 */
export function fullMonthsBetween(start: SimpleDate, end: SimpleDate): number {
  if (compareSimpleDate(end, start) <= 0) return 0;
  let months = (end.year - start.year) * 12 + (end.month - start.month);
  if (end.day < start.day) {
    months -= 1;
  }
  return Math.max(0, months);
}

/**
 * 캘린더 기준 정확한 경과 연수(만 나이 포함) 계산
 */
export function fullYearsBetween(start: SimpleDate, end: SimpleDate): number {
  return Math.floor(fullMonthsBetween(start, end) / 12);
}

export function formatDurationKorean(totalMonths: number): string {
  if (totalMonths <= 0) return '0개월';
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years === 0) return `${months}개월`;
  if (months === 0) return `${years}년`;
  return `${years}년 ${months}개월`;
}
