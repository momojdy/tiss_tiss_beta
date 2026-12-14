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

export function wheelDate(value: string) {
  if (validBirthday(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return localDate(year, month, day);
  }
  return localDate(new Date().getFullYear() - 25, 1, 1);
}
