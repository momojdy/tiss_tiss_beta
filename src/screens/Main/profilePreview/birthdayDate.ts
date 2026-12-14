import { validBirthday } from '../../../shared/member/memberIdentity';
import type { Palette } from './profilePrimitives';

export type BirthdayWheelProps = { value: string; onChange: (value: string) => void; c: Palette; dark: boolean; disabled: boolean };

export function localDate(year: number, month: number, day: number) {
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, month - 1, day);
  return date;
}

export function dateValue(date: Date) {
  return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function wheelDate(value: string, now = new Date()) {
  if (validBirthday(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return localDate(year, month, day);
  }
  return localDate(now.getFullYear() - 25, 1, 1);
}

export function birthdayWheelColumns(value: string, onChange: (value: string) => void, now = new Date()) {
  const selected = wheelDate(value, now);
  const year = selected.getFullYear();
  const month = selected.getMonth() + 1;
  const day = selected.getDate();
  const thisYear = now.getFullYear();
  const firstYear = Math.min(1800, year);
  const range = (length: number) => Array.from({ length }, (_, index) => index + 1);
  const days = (y: number, m: number) => localDate(y, m + 1, 0).getDate();
  const thisMonth = year === thisYear && month === now.getMonth() + 1;

  function change(y: number, m: number, d: number) {
    const next = localDate(y, m, Math.min(d, days(y, m)));
    onChange(dateValue(next) > dateValue(now) ? dateValue(now) : dateValue(next));
  }

  return [
    { label: 'Year', selected: year, values: range(thisYear - firstYear + 1).map((_, index) => thisYear - index), update: (next: number) => change(next, month, day) },
    { label: 'Month', selected: month, values: range(year === thisYear ? now.getMonth() + 1 : 12), update: (next: number) => change(year, next, day) },
    { label: 'Day', selected: day, values: range(thisMonth ? now.getDate() : days(year, month)), update: (next: number) => change(year, month, next) },
  ];
}
